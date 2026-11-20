<?php


$config = require './../config.php';
require_once './../auth/getUID.php';
require_once './../auth/uuid.php';

ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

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

$data = json_decode($input, true);

if(!is_array($data)){
    fail("no input received", 400);
}

if(!array_key_exists('authToken', $data) ||
    !array_key_exists('friend_name', $data) 
){
    fail("missing input", 401);
}


$auth_token = $data['authToken'];
$friend_name = $data['friend_name'];

$uidQuery = (array) getUID($auth_token);
if ($uidQuery['success'] === false){
    // getUID also fails on a database error, which isn't a login problem
    if (strpos($uidQuery['errorMsg'], "database error") === 0){
        fail("database error", 500);
    }
    fail("not logged in", 401);
}

$uid = $uidQuery['uid'];

try{

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

    $friend_check = $dbConn->prepare(
        "SELECT uid, friends FROM userData WHERE username = ?"
    );

    //my friend check
    $friend_check->bind_param("s", $friend_name);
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
    $build_id = [$uid, $friend_uid];
    sort($build_id);

    $id = $build_id[0] . $build_id[1];

    $get_chat_log = $dbConn->prepare(
        "SELECT messages FROM direct_msgs WHERE id = ?"
    );

    $get_chat_log->bind_param("s", $id);
    $get_chat_log->execute();
    $result = $get_chat_log->get_result();
    $does_exist = $result->num_rows;
    $chat_data = $result->fetch_assoc();

    $messages = $chat_data['messages'] ?? false;

    if($messages === false){
        $messages = [];
    }else{
        $messages = json_decode($messages, true);
    }

    echo json_encode([
        "success"=>true,
        "messages"=>$messages
    ]);
    $get_chat_log->close();
    $dbConn->close();
       

}catch(mysqli_sql_exception $e){
    fail("database error" . $e, 500);
}