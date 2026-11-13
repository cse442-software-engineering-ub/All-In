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
    !array_key_exists('lobbyId', $data) ||
    !array_key_exists('password', $data)
){
    fail("missing input", 401);
}


$auth_token = $data['authToken'];
$lobby_id = $data['lobbyId'];
$lobby_password = $data['password'];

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

    $lobby_check = $dbConn->prepare(
        "SELECT entry_cost, lobby_password, in_waiting_room, max_size, lobby_members, heartbeat_timestamps FROM playerLobbies WHERE lobby_id = ?"
    );

    $lobby_check->bind_param("s", $lobby_id);
    $lobby_check->execute();
    $lobby_result = $lobby_check->get_result();
    $does_lobby_exist = ($lobby_result)->num_rows;
    $lobby_data = ($lobby_result)->fetch_assoc();
    
    if ($does_lobby_exist == 0){
        $lobby_check->close();
        $dbConn->close();
        fail("lobby not found", 401);
    }
    $time_stamps = json_decode($lobby_data['heartbeat_timestamps'], true);
    if ((bool)$lobby_data['in_waiting_room'] == false){
        $lobby_check->close();
        $dbConn->close();
        fail("game in progress, not joinable", 401);
    }

    if (hash('sha256', $lobby_password) != $lobby_data['lobby_password'] && $lobby_data['lobby_password'] != ""){
        $lobby_check->close();
        $dbConn->close();
        fail("incorrect password", 401);
    }

    $my_data_check = $dbConn->prepare(
        "SELECT balance, username FROM userData WHERE uid = ?"
    );
    $my_data_check->bind_param("s", $uid);
    $my_data_check->execute();
    $my_data_list = ($my_data_check->get_result())->fetch_assoc();
    $balance = ($my_data_list)['balance'];
    $my_username = ($my_data_list)['username'];

    if ($balance < $lobby_data['entry_cost']){
        $lobby_check->close();
        $my_data_check->close();
        $dbConn->close();
        fail("insufficient funds to join lobby", 401);
    }
    
    $my_data_check->close();

    $max_size = $lobby_data['max_size'];

    $curr_lobby_members = json_decode($lobby_data['lobby_members'], true);

    $curr_member_count = count($curr_lobby_members);

    if ($curr_member_count >= $max_size){
        $lobby_check->close();
        $dbConn->close();
        fail("lobby is full", 401);
    }


    foreach (array_keys($curr_lobby_members) as $member){
        if ($curr_lobby_members[$member]['uid'] == $uid){
            $lobby_check->close();
            $dbConn->close();
            echo json_encode([
                "success"=>true,
                "playerId"=>$member
            ]);
            exit;
        }
        
    }

    $my_game_id = uuid4();
    $my_entry = [
        "uid"=>$uid,
        "username"=>$my_username
    ];

    $curr_lobby_members[$my_game_id] = $my_entry;
    $encoded_members = json_encode($curr_lobby_members);
    $time_stamps[$my_game_id] = (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d H:i:s');
    $encoded_time = json_encode($time_stamps);

    $join_lobby_cmd = $dbConn->prepare(
        "UPDATE playerLobbies SET lobby_members = ?, heartbeat_timestamps = ? WHERE lobby_id = ?"
    );


    $join_lobby_cmd->bind_param("sss", $encoded_members, $encoded_time, $lobby_id);
    $join_lobby_cmd->execute();
    $join_lobby_cmd->close();
    $lobby_check->close();
    $dbConn->close();

    echo json_encode([
        "success"=>true,
        "playerId"=>$my_game_id
    ]);


}catch(mysqli_sql_exception $e){
    fail("database error" . $e, 500);
}