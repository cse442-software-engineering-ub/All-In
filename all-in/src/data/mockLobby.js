// TEMPORARY sample lobby for the Lobby page (card 164). Nothing here comes
// from the server yet; card 166's endpoints (api/poker/createLobby.php and
// joinLobby.php) will replace it.

// Most players a poker lobby holds, host included
export const MAX_PLAYERS = 4

// The lobby you created or joined: host HighRoller, 2 of 4 players
export const mockLobby = {
  host: 'HighRoller',
  entryCost: 100,
  players: [
    { username: 'HighRoller', avatar: 'avatars/crown.png', level: 9 },
    { username: 'LuckyLuna', avatar: 'avatars/lucky_cat.png', level: 4 },
  ],
}
