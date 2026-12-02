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

try {
    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

    $out_list = [];
    
    $get_lobbies = $dbConn->prepare(
        "SELECT * FROM playerLobbies"
    );
    $get_lobbies->execute();
    $data = $get_lobbies->get_result();

    while($lobby = $data->fetch_assoc()){
        $count = count(json_decode($lobby['lobby_members'], true));
        $has_password = true;
        if($lobby['lobby_password'] === ""){
            $has_password = false;
        }

        if ((bool)$lobby['in_waiting_room']){
            $new_entry = [
                "lobby_id"=>$lobby['lobby_id'],
                "entry_cost"=>$lobby['entry_cost'],
                "lobby_name"=>$lobby['lobby_name'],
                "has_password"=>$has_password,
                "member_count"=>$count
            ];
            $out_list[] = $new_entry;
        }
    }

    echo json_encode([
        "success"=>true,
        "lobbies"=>$out_list
    ]);

    
}catch(mysqli_sql_exception $e){
    fail("database error" . $e, 500);
}
