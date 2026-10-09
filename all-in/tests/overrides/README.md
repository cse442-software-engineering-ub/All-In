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
| `profile_error.json` | `profile.php`: a server error | card 123 |
| `profile_logged_out.json` | `profile.php`: an expired or missing login | card 123 |
| `profile_not_json.txt` | `profile.php`: a reply that isn't JSON | card 123 |
