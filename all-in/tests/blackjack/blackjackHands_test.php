<?php

// Blackjack rule tests for card 149 (api/gameLogic/blackjackHands.php).
// Run from the repo root:  php all-in/tests/blackjack/blackjackHands_test.php
// No database, server or Composer needed. Works on PHP 8.1 (aptitude).
// Each line prints PASS or FAIL; the last line is "<n> passed, <m> failed".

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

// The hand's total must be $total.
function checkTotal(string $hand, int $total): void
{
    $got = blackjackTotal(explode(' ', $hand));
    check("[$hand] totals $total", $got === $total, "got $got");
}

// Playing a round from this deck order (dealt player, dealer, player,
// dealer, then draws) must give these hands and this result.
function checkRound(string $label, string $deck, string $player, string $dealer, string $result, bool $blackjack = false): void
{
    $round = blackjackPlayRound(explode(' ', $deck));
    $gotPlayer = implode(' ', $round['player']);
    $gotDealer = implode(' ', $round['dealer']);
    $ok = $gotPlayer === $player && $gotDealer === $dealer
        && $round['result'] === $result && $round['blackjack'] === $blackjack;
    check("$label: [$player] vs [$dealer] is $result" . ($blackjack ? ' (blackjack)' : ''), $ok,
        "got [$gotPlayer] vs [$gotDealer] {$round['result']}" . ($round['blackjack'] ? ' (blackjack)' : ''));
}

// ---- card values and totals ----
checkTotal('2S 3H', 5);
checkTotal('10S 7H', 17);
checkTotal('JS QH', 20);
checkTotal('KD 5C 6H', 21);
checkTotal('AS KH', 21);
checkTotal('AS 6H', 17);
checkTotal('AS 6H 10D', 17);    // the ace drops to 1
checkTotal('AS AH', 12);
checkTotal('AS AH AD AC', 14);
checkTotal('AS AH 9D', 21);
checkTotal('KS QH 5D', 25);     // bust stays over 21
checkTotal('AS 5H 5D 10C', 21);

// ---- naturals ----
check('[AS KH] is a natural', blackjackIsNatural(['AS', 'KH']));
check('[10D AC] is a natural', blackjackIsNatural(['10D', 'AC']));
check('[7S 7H 7D] is not a natural', !blackjackIsNatural(['7S', '7H', '7D']));
check('[KS QH] is not a natural', !blackjackIsNatural(['KS', 'QH']));

// ---- bad cards are refused ----
foreach (['1S', '11H', 'AX', 'ZZ', '', 'A'] as $bad) {
    $threw = false;
    try {
        blackjackCardValue($bad);
    } catch (InvalidArgumentException $e) {
        $threw = true;
    }
    check("'$bad' is not a card", $threw);
}

// ---- rounds: deck order is player, dealer, player, dealer, then draws ----
checkRound('higher total wins', '10S 10H 9D 7C', '10S 9D', '10H 7C', 'win');
checkRound('lower total loses', '10S 10H 7D 9C', '10S 7D', '10H 9C', 'loss');
checkRound('equal totals push', '10S 10H 8D 8C', '10S 8D', '10H 8C', 'push');
checkRound('player draws to 17', '5S 10H 6D 8C 7H', '5S 6D 7H', '10H 8C', 'push');
checkRound('player stops on 17', '10S 10H 7D 9C 2H', '10S 7D', '10H 9C', 'loss');
checkRound('soft 17 stands', 'AS 10H 6D 9C', 'AS 6D', '10H 9C', 'loss');
checkRound('player bust loses, dealer does not draw', '10S 2H 5D 3C KH', '10S 5D KH', '2H 3C', 'loss');
checkRound('dealer draws to 17', '10S 5H 8D 6C 4H 2D', '10S 8D', '5H 6C 4H 2D', 'win');
checkRound('dealer bust, player wins', '10S 6H 8D 10C KH', '10S 8D', '6H 10C KH', 'win');
checkRound('player blackjack wins 3:2', 'AS 10H KD 9C', 'AS KD', '10H 9C', 'win', true);
checkRound('dealer blackjack loses', '10S AH 9D KC', '10S 9D', 'AH KC', 'loss');
checkRound('both blackjack push', 'AS AH KD QC', 'AS KD', 'AH QC', 'push');
checkRound('dealer 21 with 3 cards beats 20', 'KS 5H QD 6C KH', 'KS QD', '5H 6C KH', 'loss');
checkRound('player 21 with 3 cards is not a blackjack', '5S KH 6D 7C KD', '5S 6D KD', 'KH 7C', 'win');

// ---- payouts ----
check('win pays the bet', blackjackPayout('win', false, 1000) === 1000);
check('blackjack pays 3:2', blackjackPayout('win', true, 1000) === 1500);
check('blackjack 3:2 rounds down', blackjackPayout('win', true, 5) === 7);
check('loss costs the bet', blackjackPayout('loss', false, 1000) === -1000);
check('push is 0', blackjackPayout('push', false, 1000) === 0);

// ---- random rounds keep the rules ----
$badRound = '';
for ($i = 0; $i < 3000 && $badRound === ''; $i++) {
    $r = blackjackDeal();
    $all = array_merge($r['player'], $r['dealer']);
    if (count(array_unique($all)) !== count($all)) {
        $badRound = 'a card was dealt twice';
    } elseif (count($r['player']) < 2 || count($r['dealer']) < 2) {
        $badRound = 'a hand has fewer than 2 cards';
    } elseif ($r['playerTotal'] !== blackjackTotal($r['player']) || $r['dealerTotal'] !== blackjackTotal($r['dealer'])) {
        $badRound = 'a total does not match its cards';
    } elseif (!$r['blackjack'] && !blackjackIsNatural($r['dealer']) && $r['playerTotal'] < 17) {
        $badRound = 'the player stopped below 17';
    } elseif ($r['playerTotal'] <= 21 && !blackjackIsNatural($r['player']) && !blackjackIsNatural($r['dealer']) && $r['dealerTotal'] < 17) {
        $badRound = 'the dealer stopped below 17';
    }
}
check('3000 random rounds keep the rules', $badRound === '', $badRound);

echo "\n$passed passed, $failed failed\n";
exit($failed === 0 ? 0 : 1);
