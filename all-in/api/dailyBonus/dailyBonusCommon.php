<?php
// Shared by getDailyBonus.php and spinDailyBonus.php (card 129): the wheel's
// prizes, the "today" rule, request reading and the authToken -> uid lookup.
//
// A player gets one spin per day. A day is a New York calendar day (the same
// time zone login.php uses), so the wheel unlocks again at midnight in New
// York. The day of the last spin and what it won are kept in userData's
// lastDailySpin and lastDailyWin columns
// (migrations/add_daily_bonus_to_userData.sql).

header('Content-Type: application/json');

// warnings must never leak into the response, or the frontend can't parse it
ini_set('display_errors', '0');

const MAX_DB_INT = 2147483647; // max value of the INT balance column

// The wheel's slices and how often each one comes up (out of 100). Must match
// WHEEL_VALUES in all-in/src/api/dailyBonus.js, which draws the wheel; the
// server decides the prize, the wheel only animates to it.
const DAILY_BONUS_PRIZES = [
    10000 => 30,
    15000 => 22,
    20000 => 16,
    25000 => 12,
    30000 => 8,
    35000 => 6,
    40000 => 4,
    50000 => 2,
];

// Today's date in New York, e.g. '2026-10-26'
function dailyBonusToday(): string
{
    return (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d');
}

// One prize, picked by the weights above with a secure random number
function pickDailyBonusPrize(): int
{
    $roll = random_int(1, array_sum(DAILY_BONUS_PRIZES));
    foreach (DAILY_BONUS_PRIZES as $amount => $weight) {
        $roll -= $weight;
        if ($roll <= 0) {
            return $amount;
        }
    }
    return array_key_first(DAILY_BONUS_PRIZES); // not reached
}

// Sends the JSON reply and stops. $fields go first, then success and errorMsg.
function dailyBonusRespond(bool $success, array $fields, string $errorMsg, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($fields + ['success' => $success, 'errorMsg' => $errorMsg]);
    exit;
}

// Reads the POST body and returns the authToken, or replies with an error:
// no authToken field is a malformed request (400, like getBalance.php); an
// empty, wrong or expired token is "not logged in" (401), the exact text the
// frontend looks for.
function dailyBonusReadToken(callable $fail): string
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        $fail('invalid request method', 405);
    }
    $rawBody = file_get_contents('php://input');
    $data = $rawBody !== false ? json_decode($rawBody, true) : null;
    // {} decodes to [], which PHP also counts as a list, so allow it here;
    // it then fails below as a missing authToken
    if (!is_array($data) || ($data !== [] && array_is_list($data))) {
        $fail('malformed request: body must be a JSON object', 400);
    }
    if (!array_key_exists('authToken', $data)) {
        $fail("malformed request: missing field 'authToken'", 400);
    }
    $authToken = $data['authToken'];
    if (!is_string($authToken) || trim($authToken) === '') {
        $fail('not logged in', 401);
    }
    return $authToken;
}

// True once today's spin is used. A date later than today (a clock mix-up)
// also counts as used, so it can never pay out early. Dates are 'Y-m-d'
// strings, so comparing them as text compares them as dates.
function dailyBonusSpunToday(?string $lastDailySpin): bool
{
    return $lastDailySpin !== null && $lastDailySpin >= dailyBonusToday();
}

// authToken -> uid, or null when the token is unknown or expired.
// authExpire is stored as 'Y-m-d H:i:s' in New York time by login.php, and
// userAuth keeps sha256(authToken) (same check as getBalance.php).
function dailyBonusUid(mysqli $dbConn, string $authToken): ?string
{
    $authHash = hash('sha256', $authToken);
    $now = (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d H:i:s');
    $authQuery = $dbConn->prepare('SELECT uid FROM userAuth WHERE authToken = ? AND authExpire > ?');
    $authQuery->bind_param('ss', $authHash, $now);
    $authQuery->execute();
    $authRow = $authQuery->get_result()->fetch_assoc();
    $authQuery->close();
    return ($authRow === null || $authRow['uid'] === null) ? null : $authRow['uid'];
}
