# Database
The database used for this project is "cse442_2026_fall_team_ae_db"<br/>
The tables will be defined as follows:<br/>

# Tables

## userAuth<br/>

this table will be used for all authentication purposes such as logging in, registering an account, resetting a password, and accessing sensitive user data, such as email and user ID.<br/>

| Name | Type | Description|
|------|------|------------|
| email | VARCHAR(100) PRIMARY KEY | The users email for their account, emails are unique to users so this will serve as the primary key|
| passwordHash | CHAR(60) | bcrypt hash of user password |
| uid | CHAR(36) | user ID number, uuid4 string generated via ramsey/uuid library, primary key for userData table |
| authToken | VARCHAR(64) | users auth token, used to quickly fetch uid for queries to userData table, generated on each successful login, sha256 hashed uuid4 string |
| authExpire | VARCHAR(19) | Time stamp of when current authToken will expire, php format 'Y-m-d H:i:s' |
| resetToken | VARCHAR(64) | sha256 hashed uuid4 string generated via ramsey/uuid library, used as verification during password reset process |
| resetExpire | VARCHAR(19) | time stamp of when current reset token will expire, php format 'Y-m-d H:i:s' |


## userData<br/>

This table will be used to access non-sensitive user data, such as a users account balance, level, friends, achievements , etc.<br/>
To access the data in this table, a users userID must first be taken from the userAuth table<br/>

| Name | Type | Description|
|------|------|------------|
| uid | CHAR(36) PRIMARY KEY | user ID, generated during account creation process |
| balance | INT | account balance | 
| lifetimeGains | INT | this will be the total chips gained by a user, ignoring losses (game winnings and Daily Bonus Wheel prizes). used to calculate level |
| username | VARCHAR(100) | unique username |
| collectables | JSON | user collectables stored as JSON |
| title | VARCHAR(250) | user title |
| avatar | VARCHAR(250) | file path to user selected avatar | 
| settings | JSON | user settings saved in a JSON format |
| gameHistory | JSON | the game history/stats for a user, format for each game defined in card 114 |
| lastDailySpin | DATE | New York date of the user's last Daily Bonus Wheel spin (e.g. 2026-10-26), NULL if never spun; the wheel unlocks again once the New York date is later. Added by api/migrations/add_daily_bonus_to_userData.sql (card 129) |
| lastDailyWin | INT | chips won by that spin (10000 to 50000), NULL if never spun; lets the Home page show today's win after a reload (card 129) |


## playerLobbies<br/>

This table will be used for all things involved with creating, joining, and playing poker

| Name | Type | Description|
|------|------|------------|
| host_id | CHAR(36) PRIMARY KEY | uid of the game host |
| lobby_id | CHAR(36) | uid for unique lobby identifier |
| entry_cost | INT | the wager amount needed to join the lobby|
| lobby_name | VARCHAR(1000) | the lobby name, (username)'s lobby |
| lobby_password | VARCHAR(64) | the lobbies password hashed as sha256 |
| in_waiting_room | BOOLEAN | this is check if the lobby is still in a pre game state, thus is joinable |
| max_size | INT | the max size of the lobby including the host |
| lobby_members | JSON | this will be a set of key value pairs, defined as {player_id: {"uid: String, "username": string}, ...} |
| player_conn_status | JSON | stores the connection status of each player, true or false |
| chat | JSON | storage for the game chat |
| game_state | JSON | game state goes here, functionally the game is played here |
| chat_muted | JSON | list of the playerIds who muted the chat in this lobby, [] when nobody has (card 171) |
