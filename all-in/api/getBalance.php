<?php

// Balance endpoint.
//
// Request (JSON body):
//   {"authToken": <raw token returned by auth/login.php>}
//
// Response (JSON):
//   {"success": true|false, "balance": <non-negative int>, "errorMsg": <string>}
//
// authToken is the raw UUID login.php hands the client; userAuth stores
// sha256(authToken) (see auth/getUID.php), so we hash before looking it up.
//
// Accepts POST only.

header('Content-Type: application/json');

// warnings must never leak into the response, or the frontend can't parse it
ini_set('display_errors', '0');

function respond(bool $success, int $balance, string $errorMsg, int $status = 200): void
{
    http_response_code($status);
    echo json_encode([
        'success' => $success,
        'balance' => $balance,
        'errorMsg' => $errorMsg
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

if (!array_key_exists('authToken', $data)) {
    fail("malformed request: missing field 'authToken'");
}

// ---- validate fields ----

$authToken = $data['authToken'];
if (!is_string($authToken) || trim($authToken) === '') {
    fail('invalid auth token', 401);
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

    $balanceQuery = $dbConn->prepare('SELECT balance FROM userData WHERE uid = ?');
    $balanceQuery->bind_param('s', $uid);
    $balanceQuery->execute();
    $balanceRow = $balanceQuery->get_result()->fetch_assoc();
    $balanceQuery->close();
    $dbConn->close();

    if ($balanceRow === null) {
        fail('user data not found', 404);
    }
    $balance = max(0, (int)($balanceRow['balance'] ?? 0));
} catch (mysqli_sql_exception $e) {
    try {
        $dbConn->close();
    } catch (Throwable $ignored) {
    }
    fail('database error', 500);
}

respond(true, $balance, '');
