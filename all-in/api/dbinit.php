<?php

//THIS FILE WILL DELETE ALL CURRENT TABLES IN THE DATABASE
//THEN RECREATE THEM AS SPECIFIED BELOW, USE WITH CAUTION

echo "creating database tables, no changes to existing tables will be made\n";

$config = require './config.php';

$dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

//userAuth
$userAuthCmd = "CREATE TABLE IF NOT EXISTS userAuth (
    email VARCHAR(100) PRIMARY KEY,
    passwordHash CHAR(60),
    uid CHAR(36),
    authToken VARCHAR(64),
    authExpire  VARCHAR(19),
    resetToken VARCHAR(64),
    resetExpire VARCHAR(19)
)";


if ($dbConn->query($userAuthCmd) === true){
    echo "successfully created userAuth table\n";
} else {
    echo "error creating userAuth table\n";
}

$userDataCmd = "CREATE TABLE IF NOT EXISTS userData (
    uid CHAR(36) PRIMARY KEY,
    balance INT,
    lifetimeGains INT,
    username VARCHAR(100),
    collectables JSON,
    title VARCHAR(250),
    avatar VARCHAR(250),
    settings JSON,
    gameHistory JSON,
    friends JSON,
    friendRequests JSON
)";

if ($dbConn->query($userDataCmd) === true){
    echo "successfully created userData table\n";
} else {
    echo "error creating userData table\n";
}

$pokerLobbyCmd = "CREATE TABLE IF NOT EXISTS playerLobbies (
    host_id CHAR(36) PRIMARY KEY,
    lobby_id CHAR(36),
    entry_cost INT,
    lobby_name VARCHAR(1000),
    lobby_password VARCHAR(64),
    in_waiting_room BOOLEAN,
    max_size INT,
    lobby_members JSON,
    heartbeat_timestamps JSON,
    chat JSON,
    game_state JSON,
    invites JSON
)";

if ($dbConn->query($pokerLobbyCmd) === true){
    echo "successfully created playerLobbies table\n";
} else {
    echo "error creating playerLobbies table\n";
}

// Blackjack (card 140): each player's shoe and round in progress, as the
// JSON state from api/gameLogic/blackjackHands.php
$blackjackRoundsCmd = "CREATE TABLE IF NOT EXISTS blackjackRounds (
    uid CHAR(36) PRIMARY KEY,
    state JSON NOT NULL
)";

if ($dbConn->query($blackjackRoundsCmd) === true){
    echo "successfully created blackjackRounds table\n";
} else {
    echo "error creating blackjackRounds table\n";
}

$DM_command = "CREATE TABLE IF NOT EXISTS direct_msgs (
    id CHAR(72) PRIMARY KEY,
    messages JSON    
)";


if ($dbConn->query($DM_command) === true){
    echo "successfully created userData table\n";
} else {
    echo "error creating direct messages table\n";
}

$dbConn->close();
echo "reset complete\n";