<?php

// Blackjack: one player action per request (card 140). The rules live in
// blackjackHands.php; this file checks the login, loads the player's saved
// table (shoe + round in progress) from blackjackRounds, applies the action,
// moves the coins and saves everything in one transaction.
//
// Request (JSON body):
//   {"authToken": <raw token from auth/login.php>, "action": <action>,
//    "betAmount": <int, only for "deal">}
//
//   action is one of:
//     "state"         read only: the round in progress (or the last one)
//     "deal"          start a round with betAmount (at least 1000)
//     "insurance" / "no_insurance" / "even_money"   answer the insurance question
//     "hit" / "stand" / "double" / "split" / "surrender"
//
// Response (JSON), always this full shape:
//   {"success": bool, "round": <view or null>, "balance": int,
//    "balanceChange": int, "shuffled": bool, "newCollectable": int|null,
//    "errorMsg": string}
//
//   round is bjPublicView() from blackjackHands.php:
//     phase: "betting" | "insurance" | "player" | "over"
//     bet, activeHand, net (coins won or lost this round once it is over)
//     hands: [{cards, total, soft, bet, doubled, fromSplit, status, result, net}]
//     dealer: {cards (the hole card is "??" until the round is over), total, soft, blackjack}
//     insurance: {stake, result: "" | "won" | "lost"}
//     actions: the moves allowed now, e.g. ["hit", "stand", "double"]
//     shoe: {cardsLeft, reshuffleNext}
//   balanceChange is what this request did to the balance (the bet comes off
//   on "deal", winnings go on when the round ends). shuffled is true when
//   this deal started a fresh 6-deck shoe. newCollectable is 3 (the Ring)
//   when a round ends with the player's first Blackjack (collectables.php,
//   card 226), otherwise null.
//
//   405 "invalid request method"         not POST
//   400 "malformed request: body must be a JSON object"
//   401 "invalid auth token"             authToken missing, not text, or blank
//   401 "invalid or expired auth token"  no such login, or it has expired
//   400 "invalid action"                 action missing or not in the list
//   400 "invalid bet: must be a whole number of at least 1000"
//   400 "insufficient funds"             bet, double, split or insurance costs more than the balance
//   400 "round in progress" / "no round in progress" / "action not allowed"
//   400 "balance limit reached"          the win would go over the INT column
//   404 "user data not found"
//   500 "error connecting to database" / "database error"  nothing is saved
//
// The server shuffles, deals and settles; the browser only shows the result.

header('Content-Type: application/json');

// warnings must never leak into the response, or the frontend can't parse it
ini_set('display_errors', '0');

require_once __DIR__ . '/blackjackHands.php';
require_once __DIR__ . '/blackjackHabits.php';

const MAX_DB_INT = 2147483647; // max value of the INT balance column
const BJ_ACTIONS = ['state', 'deal', 'insurance', 'no_insurance', 'even_money', 'hit', 'stand', 'double', 'split', 'surrender'];

function respond(bool $success, ?array $round, int $balance, int $balanceChange, bool $shuffled, string $errorMsg, int $status = 200, ?int $newCollectable = null): void
{
    http_response_code($status);
    echo json_encode([
        'success' => $success,
        'round' => $round,
        'balance' => $balance,
        'balanceChange' => $balanceChange,
        'shuffled' => $shuffled,
        'newCollectable' => $newCollectable,
        'errorMsg' => $errorMsg,
    ]);
    exit;
}

function fail(string $errorMsg, int $status = 400, int $balance = 0, ?array $round = null): void
{
    respond(false, $round, $balance, 0, false, $errorMsg, $status);
}

// Closes the connection after a rollback, ignoring errors (we're failing anyway).
function abandon(?mysqli $dbConn): void
{
    if ($dbConn === null) {
        return;
    }
    try {
        $dbConn->rollback();
    } catch (Throwable $ignored) {
    }
    try {
        $dbConn->close();
    } catch (Throwable $ignored) {
    }
}

// ---- read request ----

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    fail('invalid request method', 405);
}

$rawBody = file_get_contents('php://input');
$data = $rawBody !== false ? json_decode($rawBody, true) : null;
if (!is_array($data) || array_is_list($data)) {
    fail('malformed request: body must be a JSON object');
}

$authToken = $data['authToken'] ?? null;
if (!is_string($authToken) || trim($authToken) === '') {
    fail('invalid auth token', 401);
}

$action = $data['action'] ?? null;
if (!is_string($action) || !in_array($action, BJ_ACTIONS, true)) {
    fail('invalid action');
}

// only "deal" reads the bet; a numeric string is accepted like the other games
$betAmount = $data['betAmount'] ?? null;
if (is_string($betAmount) && preg_match('/^\d+$/', $betAmount)) {
    $betAmount = (int)$betAmount;
}

// ---- database ----

$config = require __DIR__ . '/../config.php';
require_once __DIR__ . '/gameHistory.php';
require_once __DIR__ . '/collectables.php';

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

$dbConn = null;
try {
    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);
} catch (mysqli_sql_exception $e) {
    fail('error connecting to database', 500);
}

try {
    // authToken -> uid (authExpire is stored as 'Y-m-d H:i:s' in New York time by login.php)
    $authHash = hash('sha256', $authToken);
    $now = (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d H:i:s');

    $authQuery = $dbConn->prepare('SELECT uid FROM userAuth WHERE authToken = ? AND authExpire > ?');
    $authQuery->bind_param('ss', $authHash, $now);
    $authQuery->execute();
    $authRow = $authQuery->get_result()->fetch_assoc();
    $authQuery->close();

    if ($authRow === null || $authRow['uid'] === null) {
        abandon($dbConn);
        fail('invalid or expired auth token', 401);
    }
    $uid = $authRow['uid'];

    // lock the balance, then the table, so two quick clicks can't both act
    $dbConn->begin_transaction();

    $balanceQuery = $dbConn->prepare('SELECT balance FROM userData WHERE uid = ? FOR UPDATE');
    $balanceQuery->bind_param('s', $uid);
    $balanceQuery->execute();
    $balanceRow = $balanceQuery->get_result()->fetch_assoc();
    $balanceQuery->close();

    if ($balanceRow === null) {
        abandon($dbConn);
        fail('user data not found', 404);
    }
    $balance = max(0, (int)($balanceRow['balance'] ?? 0));

    $stateQuery = $dbConn->prepare('SELECT state FROM blackjackRounds WHERE uid = ? FOR UPDATE');
    $stateQuery->bind_param('s', $uid);
    $stateQuery->execute();
    $stateRow = $stateQuery->get_result()->fetch_assoc();
    $stateQuery->close();

    $state = $stateRow === null ? null : json_decode($stateRow['state'], true);
    if (!is_array($state) || !array_key_exists('shoe', $state)) {
        $state = bjEmptyState();
    }

    if ($action === 'state') {
        $dbConn->commit();
        $dbConn->close();
        respond(true, bjPublicView($state, $balance), $balance, 0, false, '');
    }

    $before = $state;
    $wasActive = bjRoundActive($state);

    try {
        $out = bjApply($state, $action, ['bet' => $betAmount], $balance);
    } catch (BlackjackRuleError $e) {
        abandon($dbConn);
        fail($e->getMessage(), 400, $balance, bjPublicView($state, $balance));
    }

    // how this move compares with the best one, for the Statistics tips
    // (blackjackHabits.php); judged on the table before the move
    $state = $out['state'];
    $noted = bjNoteDecision($before, $action, $balance);
    if (isset($noted['habits'])) {
        $state['habits'] = $noted['habits'];
    }
    $balanceChange = $out['credit'] - $out['debit'];
    $newBalance = $balance + $balanceChange;

    if ($newBalance > MAX_DB_INT) {
        abandon($dbConn);
        fail('balance limit reached', 400, $balance, bjPublicView($before, $balance));
    }

    $view = bjPublicView($state, $newBalance);
    $finished = ($wasActive || $action === 'deal') && $view['phase'] === 'over';

    // lifetimeGains counts winnings only (see Documents/databaseSchema.md)
    $gain = $finished && $view['net'] > 0 ? $view['net'] : 0;

    $update = $dbConn->prepare(
        'UPDATE userData SET balance = ?, lifetimeGains = COALESCE(lifetimeGains, 0) + ? WHERE uid = ?'
    );
    $update->bind_param('iis', $newBalance, $gain, $uid);
    $update->execute();
    $update->close();

    $json = json_encode($state);
    $save = $dbConn->prepare(
        'INSERT INTO blackjackRounds (uid, state) VALUES (?, ?) ON DUPLICATE KEY UPDATE state = VALUES(state)'
    );
    $save->bind_param('ss', $uid, $json);
    $save->execute();
    $save->close();

    // one history entry per finished round, saved with the balance (gameHistory.php, card 113)
    if ($finished) {
        recordGamePlay($dbConn, $uid, 'blackjack', bjRoundStake($state['round']), $view['net'], $now);
    }

    // a Blackjack (Ace + 10 as the first two cards) earns the Ring
    // (collectables.php, card 226)
    $newCollectable = null;
    if ($finished && in_array('blackjack', array_column($view['hands'], 'result'), true)) {
        $newCollectable = giveCollectable($dbConn, $uid, MEDAL_RING);
    }

    $dbConn->commit();
    $dbConn->close();
} catch (mysqli_sql_exception $e) {
    abandon($dbConn);
    fail('database error', 500);
}

respond(true, $view, $newBalance, $balanceChange, $out['shuffled'], '', 200, $newCollectable);
