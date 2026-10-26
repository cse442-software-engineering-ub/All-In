<?php

// Hand ranking tests for card 149 (api/gameLogic/pokerHands.php).
// Run from the repo root:  php all-in/tests/poker/rankHands_test.php
// No database, server or Composer needed. Works on PHP 8.1 (aptitude).
// Each line prints PASS or FAIL; the last line is "<n> passed, <m> failed".

require_once __DIR__ . '/../../api/gameLogic/pokerHands.php';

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

// The hand's name must be $name.
function checkName(string $hand, string $name): void
{
    $got = pokerEvaluate(explode(' ', $hand))['name'];
    check("$hand is $name", $got === $name, "got $got");
}

// The player's result against the dealer must be $result.
function checkShowdown(string $label, string $player, string $dealer, string $result): void
{
    $got = pokerShowdown(explode(' ', $player), explode(' ', $dealer));
    check("$label: [$player] vs [$dealer] is $result", $got === $result, "got $got");
}

// ---- one hand of every rank gets the right name ----
checkName('2S 7H 9D JC KS', 'High Card');
checkName('8S 8H 2D 5C KS', 'One Pair');
checkName('8S 8H 5D 5C KS', 'Two Pair');
checkName('QS QH QD 5C 2S', 'Three of a Kind');
checkName('5S 6H 7D 8C 9S', 'Straight');
checkName('2H 7H 9H JH KH', 'Flush');
checkName('3S 3H 3D 9C 9S', 'Full House');
checkName('7S 7H 7D 7C 2S', 'Four of a Kind');
checkName('5D 6D 7D 8D 9D', 'Straight Flush');
checkName('10S JS QS KS AS', 'Royal Flush');

// ---- straights with an ace ----
checkName('AS 2H 3D 4C 5S', 'Straight');            // ace-low
checkName('10S JH QD KC AS', 'Straight');           // ace-high
checkName('AH 2H 3H 4H 5H', 'Straight Flush');      // ace-low straight flush, not royal
checkName('QS KH AD 2C 3S', 'High Card');           // no wrap-around straight
checkShowdown('ace-high straight beats ace-low', '10S JH QD KC AS', 'AD 2H 3D 4C 5S', 'win');
checkShowdown('6-high straight beats ace-low', '2C 3D 4H 5S 6C', 'AD 2S 3C 4D 5H', 'win');
checkShowdown('ace-low straight loses to 6-high', 'AD 2S 3C 4D 5H', '2C 3D 4H 5S 6C', 'loss');

// ---- every rank against the one above it (the higher rank wins) ----
checkShowdown('One Pair beats High Card', '2S 2H 4D 6C 8S', 'AS KH QD JC 9S', 'win');
checkShowdown('Two Pair beats One Pair', '3S 3H 2D 2C 4S', 'AS AH KD QC JS', 'win');
checkShowdown('Three of a Kind beats Two Pair', '2S 2H 2D 4C 5S', 'AS AH KD KC QS', 'win');
checkShowdown('Straight beats Three of a Kind', 'AC 2H 3D 4C 5S', 'AS AH AD KC QS', 'win');
checkShowdown('Flush beats Straight', '2H 4H 6H 8H 10H', '10S JH QD KC AS', 'win');
checkShowdown('Full House beats Flush', '2S 2H 2D 3C 3S', 'AH KH QH JH 9H', 'win');
checkShowdown('Four of a Kind beats Full House', '2S 2H 2D 2C 3S', 'AS AH AD KC KS', 'win');
checkShowdown('Straight Flush beats Four of a Kind', 'AH 2H 3H 4H 5H', 'KS KH KD KC AS', 'win');
checkShowdown('Royal Flush beats Straight Flush', '10S JS QS KS AS', '9H 10H JH QH KH', 'win');
checkShowdown('High Card loses to One Pair', 'AS KH QD JC 9S', '2S 2H 4D 6C 8S', 'loss');

// ---- tie-breaks inside one rank ----
checkShowdown('two pair, same pairs, higher kicker wins', 'KS KH 8D 8C AS', 'KD KC 8S 8H QS', 'win');
checkShowdown('two pair, same pairs, lower kicker loses', 'KD KC 8S 8H QS', 'KS KH 8D 8C AS', 'loss');
checkShowdown('two pair, higher top pair wins', 'AS AH 2D 2C 3S', 'KS KH QD QC JS', 'win');
checkShowdown('two pair, same top pair, higher low pair wins', 'AS AH 9D 9C 2S', 'AD AC 8S 8H KS', 'win');
checkShowdown('pair, same pair, third kicker decides', 'JS JH AD 9C 4S', 'JD JC AS 9H 3S', 'win');
checkShowdown('high card, last card decides', 'AS QH 9D 7C 3S', 'AD QC 9S 7H 2S', 'win');
checkShowdown('flush compares every card', 'AH KH 9H 6H 3H', 'AS KS 9S 6S 2S', 'win');
checkShowdown('full house goes by the three first', '3S 3H 3D 4C 4S', '2D 2H 2C AS AH', 'win');
checkShowdown('four of a kind, same four impossible, higher four wins', '9S 9H 9D 9C 2S', '8S 8H 8D 8C AS', 'win');

// ---- exact ties are a push (suits never break a tie) ----
checkShowdown('exact tie, two pair', 'KS KH 8D 8C AS', 'KD KC 8S 8H AH', 'push');
checkShowdown('exact tie, straight', '5S 6H 7D 8C 9S', '5H 6D 7C 8S 9H', 'push');
checkShowdown('exact tie, high card', 'AS QH 9D 7C 3S', 'AD QC 9S 7H 3H', 'push');

// ---- bad hands are refused, not ranked ----
function checkRefused(string $label, array $hand): void
{
    try {
        pokerEvaluate($hand);
        check("$label is refused", false, 'no error');
    } catch (InvalidArgumentException $e) {
        check("$label is refused", true);
    }
}
checkRefused('a hand with the same card twice', ['AS', 'AS', '2H', '3D', '4C']);
checkRefused('a 4-card hand', ['AS', 'KS', 'QS', 'JS']);
checkRefused('a card that does not exist (1S)', ['1S', 'KS', 'QS', 'JS', '9H']);

// ---- the deal ----
$deck = pokerNewDeck();
check('the deck has 52 different cards', count($deck) === 52 && count(array_unique($deck)) === 52);
$allDistinct = true;
for ($i = 0; $i < 200; $i++) {
    $deal = pokerDeal();
    $ten = array_merge($deal['player'], $deal['dealer']);
    if (count($deal['player']) !== 5 || count($deal['dealer']) !== 5 || count(array_unique($ten)) !== 10
        || array_diff($ten, $deck) !== []) {
        $allDistinct = false;
    }
}
check('200 deals each give 5 + 5 different real cards', $allDistinct);

echo "$passed passed, $failed failed\n";
exit($failed === 0 ? 0 : 1);
