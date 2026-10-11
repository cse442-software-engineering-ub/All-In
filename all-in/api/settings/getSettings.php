<?php

// expected input: POST request with a JSON body, {"authToken": ??}
// replies:
//   200 {"success":true,"settings":{...},"errorMsg":""}   defaults if never saved
//   401 {"success":false,"errorMsg":"missing required fields"}   no authToken
//   401 {"success":false,"errorMsg":"not logged in"}   bad or expired authToken

$config = require './../config.php';
require_once './../auth/getUID.php';

header('Content-Type: application/json');

$DEFAULT_SETTINGS = [
    "soundEffects"=>true,
    "music"=>true,
    "masterVolume"=>100,
    "muteAll"=>false,
    "notifications"=>true,
    "dailyBonusReminders"=>true,
    "theme"=>"Dark"
];


// for error detection during development
// ini_set('display_errors', 1);
// ini_set('display_startup_errors', 1);
// error_reporting(E_ALL);


function fail($errorMsg, $status){
    http_response_code($status);
    echo json_encode([
        "success" => false,
        "errorMsg" => $errorMsg
    ]);
    exit;
}


if ($_SERVER['REQUEST_METHOD'] !='POST'){
    fail("invalid method", 405);
}

$input = file_get_contents('php://input');

// true: JSON objects become arrays, so {} is an empty array, not "no input"
$data = json_decode($input, true);

if (!is_array($data)){
    fail("no input received", 400);
}

if (!array_key_exists('authToken', $data) ){
    fail("missing required fields", 401);
}


$authToken = $data['authToken'];

$uidQuery = (array) getUID($authToken);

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

    $settings_exist = $dbConn->prepare(
        "SELECT * FROM userData WHERE uid = ?"
    );

    $settings_exist->bind_param("s", $uid);

    $settings_exist->execute();
    $query_result = $settings_exist->get_result();



    foreach ($query_result as $row){

        $gotSettings = json_decode($row['settings']);

        if ($gotSettings == null){
            echo json_encode([
                "success" => true,
                "settings" =>$DEFAULT_SETTINGS,
                "errorMsg" => ""
            ]);
            $query_result->close();
            $dbConn->close();
            exit;
        } else {
            echo json_encode([
                "success" => true,
                "settings" => $gotSettings,
                "errorMsg"=>""
            ]);
            $query_result->close();
            $dbConn->close();
            exit;
        }
    }

    // logged in but no userData row
    $query_result->close();
    $dbConn->close();
    fail("player not found", 404);


} catch(mysqli_sql_exception $e){
    fail("database error", 500);
}
