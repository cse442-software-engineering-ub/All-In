<?php

// Coin flip game logic.
//
// Request (JSON body):
//   {"guess": "heads" | "tails", "betAmount": <positive int>, "authToken": <64 char hex>}
//
// Response (JSON):
//   {"success": true|false, "balanceChange": <int>, "errorMsg": <string>}
//
//   balanceChange is +betAmount on a win, -betAmount on a loss, 0 on any error.
//   The frontend can tell win/loss (and which side landed) from its sign.
//
// Accepts GET or POST. Browsers can't send a body with a GET fetch(), so POST
// is what the frontend should use; GET also works with the same fields as
// query parameters (?guess=heads&betAmount=50&authToken=...).

header('Content-Type: application/json');

// warnings must never leak into the response, or the frontend can't parse it
ini_set('display_errors', '0');

const MAX_DB_INT = 2147483647; // max value of the INT balance column

function respond(bool $success, int $balanceChange, string $errorMsg, int $status = 200): void
{
    http_response_code($status);
    echo json_encode([
        'success' => $success,
        'balanceChange' => $balanceChange,
        'errorMsg' => $errorMsg
    ]);
    exit;
}

function fail(string $errorMsg, int $status = 400): void
{
    respond(false, 0, $errorMsg, $status);
}

// ---- read request ----

$method = $_SERVER['REQUEST_METHOD'] ?? '';
if ($method !== 'GET' && $method !== 'POST') {
    fail('invalid request method', 405);
}

$rawBody = file_get_contents('php://input');
if ($rawBody !== false && trim($rawBody) !== '') {
    $data = json_decode($rawBody, true);
    if (!is_array($data) || array_is_list($data)) {
        fail('malformed request: body must be a JSON object');
    }
} elseif ($method === 'GET' && !empty($_GET)) {
    $data = $_GET;
} else {
    fail('malformed request: no input received');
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
if (!is_int($betAmount) || $betAmount <= 0) {
    fail('invalid bet: must be a whole number greater than 0');
}
if ($betAmount > MAX_DB_INT) {
    fail('invalid bet: amount too large');
}

$authToken = $data['authToken'];
if (!is_string($authToken) || !preg_match('/^[a-f0-9]{64}$/i', $authToken)) {
    fail('invalid auth token', 401);
}

// ---- database ----

$config = require __DIR__ . '/../config.php';

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

try {
    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);
} catch (mysqli_sql_exception $e) {
    fail('error connecting to database', 500);
}

try {
    // auth token -> user id (authExpire is stored as 'Y-m-d H:i:s' in New York time by login.php)
    $now = (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d H:i:s');

    $authQuery = $dbConn->prepare('SELECT uid FROM userAuth WHERE authToken = ? AND authExpire > ?');
    $authQuery->bind_param('ss', $authToken, $now);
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
    $balance = (int)($balanceRow['balance'] ?? 0);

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

    $update = $dbConn->prepare(
        'UPDATE userData SET balance = ?, lifetimeGains = COALESCE(lifetimeGains, 0) + ? WHERE uid = ?'
    );
    $newBalance = $balance + $balanceChange;
    $update->bind_param('iis', $newBalance, $gain, $uid);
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

respond(true, $balanceChange, '');
