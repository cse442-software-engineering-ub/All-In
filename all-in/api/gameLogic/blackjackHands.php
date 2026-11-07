<?php

// Blackjack deck, hand totals and one automatic round (card 149). No database
// or HTTP here, so tests/blackjack/blackjackHands_test.php can include it on
// its own.
//
// A card is its rank then its suit: "AS", "10H", "QD", "7C".
//   ranks: 2 3 4 5 6 7 8 9 10 J Q K A    suits: S H D C
//
// One round, with no choices for the player:
//   - Cards are dealt player, dealer, player, dealer from one shuffled deck.
//   - A blackjack is 21 with the first 2 cards. If either side has one,
//     nobody draws: both is a push, the player's alone wins 3:2, the
//     dealer's alone is a loss.
//   - Otherwise the player draws until 17 or more, then the dealer does the
//     same (standing on every 17), unless the player has already bust.
//   - Over 21 is a bust and loses. Otherwise the higher total wins, and equal
//     totals are a push.

const BLACKJACK_RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const BLACKJACK_SUITS = ['S', 'H', 'D', 'C'];
const BLACKJACK_STAND_ON = 17;

// All 52 cards, unshuffled.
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
function blackjackShuffle(array $deck): array
{
    for ($i = count($deck) - 1; $i > 0; $i--) {
        $j = random_int(0, $i);
        [$deck[$i], $deck[$j]] = [$deck[$j], $deck[$i]];
    }
    return $deck;
}

// "10H" => 10, "KS" => 10, "AD" => 11 (hand totals turn aces into 1 as needed).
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

// Best total of a hand: aces count 11 unless that would go over 21.
function blackjackTotal(array $hand): int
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
    return $total;
}

// 21 with exactly the first 2 cards.
function blackjackIsNatural(array $hand): bool
{
    return count($hand) === 2 && blackjackTotal($hand) === 21;
}

// Plays one round from the top of $deck (see the rules at the top).
// Returns ['player' => cards, 'dealer' => cards, 'playerTotal' => int,
//          'dealerTotal' => int, 'blackjack' => bool, 'result' => 'win'|'loss'|'push'],
// where blackjack is true when the player won with a natural.
function blackjackPlayRound(array $deck): array
{
    $deck = array_values($deck);
    $player = [$deck[0], $deck[2]];
    $dealer = [$deck[1], $deck[3]];
    $next = 4;

    $playerNatural = blackjackIsNatural($player);
    $dealerNatural = blackjackIsNatural($dealer);

    if (!$playerNatural && !$dealerNatural) {
        while (blackjackTotal($player) < BLACKJACK_STAND_ON) {
            $player[] = $deck[$next++];
        }
        if (blackjackTotal($player) <= 21) {
            while (blackjackTotal($dealer) < BLACKJACK_STAND_ON) {
                $dealer[] = $deck[$next++];
            }
        }
    }

    $playerTotal = blackjackTotal($player);
    $dealerTotal = blackjackTotal($dealer);

    if ($playerNatural || $dealerNatural) {
        $result = $playerNatural && $dealerNatural ? 'push' : ($playerNatural ? 'win' : 'loss');
    } elseif ($playerTotal > 21) {
        $result = 'loss';
    } elseif ($dealerTotal > 21 || $playerTotal > $dealerTotal) {
        $result = 'win';
    } elseif ($playerTotal < $dealerTotal) {
        $result = 'loss';
    } else {
        $result = 'push';
    }

    return [
        'player' => $player,
        'dealer' => $dealer,
        'playerTotal' => $playerTotal,
        'dealerTotal' => $dealerTotal,
        'blackjack' => $playerNatural && !$dealerNatural,
        'result' => $result,
    ];
}

// One round from a freshly shuffled deck.
function blackjackDeal(): array
{
    return blackjackPlayRound(blackjackShuffle(blackjackNewDeck()));
}

// Chips won (+) or lost (-): a win pays the bet, a blackjack pays 3:2
// (rounded down), a loss costs the bet and a push is 0.
function blackjackPayout(string $result, bool $blackjack, int $betAmount): int
{
    if ($result === 'win') {
        return $blackjack ? intdiv($betAmount * 3, 2) : $betAmount;
    }
    return $result === 'loss' ? -$betAmount : 0;
}
