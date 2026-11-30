<?php

// Collector items (medals) a game can give (card 226). The ids match the
// Profile page's COLLECTIBLES (src/pages/ProfilePage.jsx) and
// src/data/collectibles.js; userData.collectables holds the ids the player
// owns, as a JSON list like [1, 6].
//
//   1 Sports Medal    first win at Coin Flip or Lucky Sevens (card 127,
//                     given inside coinFlipGame.php and slotsGame.php)
//   2 Gold Medal      three 7s on Lucky Sevens             slotsGame.php
//   3 Ring            a Blackjack (Ace + 10 as your first two cards)
//                                                          blackjackGame.php
//   4 Military Medal  5 Coin Flip wins in a row            coinFlipGame.php
//   5 Crown           win a Poker game                     poker/getGameState.php
//   6 Gem             hit a single number on Roulette      rouletteGame.php

require_once __DIR__ . '/gameHistory.php';

const MEDAL_GOLD = 2;
const MEDAL_RING = 3;
const MEDAL_MILITARY = 4;
const MEDAL_CROWN = 5;
const MEDAL_GEM = 6;

// How many Coin Flip wins in a row earn the Military Medal
const MILITARY_STREAK = 5;

// Gives the player medal $id if they don't have it yet. Call it inside the
// game's own transaction, after the game has saved its own changes to the
// row, so the medal is saved (or rolled back) with the play. Returns $id
// when the medal is new, null when they already had it. Stored items that
// aren't a list are left alone (null), never overwritten.
function giveCollectable(mysqli $dbConn, string $uid, int $id): ?int
{
    $read = $dbConn->prepare('SELECT collectables FROM userData WHERE uid = ? FOR UPDATE');
    $read->bind_param('s', $uid);
    $read->execute();
    $row = $read->get_result()->fetch_assoc();
    $read->close();
    if ($row === null) {
        return null;
    }

    $owned = $row['collectables'] === null ? [] : json_decode($row['collectables'], true);
    if (!is_array($owned) || !array_is_list($owned) || in_array($id, $owned, true)) {
        return null;
    }
    $owned[] = $id;
    $json = json_encode($owned);

    $save = $dbConn->prepare('UPDATE userData SET collectables = ? WHERE uid = ?');
    $save->bind_param('ss', $json, $uid);
    $save->execute();
    $save->close();
    return $id;
}

// True when the player's newest $count plays of $game (from gameHistory,
// newest first) were all wins. Call it after recordGamePlay(), so the play
// just made is the newest one.
function lastPlaysAllWon(mysqli $dbConn, string $uid, string $game, int $count): bool
{
    $read = $dbConn->prepare('SELECT gameHistory FROM userData WHERE uid = ?');
    $read->bind_param('s', $uid);
    $read->execute();
    $row = $read->get_result()->fetch_assoc();
    $read->close();

    $all = readGameHistory($row['gameHistory'] ?? null);
    $history = is_array($all) ? ($all[$game]['history'] ?? []) : [];
    if (count($history) < $count) {
        return false;
    }
    foreach (array_slice($history, 0, $count) as $play) {
        if (($play['balanceChange'] ?? 0) <= 0) {
            return false;
        }
    }
    return true;
}
