<?php

// Leaderboard (story 205, backend task).
//
// POST {"authToken": "<token>", "sort": "balance" | "lifetimeGains"}
//   200 {"success": true, "sort": "balance", "totalPlayers": <int>,
//        "players": [{"rank": 1, "username": "...", "avatar": "avatars/x.png" | null,
//                     "value": 52000, "lifetimeGains": 61000, "isYou": false}, ...],
//        "you": {"rank": 14, "username": "...", "avatar": null, "value": 2500,
//                "lifetimeGains": 0, "isYou": true},
//        "errorMsg": ""}
//   400 "no input received" | "invalid sort"
//   401 "missing required fields" | "not logged in"
//   404 "player not found" | 405 "invalid method" | 500 "database error"
//
// players is the top LEADERBOARD_SIZE by the chosen column, highest first.
// value is that column (current balance, or lifetimeGains = all chips ever
// won); lifetimeGains is always sent so the frontend can show the level.
// NULL counts as 0. Ties share a rank (1, 2, 2, 4) and are listed A to Z by
// username. "you" is the logged-in player's own row, sent even when they
// are outside the top LEADERBOARD_SIZE. Only usernames and avatars are
// shared; never emails or uids.

const LEADERBOARD_SIZE = 10;
// the request's sort → the userData column it ranks by (never user text in SQL)
const SORT_COLUMNS = ['balance' => 'balance', 'lifetimeGains' => 'lifetimeGains'];

$config = require __DIR__ . '/../config.php';
require_once __DIR__ . '/../auth/getUID.php';

header('Content-Type: application/json');

function fail(string $errorMsg, int $status): void
{
    http_response_code($status);
    echo json_encode(['success' => false, 'errorMsg' => $errorMsg]);
    exit;
}

function playerRow(array $row, int $rank, bool $isYou): array
{
    // register.php stores "" for "no avatar"; report both that and NULL as null
    $avatar = $row['avatar'] ?? null;
    return [
        'rank' => $rank,
        'username' => (string)($row['username'] ?? ''),
        'avatar' => ($avatar === null || $avatar === '') ? null : $avatar,
        'value' => (int)$row['value'],
        'lifetimeGains' => (int)($row['lifetimeGains'] ?? 0),
        'isYou' => $isYou,
    ];
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    fail('invalid method', 405);
}

$data = json_decode(file_get_contents('php://input'), true);
if (!is_array($data)) {
    fail('no input received', 400);
}
if (!is_string($data['authToken'] ?? null) || $data['authToken'] === '') {
    fail('missing required fields', 401);
}
$sort = $data['sort'] ?? 'balance';
if (!is_string($sort) || !array_key_exists($sort, SORT_COLUMNS)) {
    fail('invalid sort', 400);
}
$column = SORT_COLUMNS[$sort];

$uidQuery = (array)getUID($data['authToken']);
if ($uidQuery['success'] === false) {
    // getUID also fails on a database error, which isn't a login problem
    if (strpos($uidQuery['errorMsg'], 'database error') === 0) {
        fail('database error', 500);
    }
    fail('not logged in', 401);
}
$uid = $uidQuery['uid'];

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
try {
    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

    // the logged-in player first, so their rank can be worked out
    $me = $dbConn->prepare(
        "SELECT username, avatar, lifetimeGains, COALESCE($column, 0) AS value FROM userData WHERE uid = ?"
    );
    $me->bind_param('s', $uid);
    $me->execute();
    $myRow = $me->get_result()->fetch_assoc();
    $me->close();
    if (!$myRow) {
        $dbConn->close();
        fail('player not found', 404);
    }

    // rank = 1 + players with strictly more, so ties share a rank
    $above = $dbConn->prepare("SELECT COUNT(*) AS n FROM userData WHERE COALESCE($column, 0) > ?");
    $myValue = (int)$myRow['value'];
    $above->bind_param('i', $myValue);
    $above->execute();
    $myRank = 1 + (int)$above->get_result()->fetch_assoc()['n'];
    $above->close();

    $total = (int)$dbConn->query('SELECT COUNT(*) AS n FROM userData')->fetch_assoc()['n'];

    $top = $dbConn->prepare(
        "SELECT uid, username, avatar, lifetimeGains, COALESCE($column, 0) AS value
         FROM userData ORDER BY value DESC, username ASC, uid ASC LIMIT ?"
    );
    $limit = LEADERBOARD_SIZE;
    $top->bind_param('i', $limit);
    $top->execute();
    $rows = $top->get_result()->fetch_all(MYSQLI_ASSOC);
    $top->close();
    $dbConn->close();
} catch (mysqli_sql_exception $e) {
    fail('database error', 500);
}

$players = [];
$prevValue = null;
$rank = 0;
foreach ($rows as $i => $row) {
    // a new value starts a new rank at its position; a tie keeps the rank
    if ($prevValue === null || (int)$row['value'] !== $prevValue) {
        $rank = $i + 1;
        $prevValue = (int)$row['value'];
    }
    $players[] = playerRow($row, $rank, $row['uid'] === $uid);
}

echo json_encode([
    'success' => true,
    'sort' => $sort,
    'totalPlayers' => $total,
    'players' => $players,
    'you' => playerRow($myRow, $myRank, true),
    'errorMsg' => '',
]);
