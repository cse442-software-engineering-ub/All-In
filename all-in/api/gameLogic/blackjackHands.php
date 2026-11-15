<?php

// Blackjack rules engine (card 140). No database or HTTP here, so
// tests/blackjack/blackjackHands_test.php can include it on its own.
// blackjackGame.php loads the player's saved state, calls bjApply() with
// one action, saves the new state and moves the coins it reports.
//
// A card is its rank then its suit: "AS", "10H", "QD", "7C".
//   ranks: 2 3 4 5 6 7 8 9 10 J Q K A    suits: S H D C
//
// Table rules:
//   - 6-deck shoe, Fisher-Yates shuffled with random_int. The cut card sits
//     at 75%: once only 25% of the shoe is left, the round finishes and the
//     next deal reshuffles.
//   - Dealt player, dealer (face up), player, dealer (face down).
//   - Blackjack (an Ace and a 10-value card as the first 2 cards of the
//     original hand) pays 3:2. A win pays 1:1, a push returns the bet.
//   - Dealer up-card Ace: insurance is offered first (costs half the bet,
//     pays 2:1). A player with blackjack is offered even money instead
//     (paid 1:1 straight away).
//   - Dealer up-card Ace or 10-value: the dealer peeks. A dealer blackjack
//     ends the round at once (player blackjack against it is a push).
//   - Hit / Stand on any hand. Double on the first 2 cards of a hand (also
//     after a split): the bet doubles, exactly one card, then stand.
//   - Split two cards of the same value (10, J, Q, K all count as 10), up
//     to 4 hands. Split aces get one card each and stand; a 10 on a split
//     ace is 21, not blackjack.
//   - Late surrender as the very first decision on the original hand:
//     half the bet comes back.
//   - The player stands automatically on 21.
//   - The dealer draws to 16 and stands on all 17s (soft 17 too). If every
//     hand bust or surrendered, the dealer only turns the hole card over.
//
// Coins: every action reports 'debit' (taken from the balance now: the bet,
// a double, a split, insurance) and 'credit' (paid back now: winnings plus
// the stake). Bets are whole numbers of at least BJ_MIN_BET.

const BLACKJACK_RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const BLACKJACK_SUITS = ['S', 'H', 'D', 'C'];
const BJ_DECKS = 6;
const BJ_PENETRATION = 0.75;   // share of the shoe dealt before the cut card
const BJ_DEALER_STANDS = 17;
const BJ_MAX_HANDS = 4;
const BJ_MIN_BET = 1000;

// Thrown for a move the rules don't allow; the endpoint answers 400.
class BlackjackRuleError extends RuntimeException
{
}

// ---------- cards and totals ----------

// One 52-card deck, unshuffled.
function blackjackNewDeck(): array
{
    $deck = [];
    foreach (BLACKJACK_SUITS as $suit) {
        foreach (BLACKJACK_RANKS as $rank) {
            $deck[] = $rank . $suit;
        }
    }
    return $deck;
}

// Fisher-Yates with random_int, so the order can't be predicted.
function blackjackShuffle(array $cards): array
{
    for ($i = count($cards) - 1; $i > 0; $i--) {
        $j = random_int(0, $i);
        [$cards[$i], $cards[$j]] = [$cards[$j], $cards[$i]];
    }
    return $cards;
}

// A fresh 6-deck shoe and the number of cards left when the cut card is reached.
function bjNewShoe(): array
{
    $cards = [];
    for ($d = 0; $d < BJ_DECKS; $d++) {
        $cards = array_merge($cards, blackjackNewDeck());
    }
    $size = count($cards);
    return [
        'cards' => blackjackShuffle($cards),
        'cutAt' => $size - (int)round($size * BJ_PENETRATION),
    ];
}

// "10H" => 10, "KS" => 10, "AD" => 11 (totals turn aces into 1 as needed).
function blackjackCardValue(string $card): int
{
    $rank = substr($card, 0, -1);
    $suit = substr($card, -1);
    if (!in_array($rank, BLACKJACK_RANKS, true) || !in_array($suit, BLACKJACK_SUITS, true)) {
        throw new InvalidArgumentException("not a card: '$card'");
    }
    if ($rank === 'A') {
        return 11;
    }
    if (in_array($rank, ['J', 'Q', 'K'], true)) {
        return 10;
    }
    return (int)$rank;
}

// ['total' => best total, 'soft' => true when an ace still counts as 11].
function blackjackScore(array $hand): array
{
    $total = 0;
    $aces = 0;
    foreach ($hand as $card) {
        $value = blackjackCardValue($card);
        $total += $value;
        if ($value === 11) {
            $aces++;
        }
    }
    while ($total > 21 && $aces > 0) {
        $total -= 10;
        $aces--;
    }
    return ['total' => $total, 'soft' => $aces > 0];
}

function blackjackTotal(array $hand): int
{
    return blackjackScore($hand)['total'];
}

// 21 with exactly 2 cards.
function blackjackIsNatural(array $hand): bool
{
    return count($hand) === 2 && blackjackTotal($hand) === 21;
}

function bjIsAce(string $card): bool
{
    return substr($card, 0, -1) === 'A';
}

// ---------- state ----------

// The saved state for a player who has never played: no shoe yet, no round.
function bjEmptyState(): array
{
    return ['shoe' => [], 'cutAt' => 0, 'needsShuffle' => true, 'round' => null];
}

function bjRoundActive(array $state): bool
{
    return $state['round'] !== null && $state['round']['phase'] !== 'over';
}

// Takes the top card of the shoe. A shoe never runs out mid-round (the cut
// card leaves 78 cards), but a fresh deck is shuffled in just in case.
function bjDraw(array &$state): string
{
    if (count($state['shoe']) === 0) {
        $state['shoe'] = blackjackShuffle(blackjackNewDeck());
        $state['needsShuffle'] = true;
    }
    return array_shift($state['shoe']);
}

function bjNewHand(array $cards, int $bet, bool $fromSplit = false, bool $splitAces = false): array
{
    return [
        'cards' => $cards,
        'bet' => $bet,
        'doubled' => false,
        'fromSplit' => $fromSplit,
        'splitAces' => $splitAces,
        'status' => 'playing',    // playing | stood | bust | surrendered | blackjack
        'result' => '',           // '' until settled, then win | blackjack | push | lose | bust | surrender
        'payout' => 0,            // coins paid back for this hand (stake included)
    ];
}

// ---------- legal actions ----------

// What the player may do right now, in a fixed order.
function bjLegalActions(array $state, int $balance): array
{
    $round = $state['round'];
    if (!bjRoundActive($state)) {
        return $balance >= BJ_MIN_BET ? ['deal'] : [];
    }

    if ($round['phase'] === 'insurance') {
        $player = $round['hands'][0]['cards'];
        if (blackjackIsNatural($player)) {
            return ['even_money', 'no_insurance'];
        }
        $actions = [];
        if ($balance >= intdiv($round['bet'], 2)) {
            $actions[] = 'insurance';
        }
        $actions[] = 'no_insurance';
        return $actions;
    }

    // phase 'player'
    $hand = $round['hands'][$round['active']];
    $actions = ['hit', 'stand'];
    $twoCards = count($hand['cards']) === 2;

    if ($twoCards && !$hand['splitAces'] && $balance >= $hand['bet']) {
        $actions[] = 'double';
    }
    if (
        $twoCards
        && !$hand['splitAces']
        && blackjackCardValue($hand['cards'][0]) === blackjackCardValue($hand['cards'][1])
        && count($round['hands']) < BJ_MAX_HANDS
        && $balance >= $round['bet']
    ) {
        $actions[] = 'split';
    }
    if ($twoCards && count($round['hands']) === 1 && $round['decisions'] === 0) {
        $actions[] = 'surrender';
    }
    return $actions;
}

// ---------- the one entry point ----------

// Applies one action. $args may hold 'bet' (deal). $balance is the player's
// balance before this action.
// Returns ['state' => new state, 'debit' => int, 'credit' => int, 'shuffled' => bool].
// Throws BlackjackRuleError for a move that isn't allowed now.
function bjApply(array $state, string $action, array $args, int $balance): array
{
    $legal = bjLegalActions($state, $balance);

    if ($action === 'deal') {
        if (bjRoundActive($state)) {
            throw new BlackjackRuleError('round in progress');
        }
        $bet = $args['bet'] ?? null;
        if (!is_int($bet) || $bet < BJ_MIN_BET) {
            throw new BlackjackRuleError('invalid bet: must be a whole number of at least ' . BJ_MIN_BET);
        }
        if ($bet > $balance) {
            throw new BlackjackRuleError('insufficient funds');
        }
        return bjDeal($state, $bet);
    }

    if (!bjRoundActive($state)) {
        throw new BlackjackRuleError('no round in progress');
    }
    if (!in_array($action, $legal, true)) {
        if (in_array($action, ['insurance', 'double', 'split'], true) && bjActionKnown($state, $action)) {
            throw new BlackjackRuleError('insufficient funds');
        }
        throw new BlackjackRuleError('action not allowed');
    }

    $out = ['state' => $state, 'debit' => 0, 'credit' => 0, 'shuffled' => false];
    $s = &$out['state'];
    $round = &$s['round'];

    switch ($action) {
        case 'insurance':
            $cost = intdiv($round['bet'], 2);
            $round['insurance'] = $cost;
            $out['debit'] += $cost;
            bjAfterInsurance($s, $out);
            break;

        case 'no_insurance':
            bjAfterInsurance($s, $out);
            break;

        case 'even_money':
            // paid 1:1 now, whatever the dealer has
            $hand = &$round['hands'][0];
            $hand['status'] = 'stood';
            $hand['result'] = 'win';
            $hand['payout'] = $hand['bet'] * 2;
            unset($hand);
            $out['credit'] += $round['bet'] * 2;
            $round['evenMoney'] = true;
            bjFinish($s);
            break;

        case 'hit':
            $round['decisions']++;
            $hand = &$round['hands'][$round['active']];
            $hand['cards'][] = bjDraw($s);
            $total = blackjackTotal($hand['cards']);
            if ($total > 21) {
                $hand['status'] = 'bust';
            } elseif ($total === 21) {
                $hand['status'] = 'stood';
            }
            $done = $hand['status'] !== 'playing';
            unset($hand);
            if ($done) {
                bjNextHand($s, $out);
            }
            break;

        case 'stand':
            $round['decisions']++;
            $round['hands'][$round['active']]['status'] = 'stood';
            bjNextHand($s, $out);
            break;

        case 'double':
            $round['decisions']++;
            $hand = &$round['hands'][$round['active']];
            $out['debit'] += $hand['bet'];
            $hand['bet'] *= 2;
            $hand['doubled'] = true;
            $hand['cards'][] = bjDraw($s);
            $hand['status'] = blackjackTotal($hand['cards']) > 21 ? 'bust' : 'stood';
            unset($hand);
            bjNextHand($s, $out);
            break;

        case 'split':
            $round['decisions']++;
            $i = $round['active'];
            $first = $round['hands'][$i]['cards'][0];
            $second = $round['hands'][$i]['cards'][1];
            $aces = bjIsAce($first);
            $out['debit'] += $round['bet'];
            $left = bjNewHand([$first], $round['bet'], true, $aces);
            $right = bjNewHand([$second], $round['bet'], true, $aces);
            array_splice($round['hands'], $i, 1, [$left, $right]);
            // the left hand gets its second card now, the right one when its turn comes
            bjStartHand($s, $out, $i);
            break;

        case 'surrender':
            $round['decisions']++;
            $hand = &$round['hands'][0];
            $hand['status'] = 'surrendered';
            $hand['result'] = 'surrender';
            $hand['payout'] = intdiv($hand['bet'], 2);
            $out['credit'] += $hand['payout'];
            unset($hand);
            bjNextHand($s, $out);
            break;
    }

    unset($round, $s);
    return $out;
}

// True when $action exists in this phase but the balance is too low for it.
function bjActionKnown(array $state, string $action): bool
{
    $rich = bjLegalActions($state, PHP_INT_MAX);
    return in_array($action, $rich, true);
}

// ---------- round flow ----------

function bjDeal(array $state, int $bet): array
{
    $shuffled = false;
    if ($state['needsShuffle'] || count($state['shoe']) <= $state['cutAt']) {
        $shoe = bjNewShoe();
        $state['shoe'] = $shoe['cards'];
        $state['cutAt'] = $shoe['cutAt'];
        $state['needsShuffle'] = false;
        $shuffled = true;
    }

    $p1 = bjDraw($state);
    $d1 = bjDraw($state);
    $p2 = bjDraw($state);
    $d2 = bjDraw($state);

    $state['round'] = [
        'phase' => 'player',
        'bet' => $bet,
        'hands' => [bjNewHand([$p1, $p2], $bet)],
        'active' => 0,
        'dealer' => [$d1, $d2],
        'insurance' => 0,
        'insuranceResult' => '',   // '' | won | lost
        'evenMoney' => false,
        'decisions' => 0,
    ];

    $out = ['state' => $state, 'debit' => $bet, 'credit' => 0, 'shuffled' => $shuffled];

    if (bjIsAce($d1)) {
        $out['state']['round']['phase'] = 'insurance';
    } else {
        bjAfterInsurance($out['state'], $out);
    }
    return $out;
}

// After the insurance question (or straight after the deal): the dealer
// peeks, then a player blackjack is paid, otherwise the player's turn starts.
function bjAfterInsurance(array &$s, array &$out): void
{
    $round = &$s['round'];
    $round['phase'] = 'player';
    $up = $round['dealer'][0];
    $dealerNatural = blackjackIsNatural($round['dealer']);
    $peeks = bjIsAce($up) || blackjackCardValue($up) === 10;

    if ($round['insurance'] > 0) {
        if ($dealerNatural) {
            $round['insuranceResult'] = 'won';
            $out['credit'] += $round['insurance'] * 3;   // 2:1 plus the stake
        } else {
            $round['insuranceResult'] = 'lost';
        }
    }

    $hand = &$round['hands'][0];
    $playerNatural = blackjackIsNatural($hand['cards']);

    if ($peeks && $dealerNatural) {
        if ($playerNatural) {
            $hand['status'] = 'blackjack';
            $hand['result'] = 'push';
            $hand['payout'] = $hand['bet'];
            $out['credit'] += $hand['bet'];
        } else {
            $hand['status'] = 'stood';
            $hand['result'] = 'lose';
        }
        unset($hand, $round);
        bjFinish($s);
        return;
    }

    if ($playerNatural) {
        $hand['status'] = 'blackjack';
        $hand['result'] = 'blackjack';
        $hand['payout'] = $hand['bet'] + intdiv($hand['bet'] * 3, 2);
        $out['credit'] += $hand['payout'];
        unset($hand, $round);
        bjFinish($s);
        return;
    }
    unset($hand, $round);
}

// Gives hand $i its second card if it came from a split, and stands it
// straight away when it can't be played (split aces, or 21).
function bjStartHand(array &$s, array &$out, int $i): void
{
    $round = &$s['round'];
    $round['active'] = $i;
    $hand = &$round['hands'][$i];
    if (count($hand['cards']) === 1) {
        $hand['cards'][] = bjDraw($s);
    }
    $done = $hand['splitAces'] || blackjackTotal($hand['cards']) === 21;
    if ($done) {
        $hand['status'] = 'stood';
    }
    unset($hand, $round);
    if ($done) {
        bjNextHand($s, $out);
    }
}

// Moves to the next unfinished hand, or to the dealer when all are done.
function bjNextHand(array &$s, array &$out): void
{
    $round = &$s['round'];
    $count = count($round['hands']);
    for ($i = 0; $i < $count; $i++) {
        if ($round['hands'][$i]['status'] === 'playing') {
            unset($round);
            bjStartHand($s, $out, $i);
            return;
        }
    }
    unset($round);
    bjDealerAndSettle($s, $out);
}

function bjDealerAndSettle(array &$s, array &$out): void
{
    $round = &$s['round'];

    $live = false;
    foreach ($round['hands'] as $hand) {
        if ($hand['status'] === 'stood') {
            $live = true;
        }
    }
    // dealer draws to 16, stands on every 17 (blackjackTotal counts a soft 17 as 17)
    if ($live) {
        while (blackjackTotal($round['dealer']) < BJ_DEALER_STANDS) {
            $round['dealer'][] = bjDraw($s);
        }
    }
    $dealerTotal = blackjackTotal($round['dealer']);

    foreach ($round['hands'] as &$hand) {
        if ($hand['status'] === 'bust') {
            $hand['result'] = 'bust';
            continue;
        }
        if ($hand['status'] !== 'stood') {
            continue;   // surrendered: settled already
        }
        $total = blackjackTotal($hand['cards']);
        if ($dealerTotal > 21 || $total > $dealerTotal) {
            $hand['result'] = 'win';
            $hand['payout'] = $hand['bet'] * 2;
        } elseif ($total === $dealerTotal) {
            $hand['result'] = 'push';
            $hand['payout'] = $hand['bet'];
        } else {
            $hand['result'] = 'lose';
        }
        $out['credit'] += $hand['payout'];
    }
    unset($hand, $round);
    bjFinish($s);
}

// Ends the round and decides whether the next deal reshuffles.
function bjFinish(array &$s): void
{
    $s['round']['phase'] = 'over';
    if (count($s['shoe']) <= $s['cutAt']) {
        $s['needsShuffle'] = true;
    }
}

// ---------- what the browser sees ----------

// The round as the page should draw it. The hole card is "??" until the
// round is over, and the dealer total only counts the cards shown.
function bjPublicView(array $state, int $balance): array
{
    $round = $state['round'];
    $view = [
        'phase' => $round === null ? 'betting' : $round['phase'],
        'bet' => $round['bet'] ?? 0,
        'hands' => [],
        'activeHand' => $round['active'] ?? 0,
        'dealer' => ['cards' => [], 'total' => 0, 'soft' => false, 'blackjack' => false],
        'insurance' => ['stake' => $round['insurance'] ?? 0, 'result' => $round['insuranceResult'] ?? ''],
        'actions' => bjLegalActions($state, $balance),
        'net' => 0,
        'shoe' => [
            'cardsLeft' => count($state['shoe']),
            'reshuffleNext' => $state['needsShuffle'] || count($state['shoe']) <= $state['cutAt'],
        ],
    ];
    if ($round === null) {
        return $view;
    }

    $over = $round['phase'] === 'over';
    $staked = 0;
    $paid = 0;
    foreach ($round['hands'] as $hand) {
        $score = blackjackScore($hand['cards']);
        $view['hands'][] = [
            'cards' => $hand['cards'],
            'total' => $score['total'],
            'soft' => $score['soft'] && $score['total'] < 21,
            'bet' => $hand['bet'],
            'doubled' => $hand['doubled'],
            'fromSplit' => $hand['fromSplit'],
            'status' => $hand['status'],
            'result' => $hand['result'],
            'net' => $hand['result'] === '' ? 0 : $hand['payout'] - $hand['bet'],
        ];
        $staked += $hand['bet'];
        $paid += $hand['payout'];
    }

    $dealerShown = $over ? $round['dealer'] : [$round['dealer'][0]];
    $dealerScore = blackjackScore($dealerShown);
    $view['dealer'] = [
        'cards' => $over ? $round['dealer'] : [$round['dealer'][0], '??'],
        'total' => $dealerScore['total'],
        'soft' => $dealerScore['soft'] && $dealerScore['total'] < 21,
        'blackjack' => $over && blackjackIsNatural($round['dealer']),
    ];

    if ($over) {
        $insuranceBack = $round['insuranceResult'] === 'won' ? $round['insurance'] * 3 : 0;
        $view['net'] = $paid + $insuranceBack - $staked - $round['insurance'];
    }
    return $view;
}

// Coins put on the table this round (bets, doubles, splits, insurance);
// gameHistory records this as the bet.
function bjRoundStake(array $round): int
{
    $staked = $round['insurance'];
    foreach ($round['hands'] as $hand) {
        $staked += $hand['bet'];
    }
    return $staked;
}
