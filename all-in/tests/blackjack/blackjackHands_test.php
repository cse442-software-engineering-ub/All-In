<?php

// Blackjack rule tests for card 140 (api/gameLogic/blackjackHands.php).
// Run from the repo root:  php all-in/tests/blackjack/blackjackHands_test.php
// No database, server or Composer needed. Works on PHP 8.1 (aptitude).
// Each line prints PASS or FAIL; the last line is "<n> passed, <m> failed".
//
// Most tests stack the shoe: cards come off the front in the order given,
// dealt player, dealer, player, dealer, then hits / dealer draws.

require_once __DIR__ . '/../../api/gameLogic/blackjackHands.php';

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

// A table whose shoe is exactly these cards (no reshuffle).
function table(string $cards): array
{
    return ['shoe' => explode(' ', $cards), 'cutAt' => 0, 'needsShuffle' => false, 'round' => null];
}

// Plays the actions in order from $state with $balance coins, moving the
// coins like the endpoint does. Returns [state, balance, view].
function play(array $state, int $balance, array $actions, int $bet = 1000): array
{
    foreach ($actions as $action) {
        $out = bjApply($state, $action, $action === 'deal' ? ['bet' => $bet] : [], $balance);
        $state = $out['state'];
        $balance += $out['credit'] - $out['debit'];
    }
    return [$state, $balance, bjPublicView($state, $balance)];
}

function cards(array $hand): string
{
    return implode(' ', $hand);
}

function throwsRule(callable $fn, string $msg): bool
{
    try {
        $fn();
    } catch (BlackjackRuleError $e) {
        return $e->getMessage() === $msg;
    }
    return false;
}

// ---------- totals ----------

foreach ([
    ['AS AD 9C', 21, true], ['AS KD', 21, true], ['AS 6D', 17, true], ['AS 6D 10C', 17, false],
    ['AS AD', 12, true], ['10S 6D', 16, false], ['KS QD 5C', 25, false], ['AS AD AC AH 7S', 21, true],
] as [$hand, $total, $soft]) {
    $score = blackjackScore(explode(' ', $hand));
    check("[$hand] totals $total, soft=" . ($soft ? 'yes' : 'no'), $score['total'] === $total && $score['soft'] === $soft, json_encode($score));
}

// ---------- shoe ----------

$shoe = bjNewShoe();
$ranks = array_count_values(array_map(fn ($c) => substr($c, 0, -1), $shoe['cards']));
check('6-deck shoe has 312 cards', count($shoe['cards']) === 312);
check('6-deck shoe has 24 of every rank', count($ranks) === 13 && min($ranks) === 24 && max($ranks) === 24);
check('cut card leaves 78 cards (75% penetration)', $shoe['cutAt'] === 78, (string)$shoe['cutAt']);

// ---------- blackjack, peek, insurance ----------

[$s, $bal, $v] = play(table('AS 9D KC 7H'), 10000, ['deal']);
check('player blackjack pays 3:2 straight away', $v['phase'] === 'over' && $v['hands'][0]['result'] === 'blackjack' && $bal === 11500, "bal $bal");
check('player blackjack: dealer does not draw', count($v['dealer']['cards']) === 2);

[$s, $bal, $v] = play(table('10S KD QC AH 5D'), 10000, ['deal']);
check('dealer 10 up peeks and wins with blackjack before the player acts', $v['phase'] === 'over' && $v['hands'][0]['result'] === 'lose' && $bal === 9000 && $v['dealer']['blackjack']);

[$s, $bal, $v] = play(table('AS KD QC AH'), 10000, ['deal']);
check('both blackjack (dealer 10 up) is a push', $v['phase'] === 'over' && $v['hands'][0]['result'] === 'push' && $bal === 10000);

[$s, $bal, $v] = play(table('10S AD 9C KH'), 10000, ['deal']);
check('dealer Ace up asks about insurance first', $v['phase'] === 'insurance' && $v['actions'] === ['insurance', 'no_insurance'], json_encode($v['actions']));
check('hole card is hidden while the round is on', $v['dealer']['cards'] === ['AD', '??'] && $v['dealer']['total'] === 11);

[$s, $bal, $v] = play(table('10S AD 9C KH'), 10000, ['deal', 'insurance']);
check('insurance pays 2:1 when the dealer has blackjack (net 0)', $v['phase'] === 'over' && $v['insurance']['result'] === 'won' && $bal === 10000 && $v['net'] === 0, "bal $bal net {$v['net']}");

[$s, $bal, $v] = play(table('10S AD 9C 7H'), 10000, ['deal', 'insurance']);
check('insurance is lost when the dealer has no blackjack, play goes on', $v['phase'] === 'player' && $v['insurance']['result'] === 'lost' && $bal === 8500, "bal $bal");

[$s, $bal, $v] = play(table('10S AD 9C 7H'), 10000, ['deal', 'no_insurance']);
check('no insurance: player turn starts', $v['phase'] === 'player' && $bal === 9000);

[$s, $bal, $v] = play(table('AS AD KC 7H'), 10000, ['deal']);
check('player blackjack vs dealer Ace is offered even money', $v['actions'] === ['even_money', 'no_insurance'], json_encode($v['actions']));
[$s, $bal, $v] = play(table('AS AD KC KH'), 10000, ['deal', 'even_money']);
check('even money pays 1:1 even against a dealer blackjack', $v['phase'] === 'over' && $bal === 11000 && $v['net'] === 1000);

check('bet under 1,000 is refused', throwsRule(fn () => bjApply(table('10S AD 9C 7H'), 'deal', ['bet' => 400], 5000), 'invalid bet: must be a whole number of at least 1000'));
check('bet over the balance is refused', throwsRule(fn () => bjApply(table('10S AD 9C 7H'), 'deal', ['bet' => 6000], 5000), 'insufficient funds'));

// ---------- hit, stand, dealer ----------

[$s, $bal, $v] = play(table('10S 9D 6C 7H KD'), 10000, ['deal', 'hit']);
check('hit to 26 busts and loses', $v['phase'] === 'over' && $v['hands'][0]['result'] === 'bust' && $bal === 9000);
check('dealer does not draw when every hand bust', cards($v['dealer']['cards']) === '9D 7H');

[$s, $bal, $v] = play(table('10S AD 9C 6H 2D'), 10000, ['deal', 'no_insurance', 'stand']);
check('dealer stands on soft 17 (A 6)', cards($v['dealer']['cards']) === 'AD 6H' && $v['hands'][0]['result'] === 'win' && $bal === 11000, cards($v['dealer']['cards']));

[$s, $bal, $v] = play(table('10S 10D 8C 6H 5D'), 10000, ['deal', 'stand']);
check('dealer hits 16 and stands on 21', cards($v['dealer']['cards']) === '10D 6H 5D' && $v['hands'][0]['result'] === 'lose' && $bal === 9000);

[$s, $bal, $v] = play(table('10S 10D 8C 6H 9D'), 10000, ['deal', 'stand']);
check('dealer bust: player wins 1:1', $v['hands'][0]['result'] === 'win' && $bal === 11000);

[$s, $bal, $v] = play(table('10S 10D 8C 8H'), 10000, ['deal', 'stand']);
check('equal totals push', $v['hands'][0]['result'] === 'push' && $bal === 10000);

[$s, $bal, $v] = play(table('5S 10D 6C 7H KD 2C'), 10000, ['deal', 'hit']);
check('player stands by itself on 21 after a hit', $v['phase'] === 'over' && $v['hands'][0]['total'] === 21 && $v['hands'][0]['result'] === 'win', json_encode($v['hands'][0]));

check('hit is refused once the round is over', throwsRule(fn () => bjApply($s, 'hit', [], 10000), 'no round in progress'));

// ---------- double ----------

[$s, $bal, $v] = play(table('5S 10D 6C 7H KD'), 10000, ['deal', 'double']);
check('double: bet doubles, one card, wins 2,000', $v['hands'][0]['doubled'] && $v['hands'][0]['bet'] === 2000 && count($v['hands'][0]['cards']) === 3 && $bal === 12000, "bal $bal");

[$s, $bal, $v] = play(table('5S 10D 6C 7H'), 1500, ['deal']);
check('double needs a balance of at least the bet', !in_array('double', $v['actions'], true) && in_array('hit', $v['actions'], true));
check('double refused for short balance says insufficient funds', throwsRule(fn () => bjApply($s, 'double', [], 500), 'insufficient funds'));

[$s, $bal, $v] = play(table('5S 10D 6C 7H 2S'), 10000, ['deal', 'hit']);
check('double not offered after a hit', !in_array('double', $v['actions'], true));

// ---------- split ----------

[$s, $bal, $v] = play(table('8S 10D 8C 7H'), 10000, ['deal']);
check('split offered on a pair', in_array('split', $v['actions'], true));
[$s, $bal, $v] = play(table('KS 10D QC 7H'), 10000, ['deal']);
check('split offered on K + Q (both 10)', in_array('split', $v['actions'], true));

[$s, $bal, $v] = play(table('8S 10D 8C 7H 3D 10C'), 10000, ['deal', 'split']);
check('split makes 2 hands with their own bet', count($v['hands']) === 2 && $v['hands'][1]['bet'] === 1000 && $bal === 8000 && $v['activeHand'] === 0);
check('left split hand gets its second card first', cards($v['hands'][0]['cards']) === '8S 3D' && cards($v['hands'][1]['cards']) === '8C');
[$s, $bal, $v] = play(table('8S 10D 8C 7H 3D 10C 9S'), 10000, ['deal', 'split', 'double']);
check('double after split is allowed, then the right hand is played', $v['hands'][0]['doubled'] && cards($v['hands'][0]['cards']) === '8S 3D 10C' && $v['activeHand'] === 1 && cards($v['hands'][1]['cards']) === '8C 9S', json_encode($v['hands']));

[$s, $bal, $v] = play(table('8S 10D 8C 7H 3D 10C'), 10000, ['deal', 'split', 'stand', 'stand']);
check('split hands are played left to right, then settled', $v['phase'] === 'over' && $v['hands'][0]['result'] === 'lose' && $v['hands'][1]['result'] === 'win' && $bal === 10000, "bal $bal " . json_encode(array_column($v['hands'], 'result')));

[$s, $bal, $v] = play(table('AS 10D AC 7H KD 5C'), 10000, ['deal', 'split']);
check('split aces get one card each and stand', $v['phase'] === 'over' && count($v['hands'][0]['cards']) === 2 && count($v['hands'][1]['cards']) === 2);
check('10 on a split ace is 21 paid 1:1, not blackjack', $v['hands'][0]['total'] === 21 && $v['hands'][0]['result'] === 'win' && $v['hands'][0]['net'] === 1000, json_encode($v['hands'][0]));

[$s, $bal, $v] = play(table('8S 10D 8C 7H 8D 8H 8C'), 100000, ['deal', 'split', 'split', 'split']);
check('re-split up to 4 hands, then split is not offered', count($v['hands']) === 4 && !in_array('split', $v['actions'], true), count($v['hands']) . ' ' . json_encode($v['actions']));

// ---------- surrender ----------

[$s, $bal, $v] = play(table('10S 10D 6C 7H'), 10000, ['deal', 'surrender']);
check('surrender returns half the bet', $v['phase'] === 'over' && $v['hands'][0]['result'] === 'surrender' && $bal === 9500 && $v['net'] === -500);
check('surrender: dealer does not draw', count($v['dealer']['cards']) === 2);

[$s, $bal, $v] = play(table('5S 10D 2C 7H 2D'), 10000, ['deal', 'hit']);
check('surrender not offered after a hit', !in_array('surrender', $v['actions'], true));

[$s, $bal, $v] = play(table('8S 10D 8C 7H 3D'), 10000, ['deal', 'split']);
check('surrender not offered after a split', !in_array('surrender', $v['actions'], true));

check('an action that is not legal now is refused', throwsRule(fn () => bjApply(table('10S AD 9C 7H'), 'stand', [], 10000), 'no round in progress'));
[$s] = play(table('10S AD 9C 7H'), 10000, ['deal']);
check('hit during the insurance question is refused', throwsRule(fn () => bjApply($s, 'hit', [], 9000), 'action not allowed'));
check('a second deal during a round is refused', throwsRule(fn () => bjApply($s, 'deal', ['bet' => 1000], 9000), 'round in progress'));

// ---------- cut card ----------

$s = table('10S 10D 8C 7H');
$s['cutAt'] = 2;
[$s, $bal, $v] = play($s, 10000, ['deal', 'stand']);
check('past the cut card the view says the next deal reshuffles', $v['shoe']['reshuffleNext'] === true);
$out = bjApply($s, 'deal', ['bet' => 1000], $bal);
check('next deal reshuffles a fresh 6-deck shoe', $out['shuffled'] === true && count($out['state']['shoe']) === 308);

echo "\n$passed passed, $failed failed\n";
exit($failed === 0 ? 0 : 1);
