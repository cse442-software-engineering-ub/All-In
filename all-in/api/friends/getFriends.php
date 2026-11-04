<?php

// expected input: POST request with a JSON body (Content-Type application/json),
//   {"authToken": ??}
// replies:
//   200 {"success":true,"friends":[{"username":"…","avatar":"…","lifetimeGains":0}],"errorMsg":""}
//   405 {"success":false,"errorMsg":"invalid method"}   not POST
//   415 {"success":false,"errorMsg":"unsupported content type"}   body isn't sent as JSON
//   400 {"success":false,"errorMsg":"no input received"}   body isn't a JSON object
//   401 {"success":false,"errorMsg":"missing required fields"}   no authToken, or not text
//   401 {"success":false,"errorMsg":"not logged in"}   bad or expired authToken
//   500 {"success":false,"errorMsg":"database error"}
//
// friends are the token owner's only (any uid or username in the body is
// ignored), sorted A to Z ignoring capitals. A NULL avatar or lifetimeGains
// comes back as "" and 0. A uid in the list with no player row is left out.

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
// Returns null if the stored value isn't a list of uids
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

$uid = $uidQuery['uid'];


try {

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);
    $dbConn->set_charset('utf8mb4');

    $getList = $dbConn->prepare(
        "SELECT friends FROM userData WHERE uid = ?"
    );
    $getList->bind_param("s", $uid);
    $getList->execute();
    $row = $getList->get_result()->fetch_assoc();
    $getList->close();

    $friendUids = uidList($row === null ? null : $row['friends']);

    if ($friendUids === null){
        $dbConn->close();
        fail("database error", 500);
    }

    $friends = [];

    if (count($friendUids) > 0){
        // one ? per friend; ORDER BY username uses the column's collation,
        // which ignores capitals, so "aSeed" comes before "FriendB"
        $placeholders = implode(", ", array_fill(0, count($friendUids), "?"));
        $getFriends = $dbConn->prepare(
            "SELECT username, avatar, lifetimeGains FROM userData WHERE uid IN ($placeholders) ORDER BY username"
        );
        $getFriends->bind_param(str_repeat("s", count($friendUids)), ...$friendUids);
        $getFriends->execute();

        foreach ($getFriends->get_result() as $friend){
            $friends[] = [
                "username" => (string) $friend['username'],
                "avatar" => $friend['avatar'] ?? "",
                "lifetimeGains" => (int) ($friend['lifetimeGains'] ?? 0)
            ];
        }
        $getFriends->close();
    }

    $dbConn->close();

    echo json_encode([
        "success" => true,
        "friends" => $friends,
        "errorMsg" => ""
    ]);

} catch (Throwable $e){
    fail("database error", 500);
}
