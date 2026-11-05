// TEMPORARY sample lobbies for the Poker Lobbies page (card 163). Nothing
// here comes from the server yet; card 166's api/poker/getLobbies.php will
// replace it. password is null for an open lobby; joinable false means the
// lobby is full or its game has started.

// Most players a poker lobby holds, host included
export const MAX_PLAYERS = 4

export const mockLobbies = [
  { id: 'lobby-1', host: 'HighRoller', entryCost: 100, players: 2, password: 'pair123', joinable: true },
  { id: 'lobby-2', host: 'LuckyLuke_with_a_really_long_username_that_keeps_going', entryCost: 500, players: 1, password: null, joinable: true },
  { id: 'lobby-3', host: 'DealerDan', entryCost: 1000, players: 4, password: null, joinable: false },
]
