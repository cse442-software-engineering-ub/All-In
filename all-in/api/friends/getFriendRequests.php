<?php

// expected input: POST request with a JSON body (Content-Type application/json),
//   {"authToken": ??}
// replies:
//   200 {"success":true,"requests":[{"username":"…","avatar":"…","lifetimeGains":0}],"errorMsg":""}
//         the requests sent to the player, A to Z ignoring capitals
//   405 {"success":false,"errorMsg":"invalid method"}   not POST
//   415 {"success":false,"errorMsg":"unsupported content type"}   body isn't sent as JSON
//   400 {"success":false,"errorMsg":"no input received"}   body isn't a JSON object
//   401 {"success":false,"errorMsg":"missing required fields"}   no authToken, or not text
//   401 {"success":false,"errorMsg":"not logged in"}   bad or expired authToken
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
// Returns null if the stored value isn't a list of uids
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

// the list is always the token owner's; any uid or name fields in the body
// are ignored
$uid = $uidQuery['uid'];


try {

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);
    $dbConn->set_charset('utf8mb4');

    $getMine = $dbConn->prepare(
        "SELECT friendRequests FROM userData WHERE uid = ?"
    );
    $getMine->bind_param("s", $uid);
    $getMine->execute();
    $mine = $getMine->get_result()->fetch_assoc();
    $getMine->close();

    // a player with no userData row has no requests
    $fromUids = $mine === null ? [] : uidList($mine['friendRequests']);

    if ($fromUids === null){
        $dbConn->close();
        fail("database error", 500);
    }

    $fromUids = array_values(array_unique($fromUids));
    $requests = [];

    if (count($fromUids) > 0){
        // one ? per uid, so the uids are only ever passed as values
        $placeholders = implode(', ', array_fill(0, count($fromUids), '?'));
        $getSenders = $dbConn->prepare(
            "SELECT username, avatar, lifetimeGains FROM userData WHERE uid IN ($placeholders)"
        );
        $getSenders->bind_param(str_repeat("s", count($fromUids)), ...$fromUids);
        $getSenders->execute();

        // a uid whose player was removed has no row and is left out
        foreach ($getSenders->get_result() as $row){
            $requests[] = [
                "username" => (string) ($row['username'] ?? ''),
                "avatar" => (string) ($row['avatar'] ?? ''),
                "lifetimeGains" => (int) ($row['lifetimeGains'] ?? 0)
            ];
        }
        $getSenders->close();
    }

    $dbConn->close();

    // sorted here rather than in SQL so capitals are ignored the same way on
    // aptitude's MySQL and the local MariaDB
    usort($requests, function ($a, $b){
        $byName = strcmp(mb_strtolower($a['username']), mb_strtolower($b['username']));
        return $byName !== 0 ? $byName : strcmp($a['username'], $b['username']);
    });

    echo json_encode([
        "success" => true,
        "requests" => $requests,
        "errorMsg" => ""
    ]);

} catch (mysqli_sql_exception $e){
    try {
        $dbConn->close();
    } catch (Throwable $ignored){
    }
    fail("database error", 500);
}
