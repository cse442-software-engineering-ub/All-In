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

if (!is_string($player_id) || !is_string($lobby_id)){
    fail("invalid input", 401);
}

try{

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

    $lobby_check = $dbConn->prepare(
        "SELECT host_id, lobby_members, game_state, in_waiting_room FROM playerLobbies WHERE lobby_id = ?"
    );

    $lobby_check->bind_param("s", $lobby_id);
    $lobby_check->execute();
    $query = ($lobby_check->get_result());
    $rows = $query->num_rows;

    if($rows == 0){
        fail("lobby not found", 401);
    }

  

    $lobby_data = ($query->fetch_assoc());
    $curr_members = json_decode($lobby_data['lobby_members'], true);
    $host_id = $lobby_data['host_id'];
    $in_waiting = (bool)$lobby_data['in_waiting_room'];
    $game_state = json_decode($lobby_data['game_state'], true);

    if($in_waiting == true){
        fail("cannot abandon from the waiting room", 401);
    }

    $member = $curr_members[$player_id] ?? -1;
    if ($member === -1){
        fail("player not found", 401);
    }
    
    if ($player_id == $host_id){
        $set_abandon->close();
        $lobby_check->close();
        $dbConn->close();
        fail("host cannot abandon the lobby", 401);
    }else{

        $game_state['order'][$player_id]['abandoned'] = true;
        $encoded_game_state = json_encode($game_state);
        $set_abandon = $dbConn->prepare(
            "UPDATE playerLobbies SET game_state = ? WHERE lobby_id = ?"
        );
        $set_abandon->bind_param("ss", $encoded_game_state, $lobby_id);
        $set_abandon->execute();
    }

    echo json_encode([
        "success"=>true
    ]);

    $set_abandon->close();
    $lobby_check->close();
    $dbConn->close();


}catch(mysqli_sql_exception $e){
    fail("database error" . $e, 500);
}
