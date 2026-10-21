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
//   404 {"success":false,"errorMsg":"No player has that username"}
//   400 {"success":false,"errorMsg":"You can't add yourself"}
//   409 {"success":false,"errorMsg":"Already your friend"}
//   409 {"success":false,"errorMsg":"Request already sent"}
//   500 {"success":false,"errorMsg":"database error"}
//
// stored in userData (both JSON lists of uids, NULL means empty):
//   friends          the player's friends; a friendship is on both players' rows
//   friendRequests   uids of players waiting for this player to accept them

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

// reads a friends/friendRequests column; NULL means an empty list.
// Returns null if the stored value isn't a list of uids, so it's never overwritten
function uidList($stored){
    if ($stored === null){
        return [];
    }
    $list = json_decode($stored, true);
    if (!is_array($list) || !array_is_list($list)){
        return null;
    }
    foreach ($list as $item){
        if (!is_string($item)){
            return null;
        }
    }
    return $list;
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

    // lock both rows so two sends at once can't overwrite each other's list.
    // Locking in uid order means two players requesting each other at the
    // same moment wait in line instead of deadlocking
    $dbConn->begin_transaction();

    $lockRows = $dbConn->prepare(
        "SELECT uid, friends, friendRequests FROM userData WHERE uid IN (?, ?) ORDER BY uid FOR UPDATE"
    );
    $lockRows->bind_param("ss", $uid, $toUid);
    $lockRows->execute();
    $rows = [];
    foreach ($lockRows->get_result() as $row){
        $rows[$row['uid']] = $row;
    }
    $lockRows->close();

    if (!isset($rows[$uid]) || !isset($rows[$toUid])){
        // the sender has no userData row, or the other player was just removed
        $dbConn->rollback();
        $dbConn->close();
        fail("No player has that username", 404);
    }

    $myFriends = uidList($rows[$uid]['friends']);
    $theirRequests = uidList($rows[$toUid]['friendRequests']);

    if ($myFriends === null || $theirRequests === null){
        $dbConn->rollback();
        $dbConn->close();
        fail("database error", 500);
    }

    if (in_array($toUid, $myFriends, true)){
        $dbConn->rollback();
        $dbConn->close();
        fail("Already your friend", 409);
    }

    if (in_array($uid, $theirRequests, true)){
        $dbConn->rollback();
        $dbConn->close();
        fail("Request already sent", 409);
    }

    // a request the other player already sent to us doesn't stop this one;
    // both are stored and wait until one is accepted
    $theirRequests[] = $uid;
    $requestsJson = json_encode($theirRequests);

    $addRequest = $dbConn->prepare(
        "UPDATE userData SET friendRequests = ? WHERE uid = ?"
    );
    $addRequest->bind_param("ss", $requestsJson, $toUid);
    $addRequest->execute();
    $addRequest->close();

    $dbConn->commit();
    $dbConn->close();

    echo json_encode([
        "success" => true,
        "errorMsg" => ""
    ]);

} catch (mysqli_sql_exception $e){
    try {
        $dbConn->rollback();
        $dbConn->close();
    } catch (Throwable $ignored){
    }
    fail("database error", 500);
}
