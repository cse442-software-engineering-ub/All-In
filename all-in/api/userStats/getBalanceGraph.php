<?php

// Balance graph for the Statistics page (card 215, story 202).
//
// POST {"authToken": "<token>"}
//   200 {"success": true, "balance": <int>,
//        "points": [{"game": "coinFlip", "betAmount": 100, "balanceChange": -100,
//                    "balanceAfter": 2400, "totalBet": 100,
//                    "playedAt": "2026-11-18 14:02:11"}, ...],
//        "errorMsg": ""}
//   400 "no input received" | 401 "missing required fields" | 401 "not logged in"
//   404 "player not found" | 405 "invalid method" | 500 "database error"
//
// points are the player's last GRAPH_LIMIT plays across every game, oldest
// first, so the frontend can draw them left to right:
// - totalBet: chips bet so far, adding up every betAmount from the first
//   point up to this one ("what you put in")
// - balanceAfter: the balance right after that play ("where you are now").
//   Plays saved since card 215 store it (gameLogic/gameHistory.php). For an
//   older play it is worked out backwards from the next play, or from the
//   current balance for the newest play.
// points is [] before the first play. The stored history keeps the newest 50
// plays per game, so older plays can't be shown.

const GRAPH_LIMIT = 50;

$config = require __DIR__ . '/../config.php';
require_once __DIR__ . '/../auth/getUID.php';
require_once __DIR__ . '/../gameLogic/gameHistory.php';

header('Content-Type: application/json');

function fail(string $errorMsg, int $status): void
{
    http_response_code($status);
    echo json_encode(['success' => false, 'errorMsg' => $errorMsg]);
    exit;
}

// Every game's plays in one list, oldest first. Each game's history is newest
// first, so it is flipped before the merge; usort is stable, so two plays in
// the same second keep their order.
function mergePlays(array $allGames): array
{
    $plays = [];
    foreach ($allGames as $game => $stats) {
        foreach (array_reverse($stats['history']) as $play) {
            if (!is_array($play) || !is_int($play['betAmount'] ?? null)
                || !is_int($play['balanceChange'] ?? null) || !is_string($play['playedAt'] ?? null)) {
                continue;
            }
            $plays[] = [
                'game' => (string)$game,
                'betAmount' => $play['betAmount'],
                'balanceChange' => $play['balanceChange'],
                'balanceAfter' => is_int($play['balanceAfter'] ?? null) ? $play['balanceAfter'] : null,
                'playedAt' => $play['playedAt'],
            ];
        }
    }
    // 'Y-m-d H:i:s' sorts correctly as text
    usort($plays, fn ($a, $b) => strcmp($a['playedAt'], $b['playedAt']));
    return $plays;
}

function buildPoints(array $plays, int $balance): array
{
    $plays = array_slice($plays, -GRAPH_LIMIT);

    // Fill in missing balanceAfter values from newest to oldest
    $after = $balance;
    for ($i = count($plays) - 1; $i >= 0; $i--) {
        if ($plays[$i]['balanceAfter'] !== null) {
            $after = $plays[$i]['balanceAfter'];
        }
        $plays[$i]['balanceAfter'] = $after;
        $after -= $plays[$i]['balanceChange'];
    }

    $totalBet = 0;
    $points = [];
    foreach ($plays as $play) {
        $totalBet += $play['betAmount'];
        $points[] = [
            'game' => $play['game'],
            'betAmount' => $play['betAmount'],
            'balanceChange' => $play['balanceChange'],
            'balanceAfter' => $play['balanceAfter'],
            'totalBet' => $totalBet,
            'playedAt' => $play['playedAt'],
        ];
    }
    return $points;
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
    $read = $dbConn->prepare('SELECT balance, gameHistory FROM userData WHERE uid = ?');
    $read->bind_param('s', $uid);
    $read->execute();
    $row = $read->get_result()->fetch_assoc();
    $read->close();
    $dbConn->close();
} catch (mysqli_sql_exception $e) {
    fail('database error', 500);
}

if (!$row) {
    fail('player not found', 404);
}

$balance = (int)($row['balance'] ?? 0);
$allGames = readGameHistory($row['gameHistory'] ?? null);
if ($allGames === null) {
    // unreadable history: show no plays rather than a broken graph
    $allGames = [];
}

echo json_encode([
    'success' => true,
    'balance' => $balance,
    'points' => buildPoints(mergePlays($allGames), $balance),
    'errorMsg' => '',
]);
