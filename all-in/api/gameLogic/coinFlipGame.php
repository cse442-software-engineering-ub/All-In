<?php

// Coin flip game logic.
//
// Request (JSON body):
//   {"guess": "heads" | "tails", "betAmount": <whole number, 1000 to 100000>,
//    "authToken": <raw token returned by auth/login.php>}
//
// Response (JSON):
//   {"success": true|false, "balanceChange": <int>, "errorMsg": <string>,
//    "newCollectable": <int|null>}
//
//   balanceChange is +betAmount on a win, -betAmount on a loss, 0 on any error.
//   The frontend can tell win/loss (and which side landed) from its sign.
//   newCollectable is 1 (the Sports Medal) on the player's first win, when it
//   is added to their collectables (card 127), or 4 (the Military Medal) on
//   their first 5 wins in a row (card 226); null on every other reply.
//
// authToken is the raw UUID login.php hands the client; userAuth stores
// sha256(authToken), so we hash before looking it up (same as getBalance.php
// and slotsGame.php). The guess is not case-sensitive.
//
// Accepts POST only, so a link (GET) can never place a bet. The server always
// flips the coin; the client never does.

header('Content-Type: application/json');

// warnings must never leak into the response, or the frontend can't parse it
ini_set('display_errors', '0');

const MAX_DB_INT = 2147483647; // max value of the INT balance column
const MIN_BET = 1000; // the smallest bet, the same as every other game (card 225)
const MAX_BET = 100000; // the maximum allowed bet
const SPORTS_MEDAL = 1; // collectable id awarded on the first win (Profile's COLLECTIBLES)

function respond(bool $success, int $balanceChange, string $errorMsg, int $status = 200, ?int $newCollectable = null): void
{
    http_response_code($status);
    echo json_encode([
        'success' => $success,
        'balanceChange' => $balanceChange,
        'errorMsg' => $errorMsg,
        'newCollectable' => $newCollectable
    ]);
    exit;
}

function fail(string $errorMsg, int $status = 400): void
{
    respond(false, 0, $errorMsg, $status);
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

foreach (['guess', 'betAmount', 'authToken'] as $field) {
    if (!array_key_exists($field, $data)) {
        fail("malformed request: missing field '$field'");
    }
}

// ---- validate fields ----

$guess = $data['guess'];
if (!is_string($guess) || !in_array(strtolower(trim($guess)), ['heads', 'tails'], true)) {
    fail("invalid guess: must be 'heads' or 'tails'");
}
$guess = strtolower(trim($guess));

$betAmount = $data['betAmount'];
if (is_string($betAmount) && preg_match('/^\d+$/', $betAmount)) {
    $betAmount = (int)$betAmount;
}
if (!is_int($betAmount) || $betAmount < MIN_BET) {
    fail('invalid bet: must be a whole number of at least ' . MIN_BET);
}
if ($betAmount > MAX_BET) {
    fail('invalid bet: must be at most ' . MAX_BET);
}

$authToken = $data['authToken'];
if (!is_string($authToken) || trim($authToken) === '') {
    fail('invalid auth token', 401);
}

// ---- database ----

$config = require __DIR__ . '/../config.php';
require_once __DIR__ . '/gameHistory.php';
require_once __DIR__ . '/collectables.php';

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

    // lock the user's row so two simultaneous bets can't spend the same coins
    $dbConn->begin_transaction();

    $balanceQuery = $dbConn->prepare('SELECT balance, collectables FROM userData WHERE uid = ? FOR UPDATE');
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

    // the player's collector items (card 127); NULL means none yet
    $collectables = $balanceRow['collectables'] === null ? [] : json_decode($balanceRow['collectables'], true);
    if (!is_array($collectables) || !array_is_list($collectables)) {
        // stored items aren't a list: refuse rather than overwrite them
        $dbConn->rollback();
        $dbConn->close();
        fail('database error', 500);
    }

    if ($betAmount > $balance) {
        $dbConn->rollback();
        $dbConn->close();
        fail('insufficient funds');
    }

    // the flip happens here, never in the browser
    $result = random_int(0, 1) === 0 ? 'heads' : 'tails';
    $won = $result === $guess;

    if ($won && $balance + $betAmount > MAX_DB_INT) {
        $dbConn->rollback();
        $dbConn->close();
        fail('balance limit reached');
    }

    $balanceChange = $won ? $betAmount : -$betAmount;
    // lifetimeGains counts winnings only (see Documents/databaseSchema.md)
    $gain = $won ? $betAmount : 0;

    // the first win earns the Sports Medal, saved with the balance (card 127)
    $newCollectable = null;
    if ($won && !in_array(SPORTS_MEDAL, $collectables, true)) {
        $collectables[] = SPORTS_MEDAL;
        $newCollectable = SPORTS_MEDAL;
    }
    $collectablesJson = json_encode($collectables);

    $update = $dbConn->prepare(
        'UPDATE userData SET balance = ?, lifetimeGains = COALESCE(lifetimeGains, 0) + ?, collectables = ? WHERE uid = ?'
    );
    $newBalance = $balance + $balanceChange;
    $update->bind_param('iiss', $newBalance, $gain, $collectablesJson, $uid);
    $update->execute();
    $update->close();

    // saved in the same transaction as the balance (gameHistory.php, card 113)
    recordGamePlay($dbConn, $uid, 'coinFlip', $betAmount, $balanceChange, $now);

    // 5 wins in a row earn the Military Medal (collectables.php, card 226)
    if ($won && lastPlaysAllWon($dbConn, $uid, 'coinFlip', MILITARY_STREAK)) {
        $newCollectable = giveCollectable($dbConn, $uid, MEDAL_MILITARY) ?? $newCollectable;
    }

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

respond(true, $balanceChange, '', 200, $newCollectable);
