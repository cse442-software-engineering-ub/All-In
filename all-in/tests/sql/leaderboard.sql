-- SQL steps for the leaderboard task tests (story 205). Paste one block at a
-- time into phpMyAdmin's SQL tab on cse442_2026_fall_team_ae_db and press Go.
-- See README.md. The seed players' numbers are far above any real player's,
-- so they always fill the top 10 while they exist. Always run Clean up
-- after testing.
-- Test account: allin.friend.a@gmail.com (FriendA, also used by friends.sql).


-- Seed: 12 fake players, uids starting test-lb-. Balance order: LbSeed01 is
-- 1st ... LbSeed12 is 12th, with LbSeed04 and LbSeed05 tied for 4th.
-- Lifetime Gains order is the reverse: LbSeed12 is 1st ... LbSeed01 is 12th.
-- LbSeed01 has the picture avatars/sample.png; the rest have none.
DELETE FROM userData WHERE uid LIKE 'test-lb-%'; INSERT INTO userData (uid, balance, lifetimeGains, username, avatar) VALUES ('test-lb-01', 990000000, 900100000, 'LbSeed01', 'avatars/sample.png'), ('test-lb-02', 980000000, 900200000, 'LbSeed02', ''), ('test-lb-03', 970000000, 900300000, 'LbSeed03', ''), ('test-lb-04', 960000000, 900400000, 'LbSeed04', ''), ('test-lb-05', 960000000, 900500000, 'LbSeed05', ''), ('test-lb-06', 940000000, 900600000, 'LbSeed06', ''), ('test-lb-07', 930000000, 900700000, 'LbSeed07', ''), ('test-lb-08', 920000000, 900800000, 'LbSeed08', ''), ('test-lb-09', 910000000, 900900000, 'LbSeed09', ''), ('test-lb-10', 905000000, 901000000, 'LbSeed10', ''), ('test-lb-11', 904000000, 901100000, 'LbSeed11', ''), ('test-lb-12', 903000000, 901200000, 'LbSeed12', NULL);


-- Put FriendA in 3rd place on Balance (between LbSeed02 and LbSeed03).
-- Note FriendA's balance first with the Check block, so you can set it back.
UPDATE userData SET balance = 975000000 WHERE uid = (SELECT uid FROM userAuth WHERE email = 'allin.friend.a@gmail.com');


-- Set FriendA's balance back (replace 2500 with the number you noted).
UPDATE userData SET balance = 2500 WHERE uid = (SELECT uid FROM userAuth WHERE email = 'allin.friend.a@gmail.com');


-- Check: the 14 highest balances, like the leaderboard works them out.
SELECT username, COALESCE(balance, 0) AS balance, COALESCE(lifetimeGains, 0) AS lifetimeGains FROM userData ORDER BY balance DESC, username LIMIT 14;


-- Clean up: removes the seed players. Must say 12 rows deleted.
DELETE FROM userData WHERE uid LIKE 'test-lb-%';
