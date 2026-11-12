<?php

// Home's Recently Played box (card 177): the player's newest play in any game.
//
// Request (POST, JSON body): {"authToken": <token from auth/login.php>}
// Reply: {"success": true, "recentlyPlayed": {"game": "coinFlip",
//         "playedAt": "2026-11-11 14:05:00", "daysAgo": 0}, "errorMsg": ""}
// recentlyPlayed is null before the first play. game is the gameHistory key
// (coinFlip, slots, blackjack, roulette); daysAgo counts New York calendar
// days from the play to today (0 = today; a future date also gives 0).
// Errors, checked in this order: 405 "invalid method", 400 "no input
// received" (body not a JSON object), 401 "missing required fields" (no
// authToken) / "not logged in", 500 "database error" (also when gameHistory
// can't be read). The endpoint only reads.

header('Content-Type: application/json');
ini_set('display_errors', '0'); // a PHP warning must never break the JSON

require_once __DIR__ . '/../gameLogic/gameHistory.php';
require_once __DIR__ . '/../auth/getUID.php'; // also loads $config

function fail(string $errorMsg, int $status): void
{
    http_response_code($status);
    echo json_encode(['success' => false, 'errorMsg' => $errorMsg]);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    fail('invalid method', 405);
}

$body = json_decode(file_get_contents('php://input')); // objects stay objects, so [] isn't one
if (!is_object($body)) {
    fail('no input received', 400);
}

$authToken = $body->authToken ?? null;
if (!is_string($authToken)) {
    fail('missing required fields', 401);
}
$login = getUID($authToken);
if (!$login['success']) {
    if (str_starts_with($login['errorMsg'], 'database error')) {
        fail('database error', 500);
    }
    fail('not logged in', 401);
}

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
try {
    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);
    $read = $dbConn->prepare('SELECT gameHistory FROM userData WHERE uid = ?');
    $read->bind_param('s', $login['uid']);
    $read->execute();
    $row = $read->get_result()->fetch_assoc();
    $read->close();
    $dbConn->close();
} catch (mysqli_sql_exception $e) {
    fail('database error', 500);
}

$history = $row === null ? null : readGameHistory($row['gameHistory']);
if ($history === null) {
    fail('database error', 500);
}

// The newest play wherever it sits; 'Y-m-d H:i:s' text sorts by time.
// Plays without a proper playedAt are skipped.
$recent = null;
foreach ($history as $game => $stats) {
    foreach ($stats['history'] as $play) {
        $playedAt = $play['playedAt'] ?? null;
        if (!is_string($playedAt) || !preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $playedAt)) {
            continue;
        }
        if ($recent === null || strcmp($playedAt, $recent['playedAt']) > 0) {
            $recent = ['game' => $game, 'playedAt' => $playedAt];
        }
    }
}

if ($recent !== null) {
    $newYork = new DateTimeZone('America/New_York');
    $today = new DateTime('today', $newYork);
    $playDay = new DateTime(substr($recent['playedAt'], 0, 10), $newYork);
    $recent['daysAgo'] = $playDay > $today ? 0 : $playDay->diff($today)->days;
}

echo json_encode(['success' => true, 'recentlyPlayed' => $recent, 'errorMsg' => '']);
