<?php

// Blackjack habit tests (api/gameLogic/blackjackHabits.php).
// Run from the repo root:  php all-in/tests/blackjack/blackjackHabits_test.php
// No database, server or Composer needed. Works on PHP 8.1 (aptitude).
// Each line prints PASS or FAIL; the last line is "<n> passed, <m> failed".

require_once __DIR__ . '/../../api/gameLogic/blackjackHabits.php';

$passed = 0;
$failed = 0;

function check(string $label, bool $ok, string $detail = ''): void
{
    global $passed, $failed;
    if ($ok) {
        $passed++;
        echo "PASS  $label\n";
    } else {
        $failed++;
        echo "FAIL  $label" . ($detail !== '' ? "  ($detail)" : '') . "\n";
    }
}

const ALL = ['hit', 'stand', 'double', 'split', 'surrender'];
const HS = ['hit', 'stand'];

function best(string $cards, string $up, array $legal = ALL): string
{
    return bjBestMove(explode(' ', $cards), $up, $legal);
}

function habitKeyOf(string $cards, string $up, string $action, array $legal = ALL): string
{
    $c = explode(' ', $cards);
    return bjHabitKey($c, $up, $action, bjBestMove($c, $up, $legal));
}

// A round in the player's turn: player cards, dealer up card, hole card
function turn(string $cards, string $up, string $phase = 'player', ?array $habits = null): array
{
    $s = ['shoe' => ['5S', '5H', '5D', '5C'], 'cutAt' => 0, 'needsShuffle' => false, 'round' => [
        'phase' => $phase, 'bet' => 1000, 'hands' => [bjNewHand(explode(' ', $cards), 1000)],
        'active' => 0, 'dealer' => [$up, '9C'], 'insurance' => 0, 'insuranceResult' => '',
        'evenMoney' => false, 'decisions' => 0,
    ]];
    if ($habits !== null) {
        $s['habits'] = $habits;
    }
    return $s;
}

// ---------- best move ----------

check('hard 17 stands against an Ace', best('10S 7H', 'AD') === 'stand');
check('hard 16 surrenders against a 10', best('10S 6H', 'KD') === 'surrender');
check('hard 16 hits against a 10 once surrender is gone', best('10S 6H', 'KD', HS) === 'hit');
check('hard 15 surrenders only against a 10', best('10S 5H', '9D') === 'hit' && best('10S 5H', 'QD') === 'surrender');
check('hard 13 stands against a 6', best('10S 3H', '6D') === 'stand');
check('hard 13 hits against a 7', best('10S 3H', '7D') === 'hit');
check('hard 12 hits against a 3, stands against a 4', best('10S 2H', '3D') === 'hit' && best('10S 2H', '4D') === 'stand');
check('11 doubles against a 10, hits against an Ace', best('6S 5H', '10D') === 'double' && best('6S 5H', 'AD') === 'hit');
check('10 doubles against a 9, hits against a 10', best('6S 4H', '9D') === 'double' && best('6S 4H', 'KD') === 'hit');
check('9 doubles against 3 to 6 only', best('5S 4H', '3D') === 'double' && best('5S 4H', '2D') === 'hit' && best('5S 4H', '7D') === 'hit');
check('11 hits when doubling is not allowed', best('6S 5H', '6D', HS) === 'hit');
check('8 always hits', best('5S 3H', '6D') === 'hit');
check('Aces and 8s split against anything', best('AS AH', 'AD') === 'split' && best('8S 8H', 'KD') === 'split');
check('10s and Q-K never split', best('10S 10H', '6D') === 'stand' && best('QS KH', '5D') === 'stand');
check('5s play as 10 (double against 9)', best('5S 5H', '9D') === 'double');
check('9s split against 8, stand against 7', best('9S 9H', '8D') === 'split' && best('9S 9H', '7D') === 'stand');
check('8,8 with no split left plays as 16', best('8S 8H', 'KD', HS) === 'hit');
check('soft 18 doubles against 5, stands against 8, hits against 9', best('AS 7H', '5D') === 'double' && best('AS 7H', '8D') === 'stand' && best('AS 7H', '9D') === 'hit');
check('soft 18 stands against 5 when doubling is not allowed', best('AS 7H', '5D', HS) === 'stand');
check('soft 17 doubles against 3, hits against 2 and 7', best('AS 6H', '3D') === 'double' && best('AS 6H', '2D') === 'hit' && best('AS 6H', '7D') === 'hit');
check('soft 13 doubles against 5 only', best('AS 2H', '5D') === 'double' && best('AS 2H', '4D') === 'hit');
check('soft 19 stands', best('AS 8H', '6D') === 'stand');
check('3-card soft 17 hits (no double)', best('AS 3H 3D', '4C', HS) === 'hit');

// ---------- habit keys ----------

check('the best move is no mistake', habitKeyOf('10S 7H', 'AD', 'stand') === '');
check('hitting instead of surrendering is not counted', habitKeyOf('10S 6H', 'KD', 'hit') === '');
check('hitting hard 17 is hitHard17', habitKeyOf('10S 7H', '6D', 'hit') === 'hitHard17');
check('doubling hard 18 is hitHard17', habitKeyOf('10S 8H', '6D', 'double') === 'hitHard17');
check('standing 15 against a 9 is standVsStrong', habitKeyOf('10S 5H', '9D', 'stand') === 'standVsStrong');
check('standing 16 against a 10 is standVsStrong', habitKeyOf('10S 6H', 'KD', 'stand') === 'standVsStrong');
check('standing on 11 is standLow', habitKeyOf('6S 5H', '6D', 'stand') === 'standLow');
check('hitting 11 against a 6 is missedDouble', habitKeyOf('6S 5H', '6D', 'hit') === 'missedDouble');
check('hitting 14 against a 4 is hitVsWeak', habitKeyOf('10S 4H', '4D', 'hit') === 'hitVsWeak');
check('standing on Ace + 6 against a 9 is standSoft', habitKeyOf('AS 6H', '9D', 'stand') === 'standSoft');
check('splitting 10s is splitTens', habitKeyOf('KS QH', '6D', 'split') === 'splitTens');
check('standing on 8,8 is missedSplit', habitKeyOf('8S 8H', '10D', 'stand') === 'missedSplit');
check('splitting 5s is otherPair', habitKeyOf('5S 5H', '6D', 'split') === 'otherPair');
check('doubling 13 is badDouble', habitKeyOf('10S 3H', '6D', 'double') === 'badDouble');
check('standing soft 18 against a 10 is other', habitKeyOf('AS 7H', 'KD', 'stand') === 'other');

// ---------- noting moves ----------

$s = bjNoteDecision(turn('10S 7H', '6D'), 'hit', 10000);
check('a mistake is noted', $s['habits'] === ['decisions' => 1, 'best' => 0, 'recent' => ['hitHard17']]);
$s = bjNoteDecision(turn('10S 7H', '6D', 'player', $s['habits']), 'stand', 10000);
check('a best move is noted after it', $s['habits'] === ['decisions' => 2, 'best' => 1, 'recent' => ['hitHard17', '']]);

$s = bjNoteDecision(turn('10S 7H', 'AD', 'insurance'), 'insurance', 10000);
check('taking insurance is noted', $s['habits']['recent'] === ['insurance']);
$s = bjNoteDecision(turn('AS KH', 'AD', 'insurance'), 'even_money', 10000);
check('even money counts as insurance', $s['habits']['recent'] === ['insurance']);
$s = bjNoteDecision(turn('10S 7H', 'AD', 'insurance'), 'no_insurance', 10000);
check('no insurance is the best move', $s['habits'] === ['decisions' => 1, 'best' => 1, 'recent' => ['']]);

$before = turn('10S 7H', '6D');
check('deal is not a decision', bjNoteDecision($before, 'deal', 10000) === $before);
check('a move the rules refuse is not noted', bjNoteDecision($before, 'split', 10000) === $before);
$over = $before;
$over['round']['phase'] = 'over';
check('nothing is noted after the round ends', bjNoteDecision($over, 'hit', 10000) === $over);
$s = bjNoteDecision(turn('10S 6H', 'KD'), 'double', 500);
check('a double the player can\'t afford is not noted', !isset($s['habits']));
$s = bjNoteDecision(turn('6S 5H', '6D'), 'hit', 500);
check('without coins to double, hitting 11 is the best move', $s['habits']['recent'] === ['']);

$broken = turn('10S 7H', '6D', 'player', ['decisions' => 'x']);
$s = bjNoteDecision($broken, 'stand', 10000);
check('broken habits start over', $s['habits'] === ['decisions' => 1, 'best' => 1, 'recent' => ['']]);

$h = ['decisions' => 70, 'best' => 30, 'recent' => array_fill(0, 50, 'standLow')];
$s = bjNoteDecision(turn('10S 7H', '6D', 'player', $h), 'stand', 10000);
check('recent keeps only the last 50 moves', count($s['habits']['recent']) === 50 && end($s['habits']['recent']) === '' && $s['habits']['decisions'] === 71);

// ---------- summary ----------

check('no habits sum up to zeros', bjHabitsSummary([]) === ['decisions' => 0, 'best' => 0, 'recentDecisions' => 0, 'recentBest' => 0, 'mistakes' => []]);
$sum = bjHabitsSummary(['habits' => ['decisions' => 9, 'best' => 4, 'recent' => ['', 'hitVsWeak', 'insurance', '', 'hitVsWeak', 'insurance', 'hitHard17', 'nonsense']]]);
check('summary counts recent moves', $sum['recentDecisions'] === 8 && $sum['recentBest'] === 2 && $sum['decisions'] === 9);
check('mistakes are most common first, ties by cost', $sum['mistakes'] === [
    ['key' => 'insurance', 'count' => 2], ['key' => 'hitVsWeak', 'count' => 2], ['key' => 'hitHard17', 'count' => 1],
], json_encode($sum['mistakes']));

// ---------- through bjApply, like the endpoint ----------

$s = ['shoe' => ['10S', '6D', '7H', '9C', '5S'], 'cutAt' => 0, 'needsShuffle' => false, 'round' => null];
$out = bjApply($s, 'deal', ['bet' => 1000], 10000);
$s = $out['state'];
$noted = bjNoteDecision($s, 'hit', 9000);
$out = bjApply($s, 'hit', [], 9000);
$out['state']['habits'] = $noted['habits'];
$out2 = bjApply($out['state'], 'deal', ['bet' => 1000], 9000 + $out['credit']);
check('habits survive into the next round', ($out2['state']['habits']['recent'] ?? null) === ['hitHard17']);

echo "\n$passed passed, $failed failed\n";
exit($failed === 0 ? 0 : 1);
