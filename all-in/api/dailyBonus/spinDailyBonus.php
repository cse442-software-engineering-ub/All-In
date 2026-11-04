<?php
// Daily Bonus Wheel: spin once and add the prize to the balance (card 129).
// Called by the wheel pop-up's Spin button. The server picks the prize; the
// wheel only animates to it.
//
// Request (JSON body):
//   {"authToken": <raw token returned by auth/login.php>}
//
// Response (JSON):
//   200 {"amount": 20000, "balance": 21000, "success": true, "errorMsg": ""}
//       amount is one of 10000, 15000, ... 50000 (see DAILY_BONUS_PRIZES);
//       balance is the new balance with the prize added.
//   400 {"amount": 0, "balance": 0, "success": false, "errorMsg": "already spun today"}
//   401 ... "not logged in" (empty, wrong or expired authToken)
//   400 ... "malformed request: missing field 'authToken'"
//   405 ... "invalid request method" (anything but POST)
//   400 ... "balance limit reached" (the prize would overflow the balance)
//   404 ... "user data not found" / 500 ... "database error"
//   "already spun today" and "not logged in" are the exact texts the
//   frontend looks for.
//
// One spin per New York day (a lastDailySpin later than today, from a clock
// mix-up, also counts as used): the row is locked while it is checked and
// updated, so two spins sent at once can't both pay out. The prize is also
// added to lifetimeGains, the chips a player has gained (see
// Documents/databaseSchema.md), so it counts toward their level like game
// winnings do; it isn't added to game history, since it isn't a game.
//
// Accepts POST only, so opening the address in a browser can never spin.

require_once __DIR__ . '/dailyBonusCommon.php';

function fail(string $errorMsg, int $status = 400): void
{
    dailyBonusRespond(false, ['amount' => 0, 'balance' => 0], $errorMsg, $status);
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

    // lock the player's row so two spins at once can't both pay out
    $dbConn->begin_transaction();
    $query = $dbConn->prepare('SELECT balance, lastDailySpin FROM userData WHERE uid = ? FOR UPDATE');
    $query->bind_param('s', $uid);
    $query->execute();
    $row = $query->get_result()->fetch_assoc();
    $query->close();

    if ($row === null) {
        $dbConn->rollback();
        $dbConn->close();
        fail('user data not found', 404);
    }

    $today = dailyBonusToday();
    if (dailyBonusSpunToday($row['lastDailySpin'])) {
        $dbConn->rollback();
        $dbConn->close();
        fail('already spun today', 400);
    }

    $balance = max(0, (int)($row['balance'] ?? 0));
    $amount = pickDailyBonusPrize();
    if ($balance + $amount > MAX_DB_INT) {
        $dbConn->rollback();
        $dbConn->close();
        fail('balance limit reached', 400);
    }
    $newBalance = $balance + $amount;

    // lifetimeGains (the level) grows by the prize too, capped at the INT
    // limit so a very long-time player's spin can never fail on it
    $update = $dbConn->prepare(
        'UPDATE userData SET balance = ?, lifetimeGains = LEAST(COALESCE(lifetimeGains, 0) + ?, ?),'
        . ' lastDailySpin = ?, lastDailyWin = ? WHERE uid = ?'
    );
    $maxInt = MAX_DB_INT;
    $update->bind_param('iiisis', $newBalance, $amount, $maxInt, $today, $amount, $uid);
    $update->execute();
    $update->close();

    $dbConn->commit();
    $dbConn->close();
} catch (mysqli_sql_exception $e) {
    try {
        $dbConn->rollback();
        $dbConn->close();
    } catch (Throwable $ignored) {
    }
    fail('database error', 500);
}

dailyBonusRespond(true, ['amount' => $amount, 'balance' => $newBalance], '');
