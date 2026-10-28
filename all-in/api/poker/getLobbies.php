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
        "SELECT lobby_id, entry_cost, lobby_name, in_waiting_room FROM playerLobbies"
    );
    $get_lobbies->execute();
    $all_lobbies = (($get_lobbies->get_result())->fetch_assoc());

    foreach($all_lobbies as $lobby){

        if ((bool)$lobby['in_waiting_room']){
            $new_entry = [
                "lobby_id"=>$lobby['lobby_id'],
                "entry_cost"=>$lobby['entry_cost'],
                "lobby_name"=>$lobby['lobby_name']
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
