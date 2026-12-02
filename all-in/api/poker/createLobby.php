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

if(!array_key_exists('authToken', $data) ||
    !array_key_exists('gamePassword', $data) ||
    !array_key_exists('entryCost', $data)
){
    fail("missing input", 401);
}

$auth_token = $data['authToken'];
$game_password = $data['gamePassword'];
$entry_cost = $data['entryCost'];



if ($entry_cost < 100 || !is_int($entry_cost)){
    fail("buy in must be at lest 100", 401);
}

$uidQuery = (array) getUID($auth_token);
if ($uidQuery['success'] === false){
    // getUID also fails on a database error, which isn't a login problem
    if (strpos($uidQuery['errorMsg'], "database error") === 0){
        fail("database error", 500);
    }
    fail("not logged in", 401);
}

$host_id = $uidQuery['uid'];
$host_game_id = uuid4();
$lobby_id = uuid4();
$max_size = 5;
$pregame = (int)true;

try {
    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

    $existing_lobby_check = $dbConn->prepare(
        "SELECT * FROM playerLobbies WHERE host_id = ?"
    );

    $existing_lobby_check->bind_param("s", $host_id);
    $existing_lobby_check->execute();
    $exist_result = $existing_lobby_check->get_result();
    $rows = $exist_result->num_rows;

    if ($rows != 0){
        $exist_result->close();
        $dbConn->close();
        fail("you already have a lobby, cannot make new one", 403);
    }
    $existing_lobby_check->close();
    $get_host_info = $dbConn->prepare(
        "SELECT username, balance FROM userData WHERE uid = ?"
    );

    $get_host_info->bind_param("s", $host_id);
    $get_host_info->execute();
    $host_data = (($get_host_info->get_result())->fetch_assoc());
    $host_username = $host_data['username'];
    $lobby_name = ($host_username . "'s lobby");
    $pass_hash = hash('sha256', $game_password);

    if ($game_password === ""){
        $pass_hash = $game_password;
    }


    if($entry_cost > $host_data['balance']){
        $get_host_info->close();
        $dbConn->close();
        fail("insufficient balance", 401);
    }

    $createLobby = $dbConn->prepare(
        "INSERT INTO playerLobbies
        (host_id, lobby_id, entry_cost, lobby_name, lobby_password, in_waiting_room, max_size, lobby_members, heartbeat_timestamps, chat, game_state) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ");

    $lobby_members = [
        $host_game_id=>[
        "uid"=>$host_id,
        "username"=>$host_username
        ]
    ];

    $json_lobby_members = json_encode($lobby_members);
    $json_chat = json_encode([]);
    $json_game_state = json_encode([]);
    
    $heartbeat_timestamps = [
        $host_game_id=>(new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d H:i:s')
    ];
    $coded_heartbeat = json_encode($heartbeat_timestamps);


    $createLobby->bind_param("ssissiissss",
        $host_id,
        $lobby_id,
        $entry_cost,
        $lobby_name,
        $pass_hash,
        $pregame,
        $max_size,
        $json_lobby_members,
        $coded_heartbeat,
        $json_chat,
        $json_game_state
    );
    
    $createLobby->execute();

    echo json_encode([
        "success"=>true,
        "player_id"=>$host_game_id,
        "lobby_id"=>$lobby_id
    ]);
    $exist_result->close();
    $dbConn->close();


}catch(mysqli_sql_exception $e){
    fail("database error" . $e, 500);
}


