<?php

// Roulette rules (card 176): the wheel, the bets and what they pay.
// No database here; rouletteGame.php uses these to settle a bet.
//
// The wheel has 37 numbers, 0 to 36. 0 is green; the numbers below are red
// and the rest are black. Every bet except a single number loses on 0.

const ROULETTE_RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
const ROULETTE_BET_TYPES = ['red', 'black', 'odd', 'even', 'low', 'high', 'number'];

// The server always picks the number, never the browser
function rouletteSpin(): int
{
    return random_int(0, 36);
}

function rouletteColor(int $number): string
{
    if ($number === 0) {
        return 'green';
    }
    return in_array($number, ROULETTE_RED, true) ? 'red' : 'black';
}

// Whether a bet wins when the ball lands on $number.
// $betNumber is only used by the 'number' bet.
function rouletteWins(string $betType, ?int $betNumber, int $number): bool
{
    return match ($betType) {
        'red', 'black' => rouletteColor($number) === $betType,
        'odd' => $number % 2 === 1,
        'even' => $number !== 0 && $number % 2 === 0,
        'low' => $number >= 1 && $number <= 18,
        'high' => $number >= 19,
        'number' => $number === $betNumber,
    };
}

// How many times the bet a win pays: 35 to 1 for one number, 1 to 1 otherwise
function roulettePayout(string $betType): int
{
    return $betType === 'number' ? 35 : 1;
}
