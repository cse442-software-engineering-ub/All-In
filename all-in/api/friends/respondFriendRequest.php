<?php

// expected input: POST request with a JSON body (Content-Type application/json),
//   {"authToken": ??, "username": ??, "accept": true or false}
// replies:
//   200 {"success":true,"errorMsg":""}
//   405 {"success":false,"errorMsg":"invalid method"}   not POST
//   415 {"success":false,"errorMsg":"unsupported content type"}   body isn't sent as JSON
//   400 {"success":false,"errorMsg":"no input received"}   body isn't a JSON object
//   401 {"success":false,"errorMsg":"missing required fields"}   no authToken, or not text
//   401 {"success":false,"errorMsg":"not logged in"}   bad or expired authToken
//   400 {"success":false,"errorMsg":"missing required fields"}   no username or accept, or wrong type
//   400 {"success":false,"errorMsg":"Type a username first"}   username blank after trimming
//   400 {"success":false,"errorMsg":"Username too long"}   over 100 characters
//   404 {"success":false,"errorMsg":"No player has that username"}
//   404 {"success":false,"errorMsg":"No request from that player"}   they haven't asked this player
//   500 {"success":false,"errorMsg":"database error"}
//
// accepting adds each player to the other's friends and removes the requests
// both ways; declining removes only the request from that player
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

// the list without any copy of $uid, renumbered so it stays a JSON list
function withoutUid($list, $uid){
    return array_values(array_filter($list, function ($item) use ($uid){
        return $item !== $uid;
    }));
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

// the player answering is always the token's owner; any uid or name fields
// for other players in the body are ignored
$uid = $uidQuery['uid'];

// accept must be a real true or false, not "yes" or 1
if (!array_key_exists('username', $data) || !is_string($data['username'])
    || !array_key_exists('accept', $data) || !is_bool($data['accept'])){
    fail("missing required fields", 400);
}

$username = trim($data['username']);
$accept = $data['accept'];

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

    $fromUid = $player['uid'];

    // a player never has a request from themself
    if ($fromUid === $uid){
        $dbConn->close();
        fail("No request from that player", 404);
    }

    // lock both rows so another send or answer at the same moment can't
    // overwrite these lists. Locking in uid order (as sendFriendRequest.php
    // does) means they wait in line instead of deadlocking
    $dbConn->begin_transaction();

    $lockRows = $dbConn->prepare(
        "SELECT uid, friends, friendRequests FROM userData WHERE uid IN (?, ?) ORDER BY uid FOR UPDATE"
    );
    $lockRows->bind_param("ss", $uid, $fromUid);
    $lockRows->execute();
    $rows = [];
    foreach ($lockRows->get_result() as $row){
        $rows[$row['uid']] = $row;
    }
    $lockRows->close();

    if (!isset($rows[$fromUid])){
        // the other player was just removed
        $dbConn->rollback();
        $dbConn->close();
        fail("No player has that username", 404);
    }

    if (!isset($rows[$uid])){
        // a player with no userData row has no requests
        $dbConn->rollback();
        $dbConn->close();
        fail("No request from that player", 404);
    }

    $myRequests = uidList($rows[$uid]['friendRequests']);

    if ($myRequests === null){
        $dbConn->rollback();
        $dbConn->close();
        fail("database error", 500);
    }

    if (!in_array($fromUid, $myRequests, true)){
        $dbConn->rollback();
        $dbConn->close();
        fail("No request from that player", 404);
    }

    $myRequests = withoutUid($myRequests, $fromUid);

    if ($accept){
        $myFriends = uidList($rows[$uid]['friends']);
        $theirFriends = uidList($rows[$fromUid]['friends']);
        $theirRequests = uidList($rows[$fromUid]['friendRequests']);

        if ($myFriends === null || $theirFriends === null || $theirRequests === null){
            $dbConn->rollback();
            $dbConn->close();
            fail("database error", 500);
        }

        if (!in_array($fromUid, $myFriends, true)){
            $myFriends[] = $fromUid;
        }
        if (!in_array($uid, $theirFriends, true)){
            $theirFriends[] = $uid;
        }
        // a request this player sent them is answered by this too
        $theirRequests = withoutUid($theirRequests, $uid);

        $myFriendsJson = json_encode($myFriends);
        $myRequestsJson = json_encode($myRequests);
        $theirFriendsJson = json_encode($theirFriends);
        $theirRequestsJson = json_encode($theirRequests);

        $saveRow = $dbConn->prepare(
            "UPDATE userData SET friends = ?, friendRequests = ? WHERE uid = ?"
        );
        $saveRow->bind_param("sss", $myFriendsJson, $myRequestsJson, $uid);
        $saveRow->execute();
        $saveRow->bind_param("sss", $theirFriendsJson, $theirRequestsJson, $fromUid);
        $saveRow->execute();
        $saveRow->close();
    } else {
        // declining leaves any request this player sent them in place
        $myRequestsJson = json_encode($myRequests);

        $saveRow = $dbConn->prepare(
            "UPDATE userData SET friendRequests = ? WHERE uid = ?"
        );
        $saveRow->bind_param("ss", $myRequestsJson, $uid);
        $saveRow->execute();
        $saveRow->close();
    }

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
