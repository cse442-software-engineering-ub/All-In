<?php

// Lucky Sevens slot machine: resolution and payout.
//
// Request (JSON body):
//   {"authToken": <raw token returned by auth/login.php>, "betAmount": <positive int>}
//
// Response (JSON):
//   {"success": true|false, "reels": [string, string, string], "win": bool,
//    "payout": <int>, "balanceChange": <int>, "newBalance": <int>, "errorMsg": <string>}
//
//   balanceChange = payout - betAmount (same sign convention as
//   gameLogic/coinFlipGame.php's balanceChange). newBalance is the balance
//   after applying it. reels is [] when the request failed before a spin
//   happened (bad bet/token, database unavailable).
//
// Accepts POST only. The server always picks the reels; the client never does.

header('Content-Type: application/json');

// warnings must never leak into the response, or the frontend can't parse it
ini_set('display_errors', '0');

const MAX_DB_INT = 2147483647; // max value of the INT balance column
const SYMBOLS = ['7', 'BAR', 'BELL', 'CHERRY', 'STAR'];
const SEVENS_PAYOUT_MULT = 10;
const MATCH_PAYOUT_MULT = 3;

function respond(bool $success, array $reels, bool $win, int $payout, int $balanceChange, int $newBalance, string $errorMsg, int $status = 200): void
{
    http_response_code($status);
    echo json_encode([
        'success' => $success,
        'reels' => $reels,
        'win' => $win,
        'payout' => $payout,
        'balanceChange' => $balanceChange,
        'newBalance' => $newBalance,
        'errorMsg' => $errorMsg
    ]);
    exit;
}

function fail(string $errorMsg, int $status = 400, int $newBalance = 0): void
{
    respond(false, [], false, 0, 0, $newBalance, $errorMsg, $status);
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

foreach (['authToken', 'betAmount'] as $field) {
    if (!array_key_exists($field, $data)) {
        fail("malformed request: missing field '$field'");
    }
}

// ---- validate fields ----

$authToken = $data['authToken'];
if (!is_string($authToken) || trim($authToken) === '') {
    fail('invalid auth token', 401);
}

$betAmount = $data['betAmount'];
if (is_string($betAmount) && preg_match('/^\d+$/', $betAmount)) {
    $betAmount = (int)$betAmount;
}
if (!is_int($betAmount) || $betAmount <= 0) {
    fail('invalid bet: must be a whole number greater than 0');
}
if ($betAmount > MAX_DB_INT) {
    fail('invalid bet: amount too large');
}

// ---- database ----

$config = require __DIR__ . '/config.php';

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

    // lock the user's row so two simultaneous spins can't spend the same coins
    $dbConn->begin_transaction();

    $balanceQuery = $dbConn->prepare('SELECT balance, gameHistory FROM userData WHERE uid = ? FOR UPDATE');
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

    // the player's past plays (card 113); NULL means none yet
    $history = $balanceRow['gameHistory'] === null ? [] : json_decode($balanceRow['gameHistory'], true);
    if (!is_array($history) || !array_is_list($history)) {
        // stored history isn't a list: refuse rather than overwrite it
        $dbConn->rollback();
        $dbConn->close();
        fail('database error', 500);
    }

    if ($betAmount > $balance) {
        $dbConn->rollback();
        $dbConn->close();
        fail('insufficient funds', 400, $balance);
    }

    // the spin happens here, never in the browser
    $reels = [
        SYMBOLS[random_int(0, count(SYMBOLS) - 1)],
        SYMBOLS[random_int(0, count(SYMBOLS) - 1)],
        SYMBOLS[random_int(0, count(SYMBOLS) - 1)],
    ];

    $win = $reels[0] === $reels[1] && $reels[1] === $reels[2];
    $payout = 0;
    if ($win) {
        $payout = $betAmount * ($reels[0] === '7' ? SEVENS_PAYOUT_MULT : MATCH_PAYOUT_MULT);
    }

    $balanceChange = $payout - $betAmount;
    $newBalance = $balance + $balanceChange;

    if ($newBalance > MAX_DB_INT) {
        $dbConn->rollback();
        $dbConn->close();
        fail('balance limit reached', 400, $balance);
    }

    // lifetimeGains counts winnings only (see Documents/databaseSchema.md)
    $gain = $payout > 0 ? $payout : 0;

    // one history entry per play, saved together with the balance (card 113)
    $history[] = [
        'game' => 'slots',
        'betAmount' => $betAmount,
        'balanceChange' => $balanceChange,
        'playedAt' => $now,
    ];
    $historyJson = json_encode($history);

    $update = $dbConn->prepare(
        'UPDATE userData SET balance = ?, lifetimeGains = COALESCE(lifetimeGains, 0) + ?, gameHistory = ? WHERE uid = ?'
    );
    $update->bind_param('iiss', $newBalance, $gain, $historyJson, $uid);
    $update->execute();
    $update->close();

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

respond(true, $reels, $win, $payout, $balanceChange, $newBalance, '');
