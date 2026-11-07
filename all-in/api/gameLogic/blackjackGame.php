<?php

// Blackjack: one automatic round against the dealer for a bet (card 149).
// The player draws to 17 and the dealer does the same; the rules are at the
// top of blackjackHands.php.
//
// Request (JSON body):
//   {"authToken": <raw token returned by auth/login.php>, "betAmount": <positive int>}
//
// Response (JSON), always this full shape:
//   {"success": true|false, "playerHand": [cards], "dealerHand": [cards],
//    "playerTotal": <int>, "dealerTotal": <int>, "blackjack": <bool>,
//    "result": "win" | "loss" | "push", "balanceChange": <int>,
//    "newBalance": <int>, "errorMsg": <string>}
//
//   Cards look like "AS", "10H", "QD", in the order they were drawn. Each hand
//   has 2 or more cards. blackjack is true when the player won with 21 in
//   their first 2 cards. balanceChange is +betAmount on a win, +1.5x
//   betAmount (rounded down) on a blackjack, -betAmount on a loss and 0 on a
//   push. newBalance is the balance after applying it. On an error the hands
//   are [], the totals are 0, blackjack is false, result is "", balanceChange
//   is 0, and newBalance is the current balance when it is known (0 otherwise).
//
//   400 "invalid bet: must be a whole number greater than 0"  bet missing, 0, negative or not whole
//   400 "insufficient funds"              bet is more than the balance
//   401 "invalid auth token"              authToken missing, not text, or blank
//   401 "invalid or expired auth token"   no such login, or it has expired
//   500 "error connecting to database" / "database error"  nothing is saved
//
// authToken is the raw UUID login.php hands the client; userAuth stores
// sha256(authToken), so we hash before looking it up (same as slotsGame.php).
//
// Accepts POST only. The server shuffles and deals; the client never does.

header('Content-Type: application/json');

// warnings must never leak into the response, or the frontend can't parse it
ini_set('display_errors', '0');

require_once __DIR__ . '/blackjackHands.php';

const MAX_DB_INT = 2147483647; // max value of the INT balance column
const INVALID_BET_MSG = 'invalid bet: must be a whole number greater than 0';

function respond(bool $success, array $playerHand, array $dealerHand, int $playerTotal, int $dealerTotal, bool $blackjack, string $result, int $balanceChange, int $newBalance, string $errorMsg, int $status = 200): void
{
    http_response_code($status);
    echo json_encode([
        'success' => $success,
        'playerHand' => $playerHand,
        'dealerHand' => $dealerHand,
        'playerTotal' => $playerTotal,
        'dealerTotal' => $dealerTotal,
        'blackjack' => $blackjack,
        'result' => $result,
        'balanceChange' => $balanceChange,
        'newBalance' => $newBalance,
        'errorMsg' => $errorMsg
    ]);
    exit;
}

function fail(string $errorMsg, int $status = 400, int $newBalance = 0): void
{
    respond(false, [], [], 0, 0, false, '', 0, $newBalance, $errorMsg, $status);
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

// ---- validate fields ----

$authToken = $data['authToken'] ?? null;
if (!is_string($authToken) || trim($authToken) === '') {
    fail('invalid auth token', 401);
}

// a missing bet gets the same message as a bad one
$betAmount = $data['betAmount'] ?? null;
if (is_string($betAmount) && preg_match('/^\d+$/', $betAmount)) {
    $betAmount = (int)$betAmount;
}
if (!is_int($betAmount) || $betAmount <= 0) {
    fail(INVALID_BET_MSG);
}

// ---- database ----

$config = require __DIR__ . '/../config.php';
require_once __DIR__ . '/gameHistory.php';

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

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
        $dbConn->close();
        fail('invalid or expired auth token', 401);
    }
    $uid = $authRow['uid'];

    // lock the user's row so two simultaneous deals can't spend the same coins
    $dbConn->begin_transaction();

    $balanceQuery = $dbConn->prepare('SELECT balance FROM userData WHERE uid = ? FOR UPDATE');
    $balanceQuery->bind_param('s', $uid);
    $balanceQuery->execute();
    $balanceRow = $balanceQuery->get_result()->fetch_assoc();
    $balanceQuery->close();

    if ($balanceRow === null) {
        $dbConn->rollback();
        $dbConn->close();
        fail('user data not found', 404);
    }
    $balance = max(0, (int)($balanceRow['balance'] ?? 0));

    // also covers bets above the INT column's limit, since no balance can be that big
    if ($betAmount > $balance) {
        $dbConn->rollback();
        $dbConn->close();
        fail('insufficient funds', 400, $balance);
    }

    // the whole round is played here, never in the browser
    $round = blackjackDeal();
    $balanceChange = blackjackPayout($round['result'], $round['blackjack'], $betAmount);
    $newBalance = $balance + $balanceChange;

    if ($newBalance > MAX_DB_INT) {
        $dbConn->rollback();
        $dbConn->close();
        fail('balance limit reached', 400, $balance);
    }

    // lifetimeGains counts winnings only (see Documents/databaseSchema.md)
    $gain = $balanceChange > 0 ? $balanceChange : 0;

    $update = $dbConn->prepare(
        'UPDATE userData SET balance = ?, lifetimeGains = COALESCE(lifetimeGains, 0) + ? WHERE uid = ?'
    );
    $update->bind_param('iis', $newBalance, $gain, $uid);
    $update->execute();
    $update->close();

    // saved in the same transaction as the balance (gameHistory.php, card 113)
    recordGamePlay($dbConn, $uid, 'blackjack', $betAmount, $balanceChange, $now);

    $dbConn->commit();
    $dbConn->close();
} catch (mysqli_sql_exception $e) {
    try {
        $dbConn->rollback();
        $dbConn->close();
    } catch (Throwable $ignored) {
    }
    fail('database error', 500);
}

respond(true, $round['player'], $round['dealer'], $round['playerTotal'], $round['dealerTotal'], $round['blackjack'], $round['result'], $balanceChange, $newBalance, '', 200);
