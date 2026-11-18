<?php

// The host invites a friend to their Poker lobby (card 206). An invited friend
// joins through respondInvite.php without the lobby's password.
//
// expected input: POST request with a JSON body (Content-Type application/json),
//   {"authToken": ??, "lobbyId": ??, "username": ??}
// replies (after the shared rules in inviteHelpers.php):
//   200 {"success":true,"errorMsg":""}
//   400 {"success":false,"errorMsg":"missing required fields"}   no lobbyId or username, or not text
//   400 {"success":false,"errorMsg":"Type a username first"}     username blank after trimming
//   404 {"success":false,"errorMsg":"lobby not found"}
//   403 {"success":false,"errorMsg":"Only the host can invite"}
//   409 {"success":false,"errorMsg":"game in progress, not joinable"}
//   404 {"success":false,"errorMsg":"No player has that username"}
//   400 {"success":false,"errorMsg":"You can't invite yourself"}
//   403 {"success":false,"errorMsg":"You can only invite friends"}
//   409 {"success":false,"errorMsg":"Already in the lobby"}
//   409 {"success":false,"errorMsg":"lobby is full"}
//   409 {"success":false,"errorMsg":"Already invited"}

require_once __DIR__ . '/inviteHelpers.php';
$config = require __DIR__ . '/../config.php';

[$data, $uid] = readInviteRequest();

if (!array_key_exists('lobbyId', $data) || !is_string($data['lobbyId']) ||
    !array_key_exists('username', $data) || !is_string($data['username'])){
    fail("missing required fields", 400);
}

$lobbyId = $data['lobbyId'];
$username = trim($data['username']);

if ($username === ''){
    fail("Type a username first", 400);
}


try {

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);
    $dbConn->set_charset('utf8mb4');

    // lock the lobby so two invites (or an invite and an answer) at once
    // can't overwrite each other's list
    $dbConn->begin_transaction();

    $lockLobby = $dbConn->prepare(
        "SELECT host_id, in_waiting_room, max_size, lobby_members, invites FROM playerLobbies WHERE lobby_id = ? FOR UPDATE"
    );
    $lockLobby->bind_param("s", $lobbyId);
    $lockLobby->execute();
    $lobby = $lockLobby->get_result()->fetch_assoc();
    $lockLobby->close();

    if ($lobby === null){
        giveUp($dbConn);
        fail("lobby not found", 404);
    }

    if ($lobby['host_id'] !== $uid){
        giveUp($dbConn);
        fail("Only the host can invite", 403);
    }

    if (!(bool) $lobby['in_waiting_room']){
        giveUp($dbConn);
        fail("game in progress, not joinable", 409);
    }

    // the column's collation ignores capitals, so "lobbyb" finds "LobbyB"
    $findPlayer = $dbConn->prepare(
        "SELECT uid FROM userData WHERE username = ? LIMIT 1"
    );
    $findPlayer->bind_param("s", $username);
    $findPlayer->execute();
    $player = $findPlayer->get_result()->fetch_assoc();
    $findPlayer->close();

    if ($player === null){
        giveUp($dbConn);
        fail("No player has that username", 404);
    }

    $toUid = $player['uid'];

    if ($toUid === $uid){
        giveUp($dbConn);
        fail("You can't invite yourself", 400);
    }

    $getFriends = $dbConn->prepare(
        "SELECT friends FROM userData WHERE uid = ?"
    );
    $getFriends->bind_param("s", $uid);
    $getFriends->execute();
    $hostRow = $getFriends->get_result()->fetch_assoc();
    $getFriends->close();

    $friends = uidList($hostRow['friends'] ?? null);
    $members = memberUids($lobby['lobby_members']);
    $invites = uidList($lobby['invites']);

    if ($friends === null || $members === null || $invites === null){
        giveUp($dbConn);
        fail("database error", 500);
    }

    if (!in_array($toUid, $friends, true)){
        giveUp($dbConn);
        fail("You can only invite friends", 403);
    }

    if (in_array($toUid, $members, true)){
        giveUp($dbConn);
        fail("Already in the lobby", 409);
    }

    if (count($members) >= (int) $lobby['max_size']){
        giveUp($dbConn);
        fail("lobby is full", 409);
    }

    if (in_array($toUid, $invites, true)){
        giveUp($dbConn);
        fail("Already invited", 409);
    }

    $invites[] = $toUid;
    $invitesJson = json_encode($invites);

    $saveInvites = $dbConn->prepare(
        "UPDATE playerLobbies SET invites = ? WHERE lobby_id = ?"
    );
    $saveInvites->bind_param("ss", $invitesJson, $lobbyId);
    $saveInvites->execute();
    $saveInvites->close();

    $dbConn->commit();
    $dbConn->close();

    echo json_encode([
        "success" => true,
        "errorMsg" => ""
    ]);

} catch (mysqli_sql_exception $e){
    giveUp($dbConn);
    fail("database error", 500);
}
