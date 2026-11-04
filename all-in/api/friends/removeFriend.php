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
//   404 {"success":false,"errorMsg":"Not your friend"}   neither has the other, or yourself
//   500 {"success":false,"errorMsg":"database error"}
//
// Ends the friendship for both players: each is taken out of the other's
// friends, whichever side has it, so a half-saved friendship is cleaned up too.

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

// reads a friends column; NULL means an empty list.
// Returns null if the stored value isn't a list of uids, so it's never overwritten
function uidList($stored){
    if ($stored === null){
        return [];
    }
    $list = json_decode($stored, true);
    // array_values($list) === $list is true only for a plain list
    // (array_is_list does the same but needs PHP 8.1)
    if (!is_array($list) || array_values($list) !== $list){
        return null;
    }
    foreach ($list as $item){
        if (!is_string($item)){
            return null;
        }
    }
    return $list;
}

// the list without $uid (every copy of it)
function without($list, $uid){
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

// the player is always the token's owner; any uid or name fields for the
// player in the body are ignored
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

    $otherUid = $player['uid'];

    // you're never in your own friends
    if ($otherUid === $uid){
        $dbConn->close();
        fail("Not your friend", 404);
    }

    // lock both rows so a send or accept at the same moment can't overwrite
    // the lists. Locking in uid order means two players removing each other
    // at once wait in line instead of deadlocking
    $dbConn->begin_transaction();

    $lockRows = $dbConn->prepare(
        "SELECT uid, friends FROM userData WHERE uid IN (?, ?) ORDER BY uid FOR UPDATE"
    );
    $lockRows->bind_param("ss", $uid, $otherUid);
    $lockRows->execute();
    $rows = [];
    foreach ($lockRows->get_result() as $row){
        $rows[$row['uid']] = $row;
    }
    $lockRows->close();

    if (!isset($rows[$uid]) || !isset($rows[$otherUid])){
        // the player has no userData row, or the other player was just removed
        $dbConn->rollback();
        $dbConn->close();
        fail("No player has that username", 404);
    }

    $myFriends = uidList($rows[$uid]['friends']);
    $theirFriends = uidList($rows[$otherUid]['friends']);

    if ($myFriends === null || $theirFriends === null){
        $dbConn->rollback();
        $dbConn->close();
        fail("database error", 500);
    }

    if (!in_array($otherUid, $myFriends, true) && !in_array($uid, $theirFriends, true)){
        $dbConn->rollback();
        $dbConn->close();
        fail("Not your friend", 404);
    }

    // take each out of the other's list, whichever side has it
    $saveFriends = $dbConn->prepare(
        "UPDATE userData SET friends = ? WHERE uid = ?"
    );
    foreach ([[$uid, without($myFriends, $otherUid)], [$otherUid, without($theirFriends, $uid)]] as [$rowUid, $list]){
        $listJson = json_encode($list);
        $saveFriends->bind_param("ss", $listJson, $rowUid);
        $saveFriends->execute();
    }
    $saveFriends->close();

    $dbConn->commit();
    $dbConn->close();

    echo json_encode([
        "success" => true,
        "errorMsg" => ""
    ]);

} catch (Throwable $e){
    try {
        $dbConn->rollback();
        $dbConn->close();
    } catch (Throwable $ignored){
    }
    fail("database error", 500);
}
