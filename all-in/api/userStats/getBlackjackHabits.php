<?php

// Blackjack habits for the personalized tips (Statistics page and the
// Blackjack tip bar): how the player's recent moves compare with the best
// move. blackjackGame.php notes every move (gameLogic/blackjackHabits.php).
//
// POST {"authToken": "<token>"}
//   200 {"success": true,
//        "habits": {"decisions": 120, "best": 96,
//                   "recentDecisions": 50, "recentBest": 41,
//                   "mistakes": [{"key": "hitHard17", "count": 5}, ...]},
//        "errorMsg": ""}
//   400 "no input received" | 401 "missing required fields" | 401 "not logged in"
//   405 "invalid method" | 500 "database error"
//
// decisions / best count every move since habits started being saved;
// mistakes count only the last 50 moves, most common first. A player with
// no Blackjack moves yet gets zeros and an empty mistakes list.

$config = require __DIR__ . '/../config.php';
require_once __DIR__ . '/../auth/getUID.php';
require_once __DIR__ . '/../gameLogic/blackjackHabits.php';

header('Content-Type: application/json');

function fail(string $errorMsg, int $status): void
{
    http_response_code($status);
    echo json_encode(['success' => false, 'errorMsg' => $errorMsg]);
    exit;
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
    $read = $dbConn->prepare('SELECT state FROM blackjackRounds WHERE uid = ?');
    $read->bind_param('s', $uid);
    $read->execute();
    $row = $read->get_result()->fetch_assoc();
    $read->close();
    $dbConn->close();
} catch (mysqli_sql_exception $e) {
    fail('database error', 500);
}

// no table yet (never played) or a broken one: no habits
$state = $row ? json_decode($row['state'], true) : null;

echo json_encode([
    'success' => true,
    'habits' => bjHabitsSummary(is_array($state) ? $state : []),
    'errorMsg' => '',
]);
