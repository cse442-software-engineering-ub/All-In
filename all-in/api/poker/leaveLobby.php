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

if(!array_key_exists('playerId', $data) ||
    !array_key_exists('lobbyId', $data)
){
    fail("missing input", 401);
}


$player_id = $data['playerId'];
$lobby_id = $data['lobbyId'];

try{

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

    $lobby_check = $dbConn->prepare(
        "SELECT host_id, lobby_members, heartbeat_timestamps FROM playerLobbies WHERE lobby_id = ?"
    );

    $lobby_check->bind_param("s", $lobby_id);
    $lobby_check->execute();
    $lobby_data = (($lobby_check->get_result())->fetch_assoc());
    $curr_members = json_decode($lobby_data['lobby_members'], true);
    $host_id = $lobby_data['host_id'];
    $time_stamps = json_decode($lobby_data['heartbeat_timestamps'], true);

    

    $new_members_list = [];

    if (!key_exists($player_id, $curr_members)){
        $lobby_check->close();
        $dbConn->close();
        fail("cannot leave lobby, you are not a member", 401);
    }

    if ($curr_members[$player_id]['uid'] == $host_id){
        $lobby_check->close();
        $dbConn->close();
        fail("host cannot leave lobby", 401);
    }

    unset($curr_members[$player_id]);
    unset($time_stamps[$player_id]);

    $remove_member_cmd = $dbConn->prepare(
        "UPDATE playerLobbies SET lobby_members = ?, heartbeat_timestamps = ? WHERE lobby_id = ?"
    );
    $encoded_new_members = json_encode($curr_members);
    $encoded_time_stamps = json_encode($time_stamps);

    $remove_member_cmd->bind_param("sss", $encoded_new_members, $time_stamps, $lobby_id);
    $remove_member_cmd->execute();

    echo json_encode([
        "success"=>true
    ]);

}catch(mysqli_sql_exception $e){
    fail("database error" . $e, 500);
}
