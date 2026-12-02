-- Blackjack table for card 140. Paste into phpMyAdmin's SQL tab on the
-- cse442_2026_fall_team_ae_db database (or run api/dbinit.php, which has the
-- same CREATE TABLE). Safe to run twice: nothing is dropped.
CREATE TABLE IF NOT EXISTS blackjackRounds (
    uid CHAR(36) PRIMARY KEY,
    state JSON NOT NULL
);

-- To clear one player's table (shoe and round in progress), replace the uid:
-- DELETE FROM blackjackRounds WHERE uid = '<uid from userAuth>';
