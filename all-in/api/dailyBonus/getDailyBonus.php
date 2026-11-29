<?php
// Daily Bonus Wheel: can the player spin today? (card 129)
// Read-only; the Home page's "Daily Bonus!" box calls it when Home opens.
//
// Request (JSON body):
//   {"authToken": <raw token returned by auth/login.php>}
//
// Response (JSON):
//   200 {"canSpin": true,  "lastWin": null,  "success": true, "errorMsg": ""}
//   200 {"canSpin": false, "lastWin": 35000, "success": true, "errorMsg": ""}
//       canSpin is false once today's spin (New York day) is used; lastWin is
//       what that spin won, and null when the player hasn't spun today.
//   401 {"canSpin": false, "lastWin": null, "success": false, "errorMsg": "not logged in"}
//   400 ... "malformed request: missing field 'authToken'"
//   405 ... "invalid request method" (anything but POST)
//   404 ... "user data not found" / 500 ... "database error"
//
// Accepts POST only.

require_once __DIR__ . '/dailyBonusCommon.php';

function fail(string $errorMsg, int $status = 400): void
{
    dailyBonusRespond(false, ['canSpin' => false, 'lastWin' => null], $errorMsg, $status);
}

$authToken = dailyBonusReadToken('fail');

$config = require __DIR__ . '/../config.php';
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

try {
    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);
} catch (mysqli_sql_exception $e) {
    fail('error connecting to database', 500);
}

try {
    $uid = dailyBonusUid($dbConn, $authToken);
    if ($uid === null) {
        $dbConn->close();
        fail('not logged in', 401);
    }

    $query = $dbConn->prepare('SELECT lastDailySpin, lastDailyWin FROM userData WHERE uid = ?');
    $query->bind_param('s', $uid);
    $query->execute();
    $row = $query->get_result()->fetch_assoc();
    $query->close();
    $dbConn->close();

    if ($row === null) {
        fail('user data not found', 404);
    }
} catch (mysqli_sql_exception $e) {
    try {
        $dbConn->close();
    } catch (Throwable $ignored) {
    }
    fail('database error', 500);
}

$spunToday = dailyBonusSpunToday($row['lastDailySpin']);
$lastWin = ($spunToday && $row['lastDailyWin'] !== null) ? (int)$row['lastDailyWin'] : null;

dailyBonusRespond(true, ['canSpin' => !$spunToday, 'lastWin' => $lastWin, "lockedUntilAfter"=> $row['lastDailySpin']], '');
