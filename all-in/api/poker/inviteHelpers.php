<?php

// Shared by the lobby invite endpoints (card 206): inviteFriend.php,
// getInvites.php and respondInvite.php. They follow the same request rules as
// the friends endpoints (api/friends/), checked in this order:
//   405 "invalid method"             not POST
//   415 "unsupported content type"   body isn't sent as JSON
//   400 "no input received"          body isn't a JSON object
//   401 "missing required fields"    no authToken, or not text
//   401 "not logged in"              bad or expired authToken
//   500 "database error"
//
// Invites are kept in playerLobbies.invites: a JSON list of the invited
// players' uids, NULL meaning none.

// replies must stay JSON, so warnings are never printed into them
ini_set('display_errors', '0');

require_once __DIR__ . '/../auth/getUID.php';

header('Content-Type: application/json');


function fail($errorMsg, $status){
    http_response_code($status);
    echo json_encode([
        "success" => false,
        "errorMsg" => $errorMsg
    ]);
    exit;
}

// Checks the method, content type, body and login. Returns [body, uid], where
// uid is always the token's owner: fields in the body naming another player
// are never read.
function readInviteRequest(){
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

    return [$data, $uidQuery['uid']];
}

// Reads a JSON list of uids (invites, friends); NULL means an empty list.
// Returns null if the stored value isn't a list of uids, so it's never
// overwritten.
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

// The uids of the players seated in a lobby, from its lobby_members column
// ({player_id: {"uid", "username"}, ...}). Returns null if it can't be read.
function memberUids($stored){
    $members = json_decode($stored ?? '', true);
    if (!is_array($members)){
        return null;
    }
    $uids = [];
    foreach ($members as $member){
        if (is_array($member) && isset($member['uid'])){
            $uids[] = (string) $member['uid'];
        }
    }
    return $uids;
}

// Closes the connection after a rollback, ignoring errors, before a failure reply
function giveUp($dbConn){
    try {
        $dbConn->rollback();
        $dbConn->close();
    } catch (Throwable $ignored){
    }
}
