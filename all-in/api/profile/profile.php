<?php

// Profile endpoint: returns the logged-in player's own profile.
//
// Request (POST, JSON body):
//   {"authToken": <raw token returned by auth/login.php>}
//   Any other field (e.g. "uid") is ignored: the profile is always the
//   one belonging to the token's owner.
//
// Response (JSON):
//   200 {"success": true, "profile": {"username": <string>, "title": <string>,
//        "balance": <int>, "lifetimeGains": <int>, "avatar": <string|null>,
//        "collectables": <array>}}
//   401 {"success": false, "errorMsg": "not logged in"}       missing/unknown/expired token
//   404 {"success": false, "errorMsg": "profile not found"}   no userData row for the player
//   405 {"success": false, "errorMsg": "invalid request method"}
//   500 {"success": false, "errorMsg": "database error"}
//
// Level is derived from lifetimeGains by the frontend.
//
// authToken is the raw UUID login.php hands the client; userAuth stores
// sha256(authToken), so we hash before looking it up.

header('Content-Type: application/json');

// warnings must never leak into the response, or the frontend can't parse it
ini_set('display_errors', '0');

function respond(array $body, int $status): void
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(string $errorMsg, int $status): void
{
    respond(['success' => false, 'errorMsg' => $errorMsg], $status);
}

// ---- read request ----

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    fail('invalid request method', 405);
}

$rawBody = file_get_contents('php://input');
$data = $rawBody !== false ? json_decode($rawBody, true) : null;
$authToken = is_array($data) ? ($data['authToken'] ?? null) : null;

if (!is_string($authToken) || trim($authToken) === '') {
    fail('not logged in', 401);
}

// ---- database ----

$config = require __DIR__ . '/../config.php';

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

try {
    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);
} catch (mysqli_sql_exception $e) {
    fail('database error', 500);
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
        fail('not logged in', 401);
    }
    $uid = $authRow['uid'];

    $profileQuery = $dbConn->prepare(
        'SELECT username, title, balance, lifetimeGains, avatar, collectables FROM userData WHERE uid = ?'
    );
    $profileQuery->bind_param('s', $uid);
    $profileQuery->execute();
    $profileRow = $profileQuery->get_result()->fetch_assoc();
    $profileQuery->close();
    $dbConn->close();
} catch (mysqli_sql_exception $e) {
    try {
        $dbConn->close();
    } catch (Throwable $ignored) {
    }
    fail('database error', 500);
}

if ($profileRow === null) {
    fail('profile not found', 404);
}

// ---- shape profile ----

// register.php stores "" for "no avatar"; report both that and NULL as null
$avatar = $profileRow['avatar'];
if ($avatar === null || $avatar === '') {
    $avatar = null;
}

// collectables is a JSON column; anything missing or unparsable becomes []
$collectables = $profileRow['collectables'] !== null ? json_decode($profileRow['collectables'], true) : null;
if (!is_array($collectables)) {
    $collectables = [];
}

respond([
    'success' => true,
    'profile' => [
        'username' => (string)($profileRow['username'] ?? ''),
        'title' => (string)($profileRow['title'] ?? ''),
        'balance' => (int)($profileRow['balance'] ?? 0),
        'lifetimeGains' => (int)($profileRow['lifetimeGains'] ?? 0),
        'avatar' => $avatar,
        'collectables' => $collectables
    ]
], 200);
