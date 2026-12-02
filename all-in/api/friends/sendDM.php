<?php


$config = require './../config.php';
require_once './../auth/getUID.php';
require_once './../auth/uuid.php';

ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

header('Content-Type: application/json');

$MAX_MESSAGES = 1000;
$MAX_MESSAGE_LEN = 250;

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

$data = json_decode($input, true);

if(!is_array($data)){
    fail("no input received", 400);
}

if(!array_key_exists('authToken', $data) ||
    !array_key_exists('send_to', $data) ||
    !array_key_exists('contents', $data)
){
    fail("missing input", 401);
}


$auth_token = $data['authToken'];
$send_to = $data['send_to'];
$msg_contents = $data['contents'];

if(!is_string($msg_contents) || strlen($msg_contents) > $GLOBALS['MAX_MESSAGE_LEN'] || strlen(trim($msg_contents)) <= 0){
    fail("message invalid", 401);
}

$uidQuery = (array) getUID($auth_token);
if ($uidQuery['success'] === false){
    // getUID also fails on a database error, which isn't a login problem
    if (strpos($uidQuery['errorMsg'], "database error") === 0){
        fail("database error", 500);
    }
    fail("not logged in", 401);
}

$uid = $uidQuery['uid'];
$dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

try{

   
    $friend_check = $dbConn->prepare(
        "SELECT uid, friends FROM userData WHERE username = ?"
    );

    //my friend check
    $friend_check->bind_param("s", $send_to);
    $friend_check->execute();
    $result = $friend_check->get_result()->fetch_assoc();
    $friend_uid = $result['uid'] ?? false;

    if($friend_uid === false){
        fail("user not found", 404);
    }


    $friends = $result['friends'] ?? false;

    if($friends == false){
        fail("user not friend", 401);
    }
    $friends = json_decode($friends, true);

    if(!in_array($uid, $friends)){
        fail("user not friend", 401);
    }

    $get_my_username = $dbConn->prepare(
        "SELECT username FROM userData WHERE uid = ?"
    );
    $get_my_username->bind_param("s", $uid);
    $get_my_username->execute();
    $username = $get_my_username->get_result()->fetch_assoc()['username'];

    $build_id = [$uid, $friend_uid];
    sort($build_id);
    $id = $build_id[0] . $build_id[1];

    $dbConn->begin_transaction();

    $get_chat_log = $dbConn->prepare(
        "SELECT messages FROM direct_msgs WHERE id = ? FOR UPDATE"
    );

    $get_chat_log->bind_param("s", $id);
    $get_chat_log->execute();
    $result = $get_chat_log->get_result();
    $does_exist = $result->num_rows;
    $chat_data = $result->fetch_assoc();

    $messages = $chat_data['messages'] ?? false;

    $timestamp = (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d H:i:s');
    $message_block = [
        "author"=>$username,
        "timestamp"=>$timestamp,
        "content"=>$msg_contents
    ];

    if($messages === false){
        $messages = [];
    }else{
        $messages = json_decode($messages, true);
    }

    $messages[] = $message_block;

    if(count($messages) > $GLOBALS['MAX_MESSAGES']){
        array_shift($messages);
    }

    if($does_exist == 0){
        $create_chat = $dbConn->prepare(
            "INSERT IGNORE INTO direct_msgs
            (id) VALUES (?)"
        );
        $create_chat->bind_param("s", $id);
        $create_chat->execute();
        $create_chat->close();
    }

   

    $update_chat = $dbConn->prepare(
        "UPDATE direct_msgs SET messages = ? WHERE id = ?"
    );
    $packed_msgs = json_encode($messages);
    $update_chat->bind_param("ss", $packed_msgs, $id);
    $update_chat->execute();
    $dbConn->commit();

    echo json_encode([
        "success"=>true,
    ]);
    $get_chat_log->close();
    $update_chat->close();
    $dbConn->close();
       

}catch(mysqli_sql_exception $e){
    $dbConn->rollback();
    fail("database error" . $e, 500);
}