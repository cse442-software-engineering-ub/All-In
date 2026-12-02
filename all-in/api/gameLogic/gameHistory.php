<?php

// Shared game history: every game calls recordGamePlay() inside its own
// transaction, after it has updated the balance and before it commits, so
// the history is saved together with the balance (cards 113, 114).
//
// userData.gameHistory holds the same shape getGameStats.php reports
// (card 114), one entry per game:
//   {"coinFlip": {"wins": 3, "losses": 2, "net": 10,
//                 "history": [{"betAmount": 10, "balanceChange": 10,
//                              "playedAt": "2026-10-01 10:06:00"}, ...]},
//    "slots": {...}}
// A play is a win when balanceChange is above 0, otherwise a loss. wins,
// losses and net count every play; history keeps the newest HISTORY_LIMIT
// plays, newest first. playedAt is New York time, 'Y-m-d H:i:s'.
// balanceAfter (card 216) is the player's balance right after that play, for
// the Statistics balance graph; plays saved before card 216 don't have it.
//
// Rows saved before this change hold card 113's flat list of
// {"game", "betAmount", "balanceChange", "playedAt"}, oldest first; it is
// converted the next time the player plays, so no past play is lost.

const HISTORY_LIMIT = 50;
// always present in the stored value, even before they are played
const HISTORY_GAMES = ['coinFlip', 'slots'];

function emptyGameStats(): array
{
    return ['wins' => 0, 'losses' => 0, 'net' => 0, 'history' => []];
}

function addPlayToStats(array $stats, int $betAmount, int $balanceChange, string $playedAt, ?int $balanceAfter = null): array
{
    if ($balanceChange > 0) {
        $stats['wins']++;
    } else {
        $stats['losses']++;
    }
    $stats['net'] += $balanceChange;

    $play = [
        'betAmount' => $betAmount,
        'balanceChange' => $balanceChange,
        'playedAt' => $playedAt,
    ];
    if ($balanceAfter !== null) {
        $play['balanceAfter'] = $balanceAfter;
    }
    array_unshift($stats['history'], $play);
    $stats['history'] = array_slice($stats['history'], 0, HISTORY_LIMIT);

    return $stats;
}

function isGameStats($stats): bool
{
    return is_array($stats)
        && is_int($stats['wins'] ?? null)
        && is_int($stats['losses'] ?? null)
        && is_int($stats['net'] ?? null)
        && is_array($stats['history'] ?? null)
        && array_is_list($stats['history']);
}

// Turns the stored gameHistory value (NULL, card 113's flat list, or the
// per-game shape) into the per-game shape. Returns null when the value
// can't be read, so the caller refuses the play instead of overwriting it.
function readGameHistory(?string $stored): ?array
{
    $all = [];
    foreach (HISTORY_GAMES as $game) {
        $all[$game] = emptyGameStats();
    }
    if ($stored === null) {
        return $all;
    }

    $decoded = json_decode($stored, true);
    if (!is_array($decoded)) {
        return null;
    }

    if (array_is_list($decoded)) {
        // card 113's flat list, oldest first
        foreach ($decoded as $play) {
            if (!is_array($play) || !is_string($play['game'] ?? null) || !is_int($play['betAmount'] ?? null)
                || !is_int($play['balanceChange'] ?? null) || !is_string($play['playedAt'] ?? null)) {
                return null;
            }
            $all[$play['game']] = addPlayToStats(
                $all[$play['game']] ?? emptyGameStats(),
                $play['betAmount'],
                $play['balanceChange'],
                $play['playedAt']
            );
        }
        return $all;
    }

    foreach ($decoded as $game => $stats) {
        if (!isGameStats($stats)) {
            return null;
        }
        $all[$game] = $stats;
    }
    return $all;
}

// Adds one finished play to the player's stored history. Must run on the
// game's own connection, inside its transaction (the userData row is already
// locked by the game's SELECT ... FOR UPDATE), after the game has saved the
// new balance, so the balance read here is the balance after this play. Throws mysqli_sql_exception
// when the stored history can't be read, so the game's existing catch rolls
// the whole play back and replies "database error".
function recordGamePlay(mysqli $dbConn, string $uid, string $game, int $betAmount, int $balanceChange, string $playedAt): void
{
    $read = $dbConn->prepare('SELECT gameHistory, balance FROM userData WHERE uid = ?');
    $read->bind_param('s', $uid);
    $read->execute();
    $row = $read->get_result()->fetch_assoc();
    $read->close();

    $all = readGameHistory($row['gameHistory'] ?? null);
    if ($all === null) {
        throw new mysqli_sql_exception('unreadable gameHistory');
    }

    $balanceAfter = isset($row['balance']) ? (int)$row['balance'] : null;
    $all[$game] = addPlayToStats($all[$game] ?? emptyGameStats(), $betAmount, $balanceChange, $playedAt, $balanceAfter);
    $json = json_encode($all);

    $write = $dbConn->prepare('UPDATE userData SET gameHistory = ? WHERE uid = ?');
    $write->bind_param('ss', $json, $uid);
    $write->execute();
    $write->close();
}
