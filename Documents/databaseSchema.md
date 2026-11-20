# Database
The database used for this project is "cse442_2026_fall_team_ae_db"<br/>
The tables are created by `all-in/api/dbinit.php`, and the files in `all-in/api/migrations/` add the columns that came later to a database made before them.<br/>
All times are stored as text in New York time, in PHP's 'Y-m-d H:i:s' format (e.g. 2026-11-17 14:05:00).<br/>

# Tables

## userAuth<br/>

This table is used for all authentication purposes such as logging in, registering an account, resetting a password, and accessing sensitive user data, such as email and user ID.<br/>

| Name | Type | Description|
|------|------|------------|
| email | VARCHAR(100) PRIMARY KEY | The user's email for their account; emails are unique to users so this serves as the primary key |
| passwordHash | CHAR(60) | bcrypt hash of the user's password (register.php, endPasswordReset.php and changePassword.php) |
| uid | CHAR(36) | user ID, a uuid4 string generated during registration; the primary key of userData |
| authToken | VARCHAR(64) | sha256 hash of the login token login.php gives the browser (a uuid4 string). Set on each login; cleared ("") when the password is changed (changePassword.php), which ends that login |
| authExpire | VARCHAR(19) | when the current authToken expires: 6 hours after logging in |
| resetToken | VARCHAR(64) | sha256 hash of the password reset token sent by email (initPasswordReset.php); cleared ("") once used |
| resetExpire | VARCHAR(19) | when the current reset token expires: 15 minutes after it is sent |


## userData<br/>

This table holds non-sensitive user data, such as a user's balance, level, friends and settings.<br/>
To access a row, a user's uid must first be taken from the userAuth table (by its authToken).<br/>

| Name | Type | Description|
|------|------|------------|
| uid | CHAR(36) PRIMARY KEY | user ID, generated during account creation |
| balance | INT | account balance in chips; new accounts start with 2500. The games refuse a win that would go past 2147483647, the largest INT ("balance limit reached") |
| lifetimeGains | INT | the total chips gained by a user, ignoring losses (game winnings and Daily Bonus Wheel prizes); new accounts start with 0. Used to calculate the level |
| username | VARCHAR(100) | unique username; new accounts get the email's part before the @ plus the first 5 characters of the uid |
| collectables | JSON | list of the collectible IDs (1 to 6) the user has unlocked, e.g. [1, 3]; new accounts start with [] (see JSON formats below) |
| title | VARCHAR(250) | user title; "" for a new account (shown as "Rookie") |
| avatar | VARCHAR(250) | path of the user's avatar image, from api/avatars.json (e.g. avatars/lucky_cat.png); "" or NULL means the default avatar |
| settings | JSON | {"masterVolume": 0-100, "soundEffects": true/false}; NULL until first saved (see JSON formats below). Added to older databases by migrations/add_settings_to_userData.sql |
| gameHistory | JSON | wins, losses, net and recent plays for each game (see JSON formats below); NULL until the first play |
| friends | JSON | list of the uids of the user's friends; a friendship is on both players' rows. NULL means no friends |
| friendRequests | JSON | list of the uids of players waiting for this user to accept them (stored on the receiver's row only). NULL means none |
| lastDailySpin | DATE | New York date of the user's last Daily Bonus Wheel spin (e.g. 2026-10-26), NULL if never spun; the wheel unlocks again once the New York date is later. Added by migrations/add_daily_bonus_to_userData.sql (card 129); not in dbinit.php, so run the migration on a new database too |
| lastDailyWin | INT | chips won by that spin (10000 to 50000), NULL if never spun; lets the Home page show today's win after a reload (card 129). Added by the same migration |


## playerLobbies<br/>

This table is used for everything involved with creating, joining and playing poker. One row per lobby; it is deleted when the lobby ends.<br/>

| Name | Type | Description|
|------|------|------------|
| host_id | CHAR(36) PRIMARY KEY | uid of the lobby's host, so a player can host only one lobby at a time |
| lobby_id | CHAR(36) | uuid4 string identifying the lobby |
| entry_cost | INT | the chips needed to join the lobby, at least 100; the winner of a game gets everyone else's entry cost |
| lobby_name | VARCHAR(1000) | the lobby name, "(host's username)'s lobby" |
| lobby_password | VARCHAR(64) | sha256 hash of the lobby's password for a Closed lobby; "" for an Open lobby (no password) |
| in_waiting_room | BOOLEAN | true while the lobby is in the waiting room (joinable); false while a game is being played |
| max_size | INT | the most players the lobby holds, including the host (5) |
| lobby_members | JSON | the players in the lobby: {player_id: {"uid": string, "username": string}, ...}. player_id is a uuid4 string made when the player creates or joins the lobby. MySQL re-sorts the keys of a JSON object, so the order is not the order players joined in |
| heartbeat_timestamps | JSON | when each player's game page last checked in: {player_id: "Y-m-d H:i:s", ...}; updated by getGameState.php, and used to find players who left |
| chat | JSON | the lobby's chat, oldest first: [{"contents": string, "author": username, "timestamp": "Y-m-d H:i:s"}, ...]; only the newest 50 messages are kept |
| game_state | JSON | [] in the waiting room before the first game; the game in progress while one is played; {"last_winner": username, ...} once a game has ended (see JSON formats below) |
| invites | JSON | the uids of the players the host invited (card 206): ["uid", ...]; NULL means none. A player leaves the list when they accept or turn the invite down (respondInvite.php) |

## direct_msgs<br/>

This table will store direct messages between users that are friends

| Name | Type | Description|
|------|------|------------|
| id | CHAR(72) | A string derived from sorting then concatenating both users UIDs |
| messages | JSON | A list containing the last 1,000 messages, each message will be stored as {"author": [username], "timestamp": [timestamp in format "Y-m-d H:i:s"], "content": [message text]}. content will be limited to 250 characters.

## blackjackRounds<br/>

This table keeps each player's blackjack table between requests (card 140). One row per player who has played blackjack.<br/>

| Name | Type | Description|
|------|------|------------|
| uid | CHAR(36) PRIMARY KEY | the player's uid (userData.uid) |
| state | JSON NOT NULL | the player's shoe and round in progress, as saved by api/gameLogic/blackjackGame.php using api/gameLogic/blackjackHands.php: {"shoe": [cards], "cutAt": number, "needsShuffle": true/false, "round": null or the round in progress}. A card is its rank then its suit, e.g. "AS", "10H", "QD" |


# JSON formats

## userData.collectables
A list of collectible IDs, e.g. `[1, 4]`. The IDs are 1 Sports Medal, 2 Gold Medal, 3 Ring, 4 Military Medal, 5 Crown, 6 Gem. A game adds an ID when the player unlocks it (e.g. winning Coin Flip unlocks 1); an ID is never added twice.

## userData.settings
```json
{"masterVolume": 100, "soundEffects": true}
```
masterVolume is a whole number from 0 to 100 (the Settings page saves 100 for on and 0 for off); soundEffects is true or false. saveSettings.php refuses any other values and stores only these two keys. NULL means the defaults above.

## userData.gameHistory
One entry per game, the same shape getGameStats.php reports (card 114):
```json
{
  "coinFlip": {"wins": 3, "losses": 2, "net": 10,
               "history": [{"betAmount": 10, "balanceChange": 10, "playedAt": "2026-10-01 10:06:00"}]},
  "slots": {"wins": 0, "losses": 0, "net": 0, "history": []},
  "roulette": {...},
  "blackjack": {...}
}
```
A play is a win when balanceChange is above 0, otherwise a loss. wins, losses and net count every play; history keeps the newest 50 plays, newest first. coinFlip and slots are always present once anything is saved; roulette and blackjack appear after their first play. Rows saved before card 114 hold card 113's flat list of {"game", "betAmount", "balanceChange", "playedAt"}; it is converted the next time the player plays.

## userData.friends and userData.friendRequests
Both are lists of uids, e.g. `["<uid>", "<uid>"]`; NULL means an empty list. The friends endpoints (api/friends/) change them inside a transaction that locks both players' rows:
- sending a request adds the sender's uid to the receiver's friendRequests (refused if they are already friends or the request is already there)
- accepting adds each player to the other's friends and removes the request in both directions
- declining removes only that one request from the decliner's friendRequests
- removing a friend takes each player out of the other's friends

The endpoints send usernames to the browser, not uids.

## playerLobbies.game_state
While a game is played it holds the whole game, started by startGame.php and updated by makeMove.php and getGameState.php. The keys:
- "order": {player_id: player, ...} in seating order, where each player is {"id", "folded", "hand" (their 2 cards), "my_curr_bet", "balance" (chips at the table, starting at 1000), "made_move", "title", "avatar", "lifetimeGains", "abandoned"}
- "balances": {player_id: chips at the table, ...}
- "active": the player_ids still in the game
- "deck", "shown_cards" (the cards on the table), "pot", "curr_bet"
- "small_blind_pos", "small_blind_val" (starts at 4), "current_player", "current_moved", "hand_state", "start_new_hand", "last_hand_winner", "showdown"
- "curr_timestamp": when the current player's turn started, for the turn timer

When the game ends the lobby goes back to the waiting room (in_waiting_room true) and game_state becomes {"last_winner": username}, which the waiting room shows.



# Migrations

Run these on a database made before the column was added (phpMyAdmin, SQL tab):

| File | What it adds |
|------|--------------|
| all-in/api/migrations/add_settings_to_userData.sql | userData.settings (JSON NULL) |
| all-in/api/migrations/add_daily_bonus_to_userData.sql | userData.lastDailySpin (DATE NULL) and userData.lastDailyWin (INT NULL) |
| all-in/api/migrations/add_invites_to_playerLobbies.sql | playerLobbies.invites (JSON NULL) |

