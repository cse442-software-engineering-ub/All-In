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

$input = file_get_contents('php://input');

$data = json_decode($input, true);

if(!array_key_exists('authToken', $data)
){
    fail("missing input", 401);
}

$auth_token = $data['authToken'];

$uidQuery = (array) getUID($auth_token);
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

    $out_list = [];
    
    $get_lobbies = $dbConn->prepare(
        "SELECT * FROM playerLobbies"
    );
    $get_lobbies->execute();
    $data = $get_lobbies->get_result();

    while($lobby = $data->fetch_assoc()){
        if($lobby['host_id'] == $uid){
            $host_player_id = "";
            $members_list = json_decode($lobby['lobby_members'], true);
            foreach(array_keys($members_list) as $member){
                if ($members_list[$member]['uid'] == $uid){
                    $host_player_id = $member;
                }
            }

            echo json_encode([
                "success"=>true,
                "playerId"=> $host_player_id,
                "lobbyId"=>$lobby['lobby_id']
            ]);
            $get_lobbies->close();
            $dbConn->close();
            exit;
        }
    }

    echo json_encode([
        "success"=>false,
        "errorMsg"=>"no lobby found"
    ]);

    
}catch(mysqli_sql_exception $e){
    fail("database error" . $e, 500);
}
