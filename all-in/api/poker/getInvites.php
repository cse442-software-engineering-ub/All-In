<?php

// The Poker lobbies that invited the logged-in player (card 206). Only lobbies
// still in the waiting room are listed; a full one is listed too, so the
// player can see it and turn the invite down.
//
// expected input: POST request with a JSON body (Content-Type application/json),
//   {"authToken": ??}
// replies (after the shared rules in inviteHelpers.php):
//   200 {"success":true,
//        "invites":[{"lobby_id":"…","host":"…","entry_cost":100,"member_count":1}, ...],
//        "errorMsg":""}
//   No invites gives "invites": [].

require_once __DIR__ . '/inviteHelpers.php';
$config = require __DIR__ . '/../config.php';

[$data, $uid] = readInviteRequest();


try {

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);
    $dbConn->set_charset('utf8mb4');

    // JSON_QUOTE turns the uid into a JSON string, so JSON_CONTAINS looks for
    // it as one item of the invites list
    $findInvites = $dbConn->prepare(
        "SELECT l.lobby_id, l.entry_cost, l.lobby_members, u.username AS host
         FROM playerLobbies l LEFT JOIN userData u ON u.uid = l.host_id
         WHERE l.in_waiting_room = TRUE AND l.invites IS NOT NULL
           AND JSON_CONTAINS(l.invites, JSON_QUOTE(?))"
    );
    $findInvites->bind_param("s", $uid);
    $findInvites->execute();

    $invites = [];
    foreach ($findInvites->get_result() as $lobby){
        $members = memberUids($lobby['lobby_members']);
        $invites[] = [
            "lobby_id" => (string) $lobby['lobby_id'],
            "host" => (string) ($lobby['host'] ?? ''),
            "entry_cost" => (int) $lobby['entry_cost'],
            "member_count" => $members === null ? 0 : count($members)
        ];
    }
    $findInvites->close();
    $dbConn->close();

    echo json_encode([
        "success" => true,
        "invites" => $invites,
        "errorMsg" => ""
    ]);

} catch (mysqli_sql_exception $e){
    try {
        $dbConn->close();
    } catch (Throwable $ignored){
    }
    fail("database error", 500);
}
