<?php


$config = require './../config.php';
require_once './../auth/getUID.php';
require_once './../auth/uuid.php';

// ini_set('display_errors', 1);
// ini_set('display_startup_errors', 1);
// error_reporting(E_ALL);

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

if(!array_key_exists('playerId', $data) ||
    !array_key_exists('lobbyId', $data)
){
    fail("missing input", 401);
}


$player_id = $data['playerId'];
$lobby_id = $data['lobbyId'];


try{

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

    $init_check = $dbConn->prepare(
        "SELECT heartbeat_timestamps FROM playerLobbies WHERE lobby_id = ?"
    );
    $init_check->bind_param("s", $lobby_id);
    $init_check->execute();
    $results = $init_check->get_result();

    if($results->num_rows == 0){
        fail("lobby unknown", 404);
    }
    $raw_heartbeats = ($results->fetch_assoc());
    $heartbeats = json_decode($raw_heartbeats['heartbeat_timestamps'],true);

    if (!array_key_exists($player_id, $heartbeats)){
        fail("cannot update heartbeat; not member of lobby", 401);
    }
    $init_check->close();

    $heartbeats[$player_id] = (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d H:i:s');
    $encoded_heartbeats = json_encode($heartbeats);


    $update_heartbeat = $dbConn->prepare(
        "UPDATE playerLobbies SET heartbeat_timestamps = ? WHERE lobby_id = ?"
    );
    $update_heartbeat->bind_param("ss", $encoded_heartbeats, $lobby_id);
    $update_heartbeat->execute();

    $update_heartbeat->close();
    $dbConn->close();

    echo json_encode([
        "success"=>true
    ]);

    
}catch(mysqli_sql_exception $e){
    fail("database error" . $e, 500);
}