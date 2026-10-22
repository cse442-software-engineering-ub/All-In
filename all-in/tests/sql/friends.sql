-- SQL steps for the friends task tests (card 145: the Friends page with the
-- real endpoints and database). Paste one block at a time into phpMyAdmin's
-- SQL tab on cse442_2026_fall_team_ae_db and press Go. See README.md.
-- Test accounts: allin.friend.a/b/c@gmail.com, named FriendA/B/C by Reset.


-- Reset: clears the test accounts' friends and requests, removes the seed
-- players, and sets names, levels and pictures (FriendA: Level 1, no
-- picture; FriendB: Level 4, avatars/sample.png; FriendC: Level 2, no picture).
UPDATE userData SET friends = NULL, friendRequests = NULL WHERE uid IN (SELECT uid FROM userAuth WHERE email IN ('allin.friend.a@gmail.com', 'allin.friend.b@gmail.com', 'allin.friend.c@gmail.com')); DELETE FROM userData WHERE uid LIKE 'test-seed-%'; UPDATE userData SET username = 'FriendA', lifetimeGains = 0, avatar = '' WHERE uid = (SELECT uid FROM userAuth WHERE email = 'allin.friend.a@gmail.com'); UPDATE userData SET username = 'FriendB', lifetimeGains = 475, avatar = 'avatars/sample.png' WHERE uid = (SELECT uid FROM userAuth WHERE email = 'allin.friend.b@gmail.com'); UPDATE userData SET username = 'FriendC', lifetimeGains = 100, avatar = '' WHERE uid = (SELECT uid FROM userAuth WHERE email = 'allin.friend.c@gmail.com');


-- Name check: run once a day before the first test. It must say 3; more
-- means another player has one of these names, so stop and tell the team.
SELECT COUNT(*) FROM userData WHERE username IN ('FriendA', 'FriendB', 'FriendC', 'aSeed', 'SeedTwo', 'SeedThree', 'nobody_zz_999');


-- Friends check: each friendship shows as 2 rows, one for each player.
SELECT p.username AS player, f.username AS friend FROM userData p JOIN JSON_TABLE(p.friends, '$[*]' COLUMNS (friendUid CHAR(36) COLLATE utf8mb4_0900_ai_ci PATH '$')) j JOIN userData f ON f.uid = j.friendUid WHERE p.uid IN (SELECT uid FROM userAuth WHERE email IN ('allin.friend.a@gmail.com', 'allin.friend.b@gmail.com', 'allin.friend.c@gmail.com')) ORDER BY player, friend;


-- Requests check: one row per request.
SELECT s.username AS sender, r.username AS receiver FROM userData r JOIN JSON_TABLE(r.friendRequests, '$[*]' COLUMNS (fromUid CHAR(36) COLLATE utf8mb4_0900_ai_ci PATH '$')) j JOIN userData s ON s.uid = j.fromUid WHERE r.uid IN (SELECT uid FROM userAuth WHERE email IN ('allin.friend.a@gmail.com', 'allin.friend.b@gmail.com', 'allin.friend.c@gmail.com')) ORDER BY sender, receiver;


-- Test 2 setup: A sends B a request.
UPDATE userData SET friendRequests = JSON_ARRAY_APPEND(COALESCE(friendRequests, JSON_ARRAY()), '$', (SELECT uid FROM userAuth WHERE email = 'allin.friend.a@gmail.com')) WHERE uid = (SELECT uid FROM userAuth WHERE email = 'allin.friend.b@gmail.com');


-- Test 3 setup: A and B are friends, and C sends A a request.
UPDATE userData SET friends = JSON_ARRAY_APPEND(COALESCE(friends, JSON_ARRAY()), '$', (SELECT uid FROM userAuth WHERE email = 'allin.friend.b@gmail.com')) WHERE uid = (SELECT uid FROM userAuth WHERE email = 'allin.friend.a@gmail.com'); UPDATE userData SET friends = JSON_ARRAY_APPEND(COALESCE(friends, JSON_ARRAY()), '$', (SELECT uid FROM userAuth WHERE email = 'allin.friend.a@gmail.com')) WHERE uid = (SELECT uid FROM userAuth WHERE email = 'allin.friend.b@gmail.com'); UPDATE userData SET friendRequests = JSON_ARRAY_APPEND(COALESCE(friendRequests, JSON_ARRAY()), '$', (SELECT uid FROM userAuth WHERE email = 'allin.friend.c@gmail.com')) WHERE uid = (SELECT uid FROM userAuth WHERE email = 'allin.friend.a@gmail.com');


-- Test 4 setup: A and B are friends.
UPDATE userData SET friends = JSON_ARRAY_APPEND(COALESCE(friends, JSON_ARRAY()), '$', (SELECT uid FROM userAuth WHERE email = 'allin.friend.b@gmail.com')) WHERE uid = (SELECT uid FROM userAuth WHERE email = 'allin.friend.a@gmail.com'); UPDATE userData SET friends = JSON_ARRAY_APPEND(COALESCE(friends, JSON_ARRAY()), '$', (SELECT uid FROM userAuth WHERE email = 'allin.friend.a@gmail.com')) WHERE uid = (SELECT uid FROM userAuth WHERE email = 'allin.friend.b@gmail.com');


-- Test 5: expire A's login (must say 1 row affected). Logging in again as A
-- gives A a working login.
UPDATE userAuth SET authExpire = '2000-01-01 00:00:00' WHERE email = 'allin.friend.a@gmail.com';


-- Test 6 setup: B gets a name with HTML in it, and A and B are friends.
UPDATE userData SET username = '<img src=x onerror=alert(1)>' WHERE uid = (SELECT uid FROM userAuth WHERE email = 'allin.friend.b@gmail.com'); UPDATE userData SET friends = JSON_ARRAY_APPEND(COALESCE(friends, JSON_ARRAY()), '$', (SELECT uid FROM userAuth WHERE email = 'allin.friend.b@gmail.com')) WHERE uid = (SELECT uid FROM userAuth WHERE email = 'allin.friend.a@gmail.com'); UPDATE userData SET friends = JSON_ARRAY_APPEND(COALESCE(friends, JSON_ARRAY()), '$', (SELECT uid FROM userAuth WHERE email = 'allin.friend.a@gmail.com')) WHERE uid = (SELECT uid FROM userAuth WHERE email = 'allin.friend.b@gmail.com');
