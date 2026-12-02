<?php

// Roulette: one bet per spin (card 176). The rules are in rouletteRules.php.
//
// Request (POST, JSON body):
//   {"authToken": <token from auth/login.php>, "betType": "red" | "black" |
//    "odd" | "even" | "low" | "high" | "number", "betNumber": <0 to 36, only
//    for "number">, "betAmount": <whole number, at least 1000>}
//
// Reply: {"success": true, "number": 17, "color": "black", "win": false,
//         "balanceChange": -1000, "newBalance": 99000, "newCollectable": null,
//         "errorMsg": ""}
// newCollectable is 6 (the Gem) the first time a single number hits
// (gameLogic/collectables.php, card 226), otherwise null.
// or {"success": false, "errorMsg": "..."}. The checks run in this order:
//   405 "invalid method", 400 "no input received" (body not a JSON object),
//   401 "missing required fields" (no authToken) / "not logged in",
//   400 "missing required fields" (betType or betAmount missing or wrong type),
//   400 "invalid bet type", "invalid bet number", INVALID_AMOUNT,
//   "insufficient funds", "balance limit reached", 500 "database error".
//
// The page only sends the bet. The server spins, settles the bet, and saves
// the balance, lifetimeGains (winnings only) and the Statistics history in
// one transaction.

header('Content-Type: application/json');
ini_set('display_errors', '0'); // a PHP warning must never break the JSON

require_once __DIR__ . '/rouletteRules.php';
require_once __DIR__ . '/gameHistory.php';
require_once __DIR__ . '/collectables.php';
require_once __DIR__ . '/../auth/getUID.php'; // also loads $config

const MAX_DB_INT = 2147483647; // the largest value the INT columns hold
const MIN_BET = 1000;
const INVALID_AMOUNT = 'invalid bet: must be a whole number of at least 1000';

function respond(array $reply, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($reply);
    exit;
}

function fail(string $errorMsg, int $status = 400): void
{
    respond(['success' => false, 'errorMsg' => $errorMsg], $status);
}

// ---- read and check the request ----

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    fail('invalid method', 405);
}

$body = json_decode(file_get_contents('php://input')); // objects stay objects, so [] isn't one
if (!is_object($body)) {
    fail('no input received');
}
$data = (array)$body;

$authToken = $data['authToken'] ?? null;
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
$uid = $login['uid'];

$betType = $data['betType'] ?? null;
$betAmount = $data['betAmount'] ?? null;
if (!is_string($betType) || !(is_int($betAmount) || is_float($betAmount))) {
    fail('missing required fields');
}
if (!in_array($betType, ROULETTE_BET_TYPES, true)) {
    fail('invalid bet type');
}
$betNumber = null;
if ($betType === 'number') {
    $betNumber = $data['betNumber'] ?? null;
    if (!is_int($betNumber) || $betNumber < 0 || $betNumber > 36) {
        fail('invalid bet number');
    }
}
if (!is_int($betAmount) || $betAmount < MIN_BET) { // 1000.0 is a float, so it is refused too
    fail(INVALID_AMOUNT);
}

// ---- spin and save ----

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

try {
    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);
    // lock the player's row so two quick bets can't spend the same chips
    $dbConn->begin_transaction();

    $read = $dbConn->prepare('SELECT balance, lifetimeGains FROM userData WHERE uid = ? FOR UPDATE');
    $read->bind_param('s', $uid);
    $read->execute();
    $row = $read->get_result()->fetch_assoc();
    $read->close();
    if ($row === null) {
        throw new mysqli_sql_exception('user data not found');
    }
    $balance = (int)$row['balance'];
    $gains = (int)($row['lifetimeGains'] ?? 0);

    $biggestWin = $betAmount * roulettePayout($betType);
    if ($betAmount > $balance) {
        $dbConn->rollback();
        fail('insufficient funds');
    }
    if ($balance + $biggestWin > MAX_DB_INT || $gains + $biggestWin > MAX_DB_INT) {
        $dbConn->rollback();
        fail('balance limit reached');
    }

    $number = rouletteSpin();
    $win = rouletteWins($betType, $betNumber, $number);
    $balanceChange = $win ? $biggestWin : -$betAmount;
    $newBalance = $balance + $balanceChange;
    $gain = max($balanceChange, 0);

    $write = $dbConn->prepare(
        'UPDATE userData SET balance = ?, lifetimeGains = COALESCE(lifetimeGains, 0) + ? WHERE uid = ?'
    );
    $write->bind_param('iis', $newBalance, $gain, $uid);
    $write->execute();
    $write->close();

    $now = (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d H:i:s');
    recordGamePlay($dbConn, $uid, 'roulette', $betAmount, $balanceChange, $now);

    // hitting a single number earns the Gem (collectables.php, card 226)
    $newCollectable = $win && $betType === 'number' ? giveCollectable($dbConn, $uid, MEDAL_GEM) : null;

    $dbConn->commit();
} catch (mysqli_sql_exception $e) {
    try {
        $dbConn->rollback();
    } catch (Throwable $ignored) {
    }
    fail('database error', 500);
}

respond([
    'success' => true,
    'number' => $number,
    'color' => rouletteColor($number),
    'win' => $win,
    'balanceChange' => $balanceChange,
    'newBalance' => $newBalance,
    'newCollectable' => $newCollectable,
    'errorMsg' => '',
]);
