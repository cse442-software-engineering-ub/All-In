<?php

// Blackjack habits: compares each of the player's moves with the best move
// for this table (6 decks, dealer stands on all 17s, double after split,
// late surrender), so the tips can name what this player keeps doing.
// No database or HTTP here, so tests/blackjack/blackjackHabits_test.php can
// include it on its own. blackjackGame.php calls bjNoteDecision() before
// each move and saves the result in the player's blackjackRounds state under
// 'habits'; api/userStats/getBlackjackHabits.php reads it back.
//
// $state['habits'] = [
//   'decisions' => every move judged so far,
//   'best'      => how many of them were the best move,
//   'recent'    => the last BJ_HABIT_RECENT moves, oldest first: '' for the
//                  best move, otherwise the mistake's key (BJ_HABIT_KEYS)
// ]
// Tips are picked from 'recent', so a habit the player has fixed fades away.

require_once __DIR__ . '/blackjackHands.php';

const BJ_HABIT_RECENT = 50;

// Every mistake key, in the order a tie is broken (most costly first)
const BJ_HABIT_KEYS = [
    'hitHard17',      // hit or doubled on hard 17 or more
    'standVsStrong',  // stood on hard 12-16 when the dealer showed 7 to Ace
    'standLow',       // stood on hard 11 or less, where a hit can't bust
    'missedDouble',   // hit or stood on 9, 10 or 11 when doubling was best
    'insurance',      // took insurance or even money
    'splitTens',      // split two 10-value cards
    'missedSplit',    // didn't split Aces or 8s
    'hitVsWeak',      // hit on hard 12-16 when the dealer showed 2 to 6
    'standSoft',      // stood on soft 17 or less
    'badDouble',      // doubled when doubling wasn't best
    'otherPair',      // any other pair played the wrong way
    'other',          // anything else (e.g. a missed surrender)
];

function bjHabitsEmpty(): array
{
    return ['decisions' => 0, 'best' => 0, 'recent' => []];
}

// The saved habits, or empty ones when they're missing or broken
function bjHabitsOf(array $state): array
{
    $h = $state['habits'] ?? null;
    if (!is_array($h) || !is_int($h['decisions'] ?? null) || !is_int($h['best'] ?? null) || !is_array($h['recent'] ?? null)) {
        return bjHabitsEmpty();
    }
    return $h;
}

// Dealer up-card value: 2-10, Ace is 11
function bjUpValue(string $card): int
{
    return blackjackCardValue($card);
}

// The best move for $cards against the dealer's $up card, from the moves
// in $legal (bjLegalActions). Returns one of $legal.
function bjBestMove(array $cards, string $up, array $legal): string
{
    $d = bjUpValue($up);
    $can = fn (string $a) => in_array($a, $legal, true);
    $score = blackjackScore($cards);
    $total = $score['total'];
    $soft = $score['soft'];

    // pairs first, when splitting is allowed
    $v = blackjackCardValue($cards[0]);
    if (count($cards) === 2 && $v === blackjackCardValue($cards[1]) && $can('split')) {
        $split = match ($v) {
            11, 8 => true,
            10, 5 => false,
            9 => $d <= 9 && $d !== 7,
            7, 3, 2 => $d <= 7,
            6 => $d <= 6,
            4 => $d === 5 || $d === 6,
            default => false,
        };
        if ($split) {
            return 'split';
        }
    }

    // late surrender: hard 16 against 9, 10, Ace; hard 15 against 10
    if (!$soft && $can('surrender') && (($total === 16 && $d >= 9) || ($total === 15 && $d === 10))) {
        return 'surrender';
    }

    if ($soft) {
        // A+2 .. A+9 (an ace still counting as 11)
        $double = match (true) {
            $total <= 14 => $d === 5 || $d === 6,
            $total <= 16 => $d >= 4 && $d <= 6,
            $total <= 18 => $d >= 3 && $d <= 6,
            default => false,
        };
        if ($double) {
            if ($can('double')) {
                return 'double';
            }
            return $total === 18 ? 'stand' : 'hit';
        }
        if ($total >= 19) {
            return 'stand';
        }
        if ($total === 18) {
            return $d <= 8 ? 'stand' : 'hit';
        }
        return 'hit';
    }

    // hard totals
    if ($total >= 17) {
        return 'stand';
    }
    if ($total >= 13) {
        return $d <= 6 ? 'stand' : 'hit';
    }
    if ($total === 12) {
        return $d >= 4 && $d <= 6 ? 'stand' : 'hit';
    }
    $double = ($total === 11 && $d <= 10) || ($total === 10 && $d <= 9) || ($total === 9 && $d >= 3 && $d <= 6);
    return $double && $can('double') ? 'double' : 'hit';
}

// Which habit a move shows: '' when it's the best move (or close enough),
// otherwise a key from BJ_HABIT_KEYS.
function bjHabitKey(array $cards, string $up, string $action, string $best): string
{
    // hitting instead of a surrender loses very little, so it isn't counted
    if ($action === $best || ($best === 'surrender' && $action === 'hit')) {
        return '';
    }
    $d = bjUpValue($up);
    $score = blackjackScore($cards);
    $total = $score['total'];
    $soft = $score['soft'];
    $pair = count($cards) === 2 && blackjackCardValue($cards[0]) === blackjackCardValue($cards[1]);

    if ($action === 'split' && $pair && blackjackCardValue($cards[0]) === 10) {
        return 'splitTens';
    }
    if ($best === 'split' && $pair && in_array(blackjackCardValue($cards[0]), [11, 8], true)) {
        return 'missedSplit';
    }
    if ($action === 'split' || $best === 'split') {
        return 'otherPair';
    }
    if (!$soft && $total >= 17 && ($action === 'hit' || $action === 'double')) {
        return 'hitHard17';
    }
    if ($action === 'stand' && !$soft && $total <= 11) {
        return 'standLow';
    }
    if ($best === 'double' && !$soft && $total >= 9 && $total <= 11) {
        return 'missedDouble';
    }
    if ($action === 'double') {
        return 'badDouble';
    }
    if (!$soft && $total >= 12 && $total <= 16) {
        if ($action === 'stand' && $d >= 7) {
            return 'standVsStrong';
        }
        if ($action === 'hit' && $d <= 6) {
            return 'hitVsWeak';
        }
    }
    if ($soft && $total <= 17 && $action === 'stand') {
        return 'standSoft';
    }
    return 'other';
}

// Notes one move in the habits, judged on the table *before* the move.
// Returns $state with its habits updated; any other action (deal, state, a
// move outside the player's turn) leaves it as it was.
function bjNoteDecision(array $state, string $action, int $balance): array
{
    $round = $state['round'] ?? null;
    if (!is_array($round) || !bjRoundActive($state)) {
        return $state;
    }
    $habits = bjHabitsOf($state);
    $key = null;

    if ($round['phase'] === 'insurance' && in_array($action, ['insurance', 'even_money', 'no_insurance'], true)) {
        $key = $action === 'no_insurance' ? '' : 'insurance';
    } elseif ($round['phase'] === 'player' && in_array($action, ['hit', 'stand', 'double', 'split', 'surrender'], true)) {
        $cards = $round['hands'][$round['active']]['cards'];
        $up = $round['dealer'][0];
        $legal = bjLegalActions($state, $balance);
        if (!in_array($action, $legal, true)) {
            return $state; // bjApply refuses it, nothing to note
        }
        $key = bjHabitKey($cards, $up, $action, bjBestMove($cards, $up, $legal));
    }
    if ($key === null) {
        return $state;
    }

    $habits['decisions']++;
    if ($key === '') {
        $habits['best']++;
    }
    $habits['recent'][] = $key;
    $habits['recent'] = array_slice($habits['recent'], -BJ_HABIT_RECENT);
    $state['habits'] = $habits;
    return $state;
}

// What the endpoint sends: totals plus how often each mistake shows up in
// the recent moves, most common first (ties in BJ_HABIT_KEYS order).
// ['decisions' => int, 'best' => int, 'recentDecisions' => int,
//  'recentBest' => int, 'mistakes' => [['key' => 'hitHard17', 'count' => 3], ...]]
function bjHabitsSummary(array $state): array
{
    $h = bjHabitsOf($state);
    $counts = array_fill_keys(BJ_HABIT_KEYS, 0);
    $recentBest = 0;
    foreach ($h['recent'] as $key) {
        if ($key === '') {
            $recentBest++;
        } elseif (isset($counts[$key])) {
            $counts[$key]++;
        }
    }
    $mistakes = [];
    foreach (BJ_HABIT_KEYS as $i => $key) {
        if ($counts[$key] > 0) {
            $mistakes[] = ['key' => $key, 'count' => $counts[$key], 'order' => $i];
        }
    }
    usort($mistakes, fn ($a, $b) => [$b['count'], $a['order']] <=> [$a['count'], $b['order']]);
    return [
        'decisions' => $h['decisions'],
        'best' => $h['best'],
        'recentDecisions' => count($h['recent']),
        'recentBest' => $recentBest,
        'mistakes' => array_map(fn ($m) => ['key' => $m['key'], 'count' => $m['count']], $mistakes),
    ];
}
