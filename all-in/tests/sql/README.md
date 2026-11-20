# Database steps for task tests

SQL that task tests paste into phpMyAdmin to set up the database before a
test and to check what was saved after it. Tests run on aptitude; each
tester logs into phpMyAdmin with their own UBIT login.

## How to run one

1. Log into https://aptitude.cse.buffalo.edu/phpmyadmin/ and open
   `cse442_2026_fall_team_ae_db`.
2. Click the **SQL** tab, paste the block the test names, and press **Go**.
3. Start each test with **Reset** and end it with **Reset** again.

Each task card names the block its test uses.

| File | Blocks | Used by |
|---|---|---|
| `friends.sql` | Reset, Name check, Friends check, Requests check, Test 2–6 setups | card 145 |
| `balanceGraph.sql` | Reset, Old plays, 60 plays, Check | cards 216, 210 |
| `leaderboard.sql` | Seed, FriendA 3rd, Set back, Check, Clean up | cards 215, 213 (leaderboard) |
