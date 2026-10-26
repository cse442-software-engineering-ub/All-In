<?php

// Saves the avatar a player picked on the Profile page.
//
// expected input: POST request with a JSON body,
//   {"authToken": ??, "avatar": <an "id" from api/avatars.json>}
// replies:
//   200 {"success":true,"errorMsg":""}
//   401 {"success":false,"errorMsg":"missing required fields"}   no authToken
//   400 {"success":false,"errorMsg":"missing required fields"}   no avatar
//   401 {"success":false,"errorMsg":"not logged in"}   bad or expired authToken
//   400 {"success":false,"errorMsg":"unknown avatar"}   avatar isn't an id on the list
//   400 {"success":false,"errorMsg":"This avatar is locked"}   player's level is below its unlockLevel
//   404 {"success":false,"errorMsg":"player not found"}   no userData row
//
// userData.avatar stores the avatar's "image" path (e.g. avatars/lucky_cat.png),
// which is what profile.php hands the page to draw.

$config = require './../config.php';
require_once './../auth/getUID.php';

header('Content-Type: application/json');

// warnings must never leak into the response, or the frontend can't parse it
ini_set('display_errors', '0');


function fail($errorMsg, $status){
    http_response_code($status);
    echo json_encode([
        "success" => false,
        "errorMsg" => $errorMsg
    ]);
    exit;
}

// Same rule as src/utils/level.js: going from level L to L+1 takes
// floor(100 * 1.5^(L-1)) chips, so L2 = 100, L3 = 250, L4 = 475, ...
function levelFromGains($lifetimeGains){
    $remaining = max(0, (int)$lifetimeGains);
    $level = 1;
    $needed = (int)floor(100 * pow(1.5, $level - 1));

    while ($remaining >= $needed){
        $remaining -= $needed;
        $level += 1;
        $needed = (int)floor(100 * pow(1.5, $level - 1));
    }
    return $level;
}


if ($_SERVER['REQUEST_METHOD'] != 'POST'){
    fail("invalid method", 405);
}

$input = file_get_contents('php://input');
$data = json_decode($input, true);

if (!is_array($data)){
    fail("no input received", 400);
}

if (!array_key_exists('authToken', $data)){
    fail("missing required fields", 401);
}

if (!array_key_exists('avatar', $data)){
    fail("missing required fields", 400);
}

$uidQuery = (array) getUID($data['authToken']);

if ($uidQuery['success'] === false){
    // getUID also fails on a database error, which isn't a login problem
    if (strpos($uidQuery['errorMsg'], "database error") === 0){
        fail("database error", 500);
    }
    fail("not logged in", 401);
}

$uid = $uidQuery['uid'];


// find the picked avatar on the list; only ids count, not picture paths
$avatars = json_decode((string)@file_get_contents(__DIR__ . '/../avatars.json'), true);
if (!is_array($avatars)){
    fail("avatar list unavailable", 500);
}

$picked = null;
if (is_string($data['avatar'])){
    foreach ($avatars as $entry){
        if (is_array($entry) && ($entry['id'] ?? null) === $data['avatar']){
            $picked = $entry;
            break;
        }
    }
}

if ($picked === null){
    fail("unknown avatar", 400);
}


try{

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

    // the level comes from the saved lifetimeGains, never from the request
    $playerQuery = $dbConn->prepare(
        "SELECT lifetimeGains FROM userData WHERE uid = ?"
    );
    $playerQuery->bind_param("s", $uid);
    $playerQuery->execute();
    $player = $playerQuery->get_result()->fetch_assoc();
    $playerQuery->close();

    if ($player === null){
        $dbConn->close();
        fail("player not found", 404);
    }

    if (levelFromGains($player['lifetimeGains']) < (int)($picked['unlockLevel'] ?? 1)){
        $dbConn->close();
        fail("This avatar is locked", 400);
    }

    $image = (string)$picked['image'];
    $saveAvatar = $dbConn->prepare(
        "UPDATE userData SET avatar = ? WHERE uid = ?"
    );
    $saveAvatar->bind_param("ss", $image, $uid);
    $saveAvatar->execute();
    $saveAvatar->close();
    $dbConn->close();

    echo json_encode([
        "success" => true,
        "errorMsg" => ""
    ]);
    exit;

}catch(mysqli_sql_exception $e){
    fail("database error", 500);
}
