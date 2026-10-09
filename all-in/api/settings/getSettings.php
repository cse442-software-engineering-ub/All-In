<?php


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
    "theme"=>"dark"
];


// for error detection during development
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);



if ($_SERVER['REQUEST_METHOD'] !='GET'){
    echo json_encode([
        "success" => false,
        "settings" =>"",
        "errorMsg"=> "invalid method"
    ]);
    exit;
}

$input = file_get_contents('php://input');

$data = (array) json_decode($input);

if ($data == null){
    echo json_encode([
        "success" => false,
        "settings" =>"",
        "errorMsg" => "no input received"
    ]);
    exit;
}

if (!array_key_exists('authToken', $data) ){
    echo json_encode([
        "success" => false,
        "settings" =>"",
        "errorMsg" => "missing required fields"
    ]);
    exit;
}


$authToken = $data['authToken'];

$uidQuery = (array) getUID($authToken);

if ($uidQuery['success'] === false){
    echo json_encode([
        "success" => false,
        "settings" =>"",
        "errorMsg" => $uidQuery['errorMsg']
    ]);
    exit;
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
                "settings" =>"",
                "errorMsg" => json_encode($DEFAULT_SETTINGS)
            ]);
            $query_result->close();
            $dbConn->close();
            exit;
        } else {
            echo json_encode([
                "success" => true,
                "settings" => json_encode($gotSettings),
                "errorMsg"=>""
            ]);
            $query_result->close();
            $dbConn->close();
            exit;
        }
    }


} catch(mysqli_sql_exception $e){
    echo json_encode([
        "success"=>false,
        "errorMsg"=>"db connection failure: " . $e
    ]);
    exit;
}
