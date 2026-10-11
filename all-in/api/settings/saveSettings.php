<?php

// expected input: POST request with a JSON body,
//   {"authToken": ??, "settings": {all seven settings}}
// replies:
//   200 {"success":true,"errorMsg":""}
//   401 {"success":false,"errorMsg":"missing required fields"}   no authToken
//   401 {"success":false,"errorMsg":"not logged in"}   bad or expired authToken
//   400 {"success":false,"errorMsg":"invalid settings changes"}   a value isn't allowed
//   404 {"success":false,"errorMsg":"player not found"}   no userData row

$config = require './../config.php';
require_once './../auth/getUID.php';

header('Content-Type: application/json');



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

// true: JSON objects become arrays, and numbers and booleans keep their type
$data = json_decode($input, true);

if (!is_array($data)){
    fail("no input received", 400);
}

if (!array_key_exists('authToken', $data)){
    fail("missing required fields", 401);
}

if (!array_key_exists('settings', $data)){
    fail("missing required fields", 400);
}


$authToken = $data['authToken'];
$newSettings = $data['settings'];

$uidQuery = (array) getUID($authToken);

if ($uidQuery['success'] === false){
    // getUID also fails on a database error, which isn't a login problem
    if (strpos($uidQuery['errorMsg'], "database error") === 0){
        fail("database error", 500);
    }
    fail("not logged in", 401);
}

$uid = $uidQuery['uid'];


if (!is_array($newSettings)){
    fail("new settings provided are invalid", 400);
}

$settingsJSON = $newSettings;

if (!array_key_exists('soundEffects', $settingsJSON)
||!array_key_exists('music', $settingsJSON)
||!array_key_exists('masterVolume', $settingsJSON)
||!array_key_exists('muteAll', $settingsJSON)
||!array_key_exists('notifications', $settingsJSON)
||!array_key_exists('dailyBonusReminders', $settingsJSON)
||!array_key_exists('theme', $settingsJSON)){
    fail("missing required settings fields", 400);
}

// masterVolume must be a whole number: is_int rejects 40.5, "40" and true
if (
    !is_bool($settingsJSON['soundEffects'])
    || (!is_bool($settingsJSON['music']))
    || (!is_int($settingsJSON['masterVolume']))
    || (($settingsJSON['masterVolume'] < 0) || ($settingsJSON['masterVolume'] > 100))
    || (!is_bool($settingsJSON['muteAll']))
    || (!is_bool($settingsJSON['notifications']))
    || (!is_bool($settingsJSON['dailyBonusReminders']))
    || (!(($settingsJSON['theme'] === "Dark") || ($settingsJSON['theme'] === "Light")))
){
    fail("invalid settings changes", 400);
}

// only the seven settings are stored; any extra keys are dropped
$toSave = json_encode([
    "soundEffects" => $settingsJSON['soundEffects'],
    "music" => $settingsJSON['music'],
    "masterVolume" => $settingsJSON['masterVolume'],
    "muteAll" => $settingsJSON['muteAll'],
    "notifications" => $settingsJSON['notifications'],
    "dailyBonusReminders" => $settingsJSON['dailyBonusReminders'],
    "theme" => $settingsJSON['theme']
]);


try{

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

    // UPDATE changes nothing when there's no userData row, so check first
    // instead of answering success for a save that wasn't stored
    $playerExists = $dbConn->prepare(
        "SELECT uid FROM userData WHERE uid = ?"
    );
    $playerExists->bind_param("s", $uid);
    $playerExists->execute();
    $found = $playerExists->get_result()->num_rows > 0;
    $playerExists->close();

    if (!$found){
        $dbConn->close();
        fail("player not found", 404);
    }

    $saveSettings = $dbConn->prepare(
        "UPDATE userData SET settings = ? WHERE uid = ?"
    );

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
    fail("database error", 500);
}
