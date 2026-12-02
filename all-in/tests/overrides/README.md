# Chrome Local Override fixtures

Replies that front-end task tests paste into Chrome's Local Overrides
(DevTools → Network → right-click a request → Override content), so a page
can be shown any server answer without touching the database.

Each task card names the file its test uses.

| File | Stands in for | Used by |
|---|---|---|
| `profile_full.json` | `api/profile/profile.php`: a player with a title, avatar and collectables | card 123 |
| `profile_blank.json` | `profile.php`: a new player (title and avatar are `""`) | card 123 |
| `profile_null.json` | `profile.php`: title and avatar are `null` | card 123 |
| `profile_long_name.json` | `profile.php`: a 100-character username | card 123 |
| `profile_error.json` | `profile.php`: a server error | cards 123, 92 |
| `profile_logged_out.json` | `profile.php`: an expired or missing login | cards 123, 92 |
| `profile_not_json.txt` | `profile.php`: a reply that isn't JSON | cards 123, 92 |
| `set_avatar_not_json.txt` | `setAvatar.php`: a reply that isn't JSON | card 143 |
| `home_null_gains.json` | `profile.php`: `lifetimeGains` is `null` (Home shows Level 1) | card 92 |
| `coinflip_win.json` | `api/gameLogic/coinFlipGame.php`: a 1000-coin win | card 83 |
| `coinflip_loss.json` | `coinFlipGame.php`: a 1000-coin loss | card 83 |
| `coinflip_insufficient.json` | `coinFlipGame.php`: the bet is more than the balance | card 83 |
| `coinflip_not_json.txt` | `coinFlipGame.php`: a reply that isn't JSON | card 83 |
| `slots_insufficient.json` | `api/slotsGame.php`: the bet is more than the balance | card 117 |
| `balance_zero.json` | `api/getBalance.php`: a balance of 0 | cards 70, 148 |
| `balance_error.json` | `getBalance.php`: a server error | card 70 |
| `balance_not_json.txt` | `getBalance.php`: a reply that isn't JSON | card 70 |
| `balance_huge.json` | `getBalance.php`: the largest balance, 2147483647 | card 70 |
| `save_settings_not_json.txt` | `api/settings/saveSettings.php`: a reply that isn't JSON | card 119 |
| `friends_one.json` | `api/friends/getFriends.php`: one friend, ChipMaster99 (Level 3) | card 137 |
| `friends_two.json` | `getFriends.php`: aceOfSpades (no picture), then ChipMaster99 | card 137 |
| `friends_none.json` | `getFriends.php`: no friends | card 137 |
| `friends_many.json` | `getFriends.php`: 12 friends, including a very long name | card 137 |
| `friends_script.json` | `getFriends.php`: two names with HTML in them | card 137 |
| `friends_error.json` | `getFriends.php` or `getFriendRequests.php`: a server error | card 137 |
| `requests_one.json` | `api/friends/getFriendRequests.php`: one request, HighRoller | card 137 |
| `requests_two.json` | `getFriendRequests.php`: HighRoller, then newbie42 | card 137 |
| `requests_none.json` | `getFriendRequests.php`: no requests | card 137 |
| `action_ok.json` | `sendFriendRequest.php`, `respondFriendRequest.php` or `removeFriend.php`: success | card 137 |
| `send_already.json` | `api/friends/sendFriendRequest.php`: "Request already sent" | card 137 |
| `refused_blank.json` | any friends action: refused with an empty errorMsg | card 137 |
| `logged_out.json` | any friends endpoint: an expired or missing login | card 137 |
| `not_json.txt` | any friends endpoint: a reply that isn't JSON | card 137 |
| `coinflip_unlock.json` | `api/gameLogic/coinFlipGame.php`: a 1-coin win that unlocks the Sports Medal (`newCollectable` 1) | card 128 |
| `coinflip_no_unlock.json` | `coinFlipGame.php`: a 1-coin win, `newCollectable` null | card 128 |
| `coinflip_unknown_item.json` | `coinFlipGame.php`: a 1-coin win with an item number the page doesn't know (99) | card 128 |
| `slots_unlock.json` | `api/slotsGame.php`: three BELLs that unlock the Sports Medal | card 128 |
| `blackjack_win.json` | `api/gameLogic/blackjackGame.php`: player 19 (10-9) beats dealer 17 (10-7), +1000, newBalance 11000 | card 148 |
| `blackjack_natural.json` | `blackjackGame.php`: player blackjack (A-K) against dealer 19, pays 3:2: +1500, newBalance 11500 | card 148 |
| `blackjack_bust.json` | `blackjackGame.php`: player busts with 25 (10-5-K), dealer 5 doesn't draw, -1000, newBalance 9000 | card 148 |
| `blackjack_push.json` | `blackjackGame.php`: both 18 (10-8), 0, newBalance 10000 | card 148 |
| `blackjack_insufficient.json` | `blackjackGame.php`: the bet is more than the balance (full error shape) | card 148 |
| `blackjack_not_json.txt` | `blackjackGame.php`: a reply that isn't JSON | card 148 |
| `bonus_status_open.json` | `api/dailyBonus/getDailyBonus.php`: today's spin is still free | card 173 |
| `bonus_spin_25000.json` | `api/dailyBonus/spinDailyBonus.php`: the wheel lands on 25,000 | card 173 |
| `bonus_spin_50000.json` | `spinDailyBonus.php`: the wheel lands on the 50,000 JACKPOT (big celebration) | card 173 |
| `roulette_red_win.json` | `api/gameLogic/rouletteGame.php`: lands on 32 Red, a Red bet wins +1000, newBalance 3500 | card 175 |
| `roulette_zero_loss.json` | `rouletteGame.php`: lands on 0 Green, the bet loses -1000, newBalance 1500 | card 175 |
| `roulette_number_win.json` | `rouletteGame.php`: lands on 17 Black, a bet on 17 pays 35 to 1: +35000, newBalance 37500 | card 175 |
| `roulette_insufficient.json` | `rouletteGame.php`: the bet is more than the balance | card 175 |
| `roulette_limit.json` | `rouletteGame.php`: the win would go past the chip limit | card 175 |
| `roulette_logged_out.json` | `rouletteGame.php`: an expired or missing login | card 175 |
| `roulette_bad_bet.json` | `rouletteGame.php`: a bet type the server doesn't know | card 175 |
| `roulette_not_json.txt` | `rouletteGame.php`: a reply that isn't JSON | card 175 |
| `slots_win.json` | `api/slotsGame.php`: three BELLs, a 1000 bet pays 3000 (nothing unlocked) | card 196 |
| `slots_loss.json` | `slotsGame.php`: 7, CHERRY, BAR, no match, -1000 | card 196 |
