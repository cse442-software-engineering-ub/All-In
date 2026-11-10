<?php

// expected input: POST request with a JSON body,
//   {"authToken": ??, "lobbyId": ??, "playerId": ??, "muted": true | false}
// replies:
//   200 {"success":true,"muted":true}     the chat is now muted for playerId
//   200 {"success":true,"muted":false}    the chat is now unmuted for playerId
//   405 {"success":false,"errorMsg":"invalid method"}       not POST
//   400 {"success":false,"errorMsg":"no input received"}    body isn't a JSON object
//   401 {"success":false,"errorMsg":"missing input"}        a field is missing, or muted isn't true/false
//   401 {"success":false,"errorMsg":"not logged in"}        bad or expired authToken
//   404 {"success":false,"errorMsg":"lobby not found"}
//   401 {"success":false,"errorMsg":"not a lobby member"}   playerId isn't in the lobby, or isn't the token's player
//   500 {"success":false,"errorMsg":"database error"}
//
// Card 171: a per-player chat mute that lasts for the whole game. It is kept
// in playerLobbies.chat_muted (a JSON list of muted playerIds), so a reload or
// a new login keeps it, and it goes away with the lobby. Only the player
// themself can mute or unmute their own chat. While muted, getChat.php sends
// them no messages and newChat.php refuses their messages; messages others
// send are still saved.

// replies must stay JSON, so warnings are never printed into them
ini_set('display_errors', '0');

$config = require './../config.php';
require_once './../auth/getUID.php';
require_once './chatMute.php';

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

$data = json_decode(file_get_contents('php://input'), true);

if (!is_array($data)){
    fail("no input received", 400);
}

if (!array_key_exists('authToken', $data) || !is_string($data['authToken']) ||
    !array_key_exists('lobbyId', $data) || !is_string($data['lobbyId']) ||
    !array_key_exists('playerId', $data) || !is_string($data['playerId']) ||
    !array_key_exists('muted', $data) || !is_bool($data['muted'])
){
    fail("missing input", 401);
}

$lobbyId = $data['lobbyId'];
$playerId = $data['playerId'];
$muted = $data['muted'];

$uidQuery = (array) getUID($data['authToken']);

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
    $dbConn->set_charset('utf8mb4');

    // lock the lobby row so two mute changes at once can't overwrite each other
    $dbConn->begin_transaction();

    $getLobby = $dbConn->prepare(
        "SELECT lobby_members, chat_muted FROM playerLobbies WHERE lobby_id = ? FOR UPDATE"
    );
    $getLobby->bind_param("s", $lobbyId);
    $getLobby->execute();
    $lobby = $getLobby->get_result()->fetch_assoc();
    $getLobby->close();

    if ($lobby === null){
        $dbConn->rollback();
        $dbConn->close();
        fail("lobby not found", 404);
    }

    // the playerId must be in this lobby and belong to the token's player,
    // so one player can't mute or unmute someone else
    $members = json_decode($lobby['lobby_members'] ?? '', true);
    if (!is_array($members) || !isset($members[$playerId]) ||
        !is_array($members[$playerId]) || ($members[$playerId]['uid'] ?? null) !== $uid
    ){
        $dbConn->rollback();
        $dbConn->close();
        fail("not a lobby member", 401);
    }

    $list = mutedPlayers($lobby['chat_muted']);
    // drop every copy first, then add one back if muting
    $list = array_values(array_filter($list, function ($id) use ($playerId){
        return $id !== $playerId;
    }));
    if ($muted){
        $list[] = $playerId;
    }
    $listJson = json_encode($list);

    $save = $dbConn->prepare(
        "UPDATE playerLobbies SET chat_muted = ? WHERE lobby_id = ?"
    );
    $save->bind_param("ss", $listJson, $lobbyId);
    $save->execute();
    $save->close();

    $dbConn->commit();
    $dbConn->close();

    echo json_encode([
        "success" => true,
        "muted" => $muted
    ]);

} catch (Throwable $e){
    try {
        $dbConn->rollback();
        $dbConn->close();
    } catch (Throwable $ignored){
    }
    fail("database error", 500);
}
