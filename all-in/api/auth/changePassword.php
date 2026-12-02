<?php

// Change Password (card 183): sets a new password for the logged-in player,
// used by the Change Password pop-up on Profile (card 184). The login used
// for the change is ended, so the player signs in again with the new
// password. Card 222: the current password must be sent too, so someone
// who only has a logged-in browser can't change it.
//
// Request (POST, JSON body):
//   {"authToken": <raw token returned by auth/login.php>,
//    "currentPassword": <string>, "newPassword": <string>}
//
// Response (JSON), checked in this order:
//   200 {"success": true, "errorMsg": ""}
//   405 {"success": false, "errorMsg": "invalid method"}
//   400 {"success": false, "errorMsg": "no input received"}   body missing or not a JSON object
//   401 {"success": false, "errorMsg": "not logged in"}       missing/unknown/expired token
//   400 {"success": false, "errorMsg": "missing required fields"}   currentPassword missing or not text
//   403 {"success": false, "errorMsg": "wrong current password"}    nothing is saved, the login keeps working
//   400 {"success": false, "errorMsg": "invalid password"}    newPassword missing, not text, or under 5 characters
//   500 {"success": false, "errorMsg": "database error"}
//
// The password is saved bcrypt-hashed, like register.php. authToken and
// authExpire are cleared in the same update, so the old token stops working
// everywhere.

header('Content-Type: application/json');

// warnings must never leak into the response, or the frontend can't parse it
ini_set('display_errors', '0');

// same minimum as register.php and endPasswordReset.php
const MIN_PASSWORD_LENGTH = 5;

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
    fail('invalid method', 405);
}

$rawBody = file_get_contents('php://input');
$data = $rawBody !== false ? json_decode($rawBody, true) : null;
if (!is_array($data)) {
    fail('no input received', 400);
}

$authToken = $data['authToken'] ?? null;
if (!is_string($authToken) || trim($authToken) === '') {
    fail('not logged in', 401);
}

$currentPassword = $data['currentPassword'] ?? null;
$newPassword = $data['newPassword'] ?? null;

// ---- database ----

$config = require __DIR__ . '/../config.php';

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

try {
    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);
} catch (Throwable $e) {
    fail('database error', 500);
}

try {
    // authToken -> uid (authExpire is stored as 'Y-m-d H:i:s' in New York time by login.php)
    $authHash = hash('sha256', $authToken);
    $now = (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d H:i:s');

    $authQuery = $dbConn->prepare('SELECT uid, passwordHash FROM userAuth WHERE authToken = ? AND authExpire > ?');
    $authQuery->bind_param('ss', $authHash, $now);
    $authQuery->execute();
    $authRow = $authQuery->get_result()->fetch_assoc();
    $authQuery->close();

    if ($authRow === null || $authRow['uid'] === null) {
        $dbConn->close();
        fail('not logged in', 401);
    }

    // card 222: the current password is checked before the new one, and only
    // after the login, so a stranger can't use this to guess passwords
    if (!is_string($currentPassword)) {
        $dbConn->close();
        fail('missing required fields', 400);
    }
    if (!is_string($authRow['passwordHash']) || !password_verify($currentPassword, $authRow['passwordHash'])) {
        $dbConn->close();
        fail('wrong current password', 403);
    }

    // checked after the login, so a stranger can't probe the password rule
    if (!is_string($newPassword) || strlen($newPassword) < MIN_PASSWORD_LENGTH) {
        $dbConn->close();
        fail('invalid password', 400);
    }

    $passwordHash = password_hash($newPassword, PASSWORD_BCRYPT);
    $blank = '';

    // the token is matched again so a login that ended in the meantime
    // can't change the password
    $update = $dbConn->prepare(
        'UPDATE userAuth SET passwordHash = ?, authToken = ?, authExpire = ? WHERE uid = ? AND authToken = ?'
    );
    $update->bind_param('sssss', $passwordHash, $blank, $blank, $authRow['uid'], $authHash);
    $update->execute();
    $changed = $update->affected_rows;
    $update->close();
    $dbConn->close();
} catch (Throwable $e) {
    try {
        $dbConn->close();
    } catch (Throwable $ignored) {
    }
    fail('database error', 500);
}

if ($changed < 1) {
    fail('not logged in', 401);
}

respond(['success' => true, 'errorMsg' => ''], 200);
