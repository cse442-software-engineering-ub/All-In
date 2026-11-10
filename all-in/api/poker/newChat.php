<?php


$config = require './../config.php';
require_once './../auth/getUID.php';
require_once './../auth/uuid.php';
require_once './chatMute.php';

header('Content-Type: application/json');

// ini_set('display_errors', 1);
// ini_set('display_startup_errors', 1);
// error_reporting(E_ALL);

ignore_user_abort(false);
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

if(!array_key_exists('lobbyId', $data) ||
    !array_key_exists('playerId', $data) ||
    !array_key_exists('message', $data)
){
    fail("missing input", 401);
}

$my_player_id = $data['playerId'];
$lobby_id = $data['lobbyId'];
$message = $data['message'];

if ($message === ""){
    fail("message cannot be empty", 401);
}


try{

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

    $init_check = $dbConn->prepare(
        "SELECT lobby_members, chat, chat_muted FROM playerLobbies WHERE lobby_id = ?"
    ); 

    $init_check->bind_param("s", $lobby_id);
    $init_check->execute();
    $check_results = $init_check->get_result();
    $lobby_exists = ($check_results)->num_rows;

    if ($lobby_exists == 0){
        $init_check->close();
        $dbConn->close();
        fail("lobby for status query does not exist", 404);
    }

    $check_data = $check_results->fetch_assoc();
    $lobby_members = json_decode($check_data['lobby_members'], true);
    $chat = json_decode($check_data['chat'], true);

    if(!array_key_exists($my_player_id, $lobby_members)){
        $init_check->close();
        $dbConn->close();
        fail("cannot post chat to lobby you are not in", 401);
    }

    // card 171: a player who muted the chat can't send, and nothing is saved
    if(isMuted($check_data['chat_muted'], $my_player_id)){
        $init_check->close();
        $dbConn->close();
        fail("chat is muted", 403);
    }
    $init_check->close();
    $new_chat = [
        "contents"=>$message,
        "author"=>$lobby_members[$my_player_id]['username'],
        "timestamp"=>(new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d H:i:s')
    ];

    $chat[] = $new_chat;

    if(count($chat) > 50){
        array_shift($chat);
    }
    $encoded_chat = json_encode($chat);

    $chat_update = $dbConn->prepare(
        "UPDATE playerLobbies SET chat = ? WHERE lobby_id = ?"
    );
    $chat_update->bind_param("ss", $encoded_chat, $lobby_id);
    $chat_update->execute();

    echo json_encode([
        "success"=>true
    ]);

    $chat_update->close();
    $dbConn->close();

}catch(mysqli_sql_exception $e){
    fail("database error" . $e, 500);
}
