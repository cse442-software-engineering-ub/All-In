<?php

// expected input: POST request with a JSON body (Content-Type application/json),
//   {"authToken": ??}
// replies:
//   200 {"success":true,"username":"…","chats":[{"username":"…","total":0,
//        "messages":[{"author":"…","timestamp":"Y-m-d H:i:s","content":"…"}]}],"errorMsg":""}
//   405 {"success":false,"errorMsg":"invalid method"}   not POST
//   415 {"success":false,"errorMsg":"unsupported content type"}   body isn't sent as JSON
//   400 {"success":false,"errorMsg":"no input received"}   body isn't a JSON object
//   401 {"success":false,"errorMsg":"missing required fields"}   no authToken, or not text
//   401 {"success":false,"errorMsg":"not logged in"}   bad or expired authToken
//   500 {"success":false,"errorMsg":"database error"}
//
// The newest messages of the token owner's chat with each friend, in one
// request, so the app can tell when a friend has written without asking for
// every chat in full (getDMs.php). username is the token owner's own name.
// chats holds only friends with at least one message, newest chat first;
// messages is that chat's newest RECENT messages, oldest first, and total is
// how many the chat has in all.

// replies must stay JSON, so warnings are never printed into them
ini_set('display_errors', '0');

$config = require './../config.php';
require_once './../auth/getUID.php';

header('Content-Type: application/json');

const RECENT = 50;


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

// the chat id sendDM.php uses: both uids sorted, then joined
function chatId($uidA, $uidB){
    $pair = [$uidA, $uidB];
    sort($pair);
    return $pair[0] . $pair[1];
}


if ($_SERVER['REQUEST_METHOD'] != 'POST'){
    fail("invalid method", 405);
}

$contentType = $_SERVER['CONTENT_TYPE'] ?? '';
if (stripos($contentType, 'application/json') !== 0){
    fail("unsupported content type", 415);
}

$input = file_get_contents('php://input');

if (!(json_decode($input) instanceof stdClass)){
    fail("no input received", 400);
}
$data = json_decode($input, true);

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

    $getMe = $dbConn->prepare(
        "SELECT username, friends FROM userData WHERE uid = ?"
    );
    $getMe->bind_param("s", $uid);
    $getMe->execute();
    $me = $getMe->get_result()->fetch_assoc();
    $getMe->close();

    if ($me === null){
        $dbConn->close();
        fail("not logged in", 401);
    }

    $friendUids = uidList($me['friends']);
    if ($friendUids === null){
        $dbConn->close();
        fail("database error", 500);
    }

    $chats = [];

    if (count($friendUids) > 0){
        // each friend's name, by the chat id shared with them
        $placeholders = implode(", ", array_fill(0, count($friendUids), "?"));
        $getNames = $dbConn->prepare(
            "SELECT uid, username FROM userData WHERE uid IN ($placeholders)"
        );
        $getNames->bind_param(str_repeat("s", count($friendUids)), ...$friendUids);
        $getNames->execute();
        $nameByChat = [];
        foreach ($getNames->get_result() as $friend){
            $nameByChat[chatId($uid, $friend['uid'])] = (string) $friend['username'];
        }
        $getNames->close();

        if (count($nameByChat) > 0){
            $chatIds = array_keys($nameByChat);
            $placeholders = implode(", ", array_fill(0, count($chatIds), "?"));
            $getChats = $dbConn->prepare(
                "SELECT id, messages FROM direct_msgs WHERE id IN ($placeholders)"
            );
            $getChats->bind_param(str_repeat("s", count($chatIds)), ...$chatIds);
            $getChats->execute();
            foreach ($getChats->get_result() as $chat){
                $messages = json_decode($chat['messages'] ?? 'null', true);
                if (!is_array($messages) || count($messages) === 0){
                    continue;
                }
                $messages = array_values($messages);
                $chats[] = [
                    "username" => $nameByChat[$chat['id']],
                    "total" => count($messages),
                    "messages" => array_slice($messages, -RECENT)
                ];
            }
            $getChats->close();
        }
    }

    $dbConn->close();

    // newest chat first ("Y-m-d H:i:s" sorts as text)
    usort($chats, function ($a, $b){
        $newestA = (string) (end($a['messages'])['timestamp'] ?? '');
        $newestB = (string) (end($b['messages'])['timestamp'] ?? '');
        return strcmp($newestB, $newestA);
    });

    echo json_encode([
        "success" => true,
        "username" => (string) $me['username'],
        "chats" => $chats,
        "errorMsg" => ""
    ]);

} catch (Throwable $e){
    fail("database error", 500);
}
