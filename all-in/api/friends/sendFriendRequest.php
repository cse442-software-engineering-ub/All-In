<?php

// expected input: POST request with a JSON body (Content-Type application/json),
//   {"authToken": ??, "username": ??}
// replies:
//   200 {"success":true,"errorMsg":""}
//   405 {"success":false,"errorMsg":"invalid method"}   not POST
//   415 {"success":false,"errorMsg":"unsupported content type"}   body isn't sent as JSON
//   400 {"success":false,"errorMsg":"no input received"}   body isn't a JSON object
//   401 {"success":false,"errorMsg":"missing required fields"}   no authToken, or not text
//   401 {"success":false,"errorMsg":"not logged in"}   bad or expired authToken
//   400 {"success":false,"errorMsg":"missing required fields"}   no username, or not text
//   400 {"success":false,"errorMsg":"Type a username first"}   username blank after trimming
//   400 {"success":false,"errorMsg":"Username too long"}   over 100 characters
//   429 {"success":false,"errorMsg":"Too many requests, try again in a minute"}   over 30 sends in 60s
//   404 {"success":false,"errorMsg":"No player has that username"}
//   400 {"success":false,"errorMsg":"You can't add yourself"}
//   409 {"success":false,"errorMsg":"Already your friend"}
//   409 {"success":false,"errorMsg":"Request already sent"}
//   500 {"success":false,"errorMsg":"database error"}

// replies must stay JSON, so warnings are never printed into them
ini_set('display_errors', '0');

$config = require './../config.php';
require_once './../auth/getUID.php';

header('Content-Type: application/json');

// most sends allowed per player in the last 60 seconds
const SEND_LIMIT = 30;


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

// a form on another site can only send text/plain, urlencoded or multipart
// without the browser asking first, so those are refused outright
$contentType = $_SERVER['CONTENT_TYPE'] ?? '';
if (stripos($contentType, 'application/json') !== 0){
    fail("unsupported content type", 415);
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

// the sender is always the token's owner; any uid or name fields for the
// sender in the body are ignored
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

    // every send counts toward the limit, whatever its reply. Times are UTC:
    // the database clock is New York time, which jumps back an hour in
    // November and would leave sends counted for an extra hour
    $logSend = $dbConn->prepare(
        "INSERT INTO friendRequestLog (uid, sentAt) VALUES (?, UTC_TIMESTAMP())"
    );
    $logSend->bind_param("s", $uid);
    $logSend->execute();
    $logSend->close();

    $clearOld = $dbConn->prepare(
        "DELETE FROM friendRequestLog WHERE uid = ? AND sentAt <= UTC_TIMESTAMP() - INTERVAL 60 SECOND"
    );
    $clearOld->bind_param("s", $uid);
    $clearOld->execute();
    $clearOld->close();

    $countSends = $dbConn->prepare(
        "SELECT COUNT(*) AS sends FROM friendRequestLog WHERE uid = ? AND sentAt > UTC_TIMESTAMP() - INTERVAL 60 SECOND"
    );
    $countSends->bind_param("s", $uid);
    $countSends->execute();
    $sends = (int) $countSends->get_result()->fetch_assoc()['sends'];
    $countSends->close();

    if ($sends > SEND_LIMIT){
        $dbConn->close();
        fail("Too many requests, try again in a minute", 429);
    }

    // the column's collation ignores capitals, so "friendb" finds "FriendB"
    $findPlayer = $dbConn->prepare(
        "SELECT uid FROM userData WHERE username = ? LIMIT 1"
    );
    $findPlayer->bind_param("s", $username);
    $findPlayer->execute();
    $player = $findPlayer->get_result()->fetch_assoc();
    $findPlayer->close();

    if ($player === null){
        $dbConn->close();
        fail("No player has that username", 404);
    }

    $toUid = $player['uid'];

    if ($toUid === $uid){
        $dbConn->close();
        fail("You can't add yourself", 400);
    }

    $friendCheck = $dbConn->prepare(
        "SELECT 1 FROM friends WHERE uid = ? AND friendUid = ?"
    );
    $friendCheck->bind_param("ss", $uid, $toUid);
    $friendCheck->execute();
    $isFriend = $friendCheck->get_result()->num_rows > 0;
    $friendCheck->close();

    if ($isFriend){
        $dbConn->close();
        fail("Already your friend", 409);
    }

    // a request the other player already sent to us doesn't stop this one;
    // both are stored and wait until one is accepted
    $addRequest = $dbConn->prepare(
        "INSERT INTO friendRequests (fromUid, toUid) VALUES (?, ?)"
    );
    $addRequest->bind_param("ss", $uid, $toUid);

    try {
        $addRequest->execute();
    } catch (mysqli_sql_exception $e){
        // 1062 = the (fromUid, toUid) row is already there
        if ($e->getCode() === 1062){
            $addRequest->close();
            $dbConn->close();
            fail("Request already sent", 409);
        }
        throw $e;
    }

    $addRequest->close();
    $dbConn->close();

    echo json_encode([
        "success" => true,
        "errorMsg" => ""
    ]);

} catch (mysqli_sql_exception $e){
    fail("database error", 500);
}
