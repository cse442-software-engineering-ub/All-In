<?php


$config = require './../config.php';
require_once './../auth/getUID.php';
require_once './../auth/uuid.php';
require_once './handLogic.php';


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

if(!array_key_exists('cards', $data)
){
    fail("missing input", 401);
}


$cards = $data['cards'];


if(count($cards) > 7 ){
    fail("too many cards", 401);
}

if( count($cards) < 5){
    fail("too few cards", 401);
}

$beat_by = obj_hand_strength($cards);
$beat_by["success"] = true;

echo json_encode($beat_by);