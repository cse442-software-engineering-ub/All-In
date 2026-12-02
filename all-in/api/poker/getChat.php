<?php


$config = require './../config.php';
require_once './../auth/getUID.php';
require_once './../auth/uuid.php';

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

if(!array_key_exists('lobbyId', $data)
){
    fail("missing input", 401);
}

$lobby_id = $data['lobbyId'];


try{

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

    $init_check = $dbConn->prepare(
        "SELECT lobby_members, chat FROM playerLobbies WHERE lobby_id = ?"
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
    $chat = json_decode($check_data['chat'], true);

    echo (json_encode([
        "success"=>true,
        "chatLog"=>$chat
    ]));
    $init_check->close();
    $dbConn->close();


}    catch(mysqli_sql_exception $e){
    fail("database error" . $e, 500);
}
