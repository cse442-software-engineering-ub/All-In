<?php


$config = require './../config.php';
require_once './../auth/getUID.php';

header('Content-Type: application/json');



// for error detection during development
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);


if ($_SERVER['REQUEST_METHOD'] !='POST'){
    echo json_encode([
        "success" => false,
        "errorMsg"=> "invalid method"
    ]);
    exit;
}

$input = file_get_contents('php://input');

$data = (array) json_decode($input);

if ($data == null){
    echo json_encode([
        "success" => false,
        "errorMsg" => "no input received"
    ]);
    exit;
}

if (!array_key_exists('authToken', $data) || !array_key_exists('settings', $data)){
    echo json_encode([
        "success" => false,
        "errorMsg" => "missing required fields"
    ]);
    exit;
}


$authToken = $data['authToken'];
$newSettings = $data['settings'];

$uidQuery = (array) getUID($authToken);

if ($uidQuery['success'] === false){
    echo json_encode([
        "success" => false,
        "errorMsg" => $uidQuery['errorMsg']
    ]);
    exit;
}

$uid = $uidQuery['uid'];


$settingsJSON = (array) $newSettings;

if ($settingsJSON === false || $settingsJSON === null){
    echo json_encode([
        "success" => false,
        "errorMsg" => "new settings provided are invalid"
    ]);
    exit;
}

if (!array_key_exists('soundEffects', $settingsJSON)
||!array_key_exists('music', $settingsJSON)
||!array_key_exists('masterVolume', $settingsJSON)
||!array_key_exists('muteAll', $settingsJSON)
||!array_key_exists('notifications', $settingsJSON)
||!array_key_exists('dailyBonusReminders', $settingsJSON)
||!array_key_exists('theme', $settingsJSON)){
    echo json_encode([
        "success" => false,
        "errorMsg" => "missing required settings fields"
    ]);
    exit;
}

if (
    !is_bool($settingsJSON['soundEffects'])
    || (!is_bool($settingsJSON['music']))
    || (($settingsJSON['masterVolume'] < 0) || ($settingsJSON['masterVolume'] > 100))
    || (!is_bool($settingsJSON['muteAll']))
    || (!is_bool($settingsJSON['notifications']))
    || (!is_bool($settingsJSON['dailyBonusReminders']))
    || (!(($settingsJSON['theme'] === "Dark") || ($settingsJSON['theme'] === "Light")))
){
    echo json_encode([
        "success" => false,
        "errorMsg" => "invalid settings changes"
    ]);
    exit;
}


try{

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

    $saveSettings = $dbConn->prepare(
        "UPDATE userData SET settings = ? WHERE uid = ?"
    );

    $toSave = json_encode($settingsJSON);
    $saveSettings->bind_param("ss", $toSave, $uid);
    $saveSettings->execute();

    echo json_encode([
        "success" => true,
        "errorMsg" => ""
    ]);
    $saveSettings->close();
    $dbConn->close();
    exit;


}catch(mysqli_sql_exception $e){
    echo json_encode([
        "success"=>false,
        "errorMsg"=>"db connection failure: " . $e
    ]);
    exit;
}