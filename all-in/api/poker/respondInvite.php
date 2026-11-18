<?php

// A player answers an invite to a Poker lobby (card 206). Either answer takes
// them off the lobby's invites list. Accepting also seats them, with no
// password asked and no chips taken (like joinLobby.php).
//
// expected input: POST request with a JSON body (Content-Type application/json),
//   {"authToken": ??, "lobbyId": ??, "accept": true or false}
// replies (after the shared rules in inviteHelpers.php):
//   200 {"success":true,"playerId":"…","errorMsg":""}   accepted
//   200 {"success":true,"errorMsg":""}                  turned down
//   400 {"success":false,"errorMsg":"missing required fields"}   no lobbyId (text) or accept (true/false)
//   404 {"success":false,"errorMsg":"lobby not found"}
//   404 {"success":false,"errorMsg":"No invite to this lobby"}
//   only when accepting:
//   409 {"success":false,"errorMsg":"Already in the lobby"}   the invite is removed
//   409 {"success":false,"errorMsg":"game in progress, not joinable"}
//   409 {"success":false,"errorMsg":"lobby is full"}
//   403 {"success":false,"errorMsg":"insufficient funds to join lobby"}
//   After any other refusal the invite stays.

require_once __DIR__ . '/inviteHelpers.php';
require_once __DIR__ . '/../auth/uuid.php';
$config = require __DIR__ . '/../config.php';

[$data, $uid] = readInviteRequest();

if (!array_key_exists('lobbyId', $data) || !is_string($data['lobbyId']) ||
    !array_key_exists('accept', $data) || !is_bool($data['accept'])){
    fail("missing required fields", 400);
}

$lobbyId = $data['lobbyId'];
$accept = $data['accept'];


// saves the lobby's invites list without this player
function saveInvites($dbConn, $lobbyId, $invites){
    $invitesJson = count($invites) === 0 ? null : json_encode(array_values($invites));
    $save = $dbConn->prepare(
        "UPDATE playerLobbies SET invites = ? WHERE lobby_id = ?"
    );
    $save->bind_param("ss", $invitesJson, $lobbyId);
    $save->execute();
    $save->close();
}


try {

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);
    $dbConn->set_charset('utf8mb4');

    // lock the lobby so a join, an invite or another answer at the same time
    // can't overwrite the members or invites
    $dbConn->begin_transaction();

    $lockLobby = $dbConn->prepare(
        "SELECT entry_cost, in_waiting_room, max_size, lobby_members, heartbeat_timestamps, invites
         FROM playerLobbies WHERE lobby_id = ? FOR UPDATE"
    );
    $lockLobby->bind_param("s", $lobbyId);
    $lockLobby->execute();
    $lobby = $lockLobby->get_result()->fetch_assoc();
    $lockLobby->close();

    if ($lobby === null){
        giveUp($dbConn);
        fail("lobby not found", 404);
    }

    $invites = uidList($lobby['invites']);
    if ($invites === null){
        giveUp($dbConn);
        fail("database error", 500);
    }

    $at = array_search($uid, $invites, true);
    if ($at === false){
        giveUp($dbConn);
        fail("No invite to this lobby", 404);
    }
    $otherInvites = $invites;
    unset($otherInvites[$at]);

    // turning an invite down always works, even once the game started
    if (!$accept){
        saveInvites($dbConn, $lobbyId, $otherInvites);
        $dbConn->commit();
        $dbConn->close();
        echo json_encode([
            "success" => true,
            "errorMsg" => ""
        ]);
        exit;
    }

    $members = json_decode($lobby['lobby_members'] ?? '', true);
    $memberUids = memberUids($lobby['lobby_members']);
    if (!is_array($members) || $memberUids === null){
        giveUp($dbConn);
        fail("database error", 500);
    }

    // already seated (e.g. joined with the password): the invite is used up
    if (in_array($uid, $memberUids, true)){
        saveInvites($dbConn, $lobbyId, $otherInvites);
        $dbConn->commit();
        $dbConn->close();
        fail("Already in the lobby", 409);
    }

    if (!(bool) $lobby['in_waiting_room']){
        giveUp($dbConn);
        fail("game in progress, not joinable", 409);
    }

    if (count($memberUids) >= (int) $lobby['max_size']){
        giveUp($dbConn);
        fail("lobby is full", 409);
    }

    $getPlayer = $dbConn->prepare(
        "SELECT balance, username FROM userData WHERE uid = ?"
    );
    $getPlayer->bind_param("s", $uid);
    $getPlayer->execute();
    $player = $getPlayer->get_result()->fetch_assoc();
    $getPlayer->close();

    if ($player === null){
        giveUp($dbConn);
        fail("database error", 500);
    }

    if ((int) $player['balance'] < (int) $lobby['entry_cost']){
        giveUp($dbConn);
        fail("insufficient funds to join lobby", 403);
    }

    // seat the player the same way joinLobby.php does
    $playerId = uuid4();
    $members[$playerId] = [
        "uid" => $uid,
        "username" => $player['username']
    ];
    $heartbeats = json_decode($lobby['heartbeat_timestamps'] ?? '', true);
    if (!is_array($heartbeats)){
        $heartbeats = [];
    }
    $heartbeats[$playerId] = (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d H:i:s');

    $membersJson = json_encode($members);
    $heartbeatsJson = json_encode($heartbeats);

    $seat = $dbConn->prepare(
        "UPDATE playerLobbies SET lobby_members = ?, heartbeat_timestamps = ? WHERE lobby_id = ?"
    );
    $seat->bind_param("sss", $membersJson, $heartbeatsJson, $lobbyId);
    $seat->execute();
    $seat->close();

    saveInvites($dbConn, $lobbyId, $otherInvites);

    $dbConn->commit();
    $dbConn->close();

    echo json_encode([
        "success" => true,
        "playerId" => $playerId,
        "errorMsg" => ""
    ]);

} catch (mysqli_sql_exception $e){
    giveUp($dbConn);
    fail("database error", 500);
}
