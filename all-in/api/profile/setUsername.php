<?php

// Changes the logged-in player's username (card 228, from usability testing:
// players had no way to change the name made for them at sign-up).
//
// expected input: POST request with a JSON body,
//   {"authToken": ??, "username": ??}
// replies, checked in this order:
//   200 {"success":true,"errorMsg":""}
//   405 {"success":false,"errorMsg":"invalid method"}   not POST
//   400 {"success":false,"errorMsg":"no input received"}   body isn't a JSON object
//   401 {"success":false,"errorMsg":"missing required fields"}   no authToken, or not text
//   401 {"success":false,"errorMsg":"not logged in"}   bad or expired authToken
//   400 {"success":false,"errorMsg":"missing required fields"}   no username, or not text
//   400 {"success":false,"errorMsg":"Type a username first"}   username blank after trimming
//   400 {"success":false,"errorMsg":"Username too long"}   over 100 characters
//   409 {"success":false,"errorMsg":"Username taken"}   another player already has it
//   500 {"success":false,"errorMsg":"database error"}
//
// There are no rules on which characters a name may use, like the names
// made at sign-up. The limits match sendFriendRequest.php (trimmed, at most
// 100 characters). Names are compared the way the database compares them,
// ignoring capitals, so "friendb" is taken by FriendB; the player's own name
// in other capitals is allowed.

// replies must stay JSON, so warnings are never printed into them
ini_set('display_errors', '0');

$config = require './../config.php';
require_once './../auth/getUID.php';

header('Content-Type: application/json');


function fail($errorMsg, $status){
    http_response_code($status);
    echo json_encode([
        "success" => false,
        "errorMsg" => $errorMsg
    ]);
    exit;
}


if ($_SERVER['REQUEST_METHOD'] != 'POST'){
    fail("invalid method", 405);
}

$input = file_get_contents('php://input');

// decoded as objects first so a JSON array or string isn't taken as input
if (!(json_decode($input) instanceof stdClass)){
    fail("no input received", 400);
}
$data = json_decode($input, true);

// the token is only read from the body, never from the address
if (!array_key_exists('authToken', $data) || !is_string($data['authToken'])){
    fail("missing required fields", 401);
}

$uidQuery = (array) getUID($data['authToken']);

if ($uidQuery['success'] === false){
    // getUID also fails on a database error, which isn't a login problem
    if (strpos($uidQuery['errorMsg'], "database error") === 0){
        fail("database error", 500);
    }
    fail("not logged in", 401);
}

// the player is always the token's owner
$uid = $uidQuery['uid'];

if (!array_key_exists('username', $data) || !is_string($data['username'])){
    fail("missing required fields", 400);
}

$username = trim($data['username']);

if ($username === ''){
    fail("Type a username first", 400);
}

// counts characters, not bytes, so an emoji is 1 (json_decode already
// refused anything that isn't valid UTF-8)
if (preg_match_all('/./su', $username) > 100){
    fail("Username too long", 400);
}


try {

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);
    $dbConn->set_charset('utf8mb4');

    // usernames have no unique index, so two players asking for the same new
    // name at the same moment wait in line here instead of both getting it
    $lock = $dbConn->query("SELECT GET_LOCK('allin_setUsername', 5) AS got");
    if ((int) ($lock->fetch_assoc()['got'] ?? 0) !== 1){
        $dbConn->close();
        fail("database error", 500);
    }

    // the column's collation ignores capitals, so "friendb" finds "FriendB"
    $findTaken = $dbConn->prepare(
        "SELECT uid FROM userData WHERE username = ? AND uid <> ? LIMIT 1"
    );
    $findTaken->bind_param("ss", $username, $uid);
    $findTaken->execute();
    $taken = $findTaken->get_result()->fetch_assoc();
    $findTaken->close();

    if ($taken !== null){
        $dbConn->query("SELECT RELEASE_LOCK('allin_setUsername')");
        $dbConn->close();
        fail("Username taken", 409);
    }

    $update = $dbConn->prepare(
        "UPDATE userData SET username = ? WHERE uid = ?"
    );
    $update->bind_param("ss", $username, $uid);
    $update->execute();
    $update->close();

    $dbConn->query("SELECT RELEASE_LOCK('allin_setUsername')");
    $dbConn->close();

} catch (Throwable $e) {
    fail("database error", 500);
}

echo json_encode([
    "success" => true,
    "errorMsg" => ""
]);
