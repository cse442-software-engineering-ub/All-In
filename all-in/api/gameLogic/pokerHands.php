<?php

// Poker deck, deal and hand ranking (card 149). No database or HTTP here, so
// tests/poker/rankHands_test.php can include it on its own.
//
// A card is its rank then its suit: "AS", "10H", "QD", "7C".
//   ranks: 2 3 4 5 6 7 8 9 10 J Q K A    suits: S H D C
//
// Hands are compared by category first, then by the card values that break
// ties, in order. Suits never break a tie, so two equal hands are a push.
// A-2-3-4-5 is the lowest straight (its high card is the 5). Royal Flush is
// its own name, but it is just the highest Straight Flush.

const POKER_RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const POKER_SUITS = ['S', 'H', 'D', 'C'];
const POKER_HAND_SIZE = 5;

// category number => name, lowest first
const POKER_HAND_NAMES = [
    'High Card',
    'One Pair',
    'Two Pair',
    'Three of a Kind',
    'Straight',
    'Flush',
    'Full House',
    'Four of a Kind',
    'Straight Flush',
    'Royal Flush',
];

// All 52 cards, unshuffled.
function pokerNewDeck(): array
{
    $deck = [];
    foreach (POKER_SUITS as $suit) {
        foreach (POKER_RANKS as $rank) {
            $deck[] = $rank . $suit;
        }
    }
    return $deck;
}

// Fisher-Yates with random_int, so the order can't be predicted.
function pokerShuffle(array $deck): array
{
    for ($i = count($deck) - 1; $i > 0; $i--) {
        $j = random_int(0, $i);
        [$deck[$i], $deck[$j]] = [$deck[$j], $deck[$i]];
    }
    return $deck;
}

// One shuffled deck: the first 5 cards are the player's, the next 5 the
// dealer's, so all 10 are different.
function pokerDeal(): array
{
    $deck = pokerShuffle(pokerNewDeck());
    return [
        'player' => array_slice($deck, 0, POKER_HAND_SIZE),
        'dealer' => array_slice($deck, POKER_HAND_SIZE, POKER_HAND_SIZE),
    ];
}

// "10H" => [10, 'H']; J, Q, K, A are 11 to 14.
function pokerParseCard(string $card): array
{
    $rank = substr($card, 0, -1);
    $suit = substr($card, -1);
    $value = array_search($rank, POKER_RANKS, true);
    if ($value === false || !in_array($suit, POKER_SUITS, true)) {
        throw new InvalidArgumentException("not a card: '$card'");
    }
    return [$value + 2, $suit];
}

// Ranks one 5-card hand.
// Returns ['category' => 0-9, 'name' => 'Two Pair', 'tiebreak' => [values]],
// where tiebreak lists the values to compare, most important first.
// Throws InvalidArgumentException unless it is 5 different real cards.
function pokerEvaluate(array $hand): array
{
    if (count($hand) !== POKER_HAND_SIZE || count(array_unique($hand)) !== POKER_HAND_SIZE) {
        throw new InvalidArgumentException('a hand must be 5 different cards');
    }

    $values = [];
    $suits = [];
    foreach ($hand as $card) {
        if (!is_string($card)) {
            throw new InvalidArgumentException('a card must be a string');
        }
        [$value, $suit] = pokerParseCard($card);
        $values[] = $value;
        $suits[] = $suit;
    }

    // value => how many times it appears, biggest group first, then highest value
    $counts = array_count_values($values);
    uksort($counts, function ($a, $b) use ($counts) {
        return [$counts[$b], $b] <=> [$counts[$a], $a];
    });
    $groupValues = array_keys($counts);
    $groupSizes = array_values($counts);

    $isFlush = count(array_unique($suits)) === 1;

    $straightHigh = null;
    if (count($counts) === POKER_HAND_SIZE) {
        $sorted = $values;
        rsort($sorted);
        if ($sorted[0] - $sorted[4] === 4) {
            $straightHigh = $sorted[0];
        } elseif ($sorted === [14, 5, 4, 3, 2]) {
            $straightHigh = 5; // A-2-3-4-5: the ace counts low
        }
    }

    if ($straightHigh !== null && $isFlush) {
        $category = $straightHigh === 14 ? 9 : 8;
        $tiebreak = [$straightHigh];
    } elseif ($groupSizes[0] === 4) {
        $category = 7;
        $tiebreak = $groupValues;
    } elseif ($groupSizes === [3, 2]) {
        $category = 6;
        $tiebreak = $groupValues;
    } elseif ($isFlush) {
        $category = 5;
        $tiebreak = $groupValues; // all different, highest first
    } elseif ($straightHigh !== null) {
        $category = 4;
        $tiebreak = [$straightHigh];
    } elseif ($groupSizes[0] === 3) {
        $category = 3;
        $tiebreak = $groupValues;
    } elseif ($groupSizes === [2, 2, 1]) {
        $category = 2;
        $tiebreak = $groupValues; // high pair, low pair, kicker
    } elseif ($groupSizes[0] === 2) {
        $category = 1;
        $tiebreak = $groupValues; // pair, then kickers highest first
    } else {
        $category = 0;
        $tiebreak = $groupValues;
    }

    return ['category' => $category, 'name' => POKER_HAND_NAMES[$category], 'tiebreak' => $tiebreak];
}

// 'win', 'loss' or 'push' for the player.
function pokerShowdown(array $playerHand, array $dealerHand): string
{
    $player = pokerEvaluate($playerHand);
    $dealer = pokerEvaluate($dealerHand);
    $cmp = [$player['category'], $player['tiebreak']] <=> [$dealer['category'], $dealer['tiebreak']];
    return $cmp > 0 ? 'win' : ($cmp < 0 ? 'loss' : 'push');
}
