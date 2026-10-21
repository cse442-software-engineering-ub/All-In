-- Adds the tables the friends endpoints in api/friends/ use (card 136).
-- Safe to run again: existing tables and their rows are kept.
-- Collation matches userAuth/userData on aptitude (MySQL 8.0), so usernames
-- and uids compare the same way across all tables.

-- One row per player per friend: a friendship between A and B is 2 rows,
-- (A, B) and (B, A), so "my friends" is a single lookup on uid.
CREATE TABLE IF NOT EXISTS friends (
    uid CHAR(36) NOT NULL,
    friendUid CHAR(36) NOT NULL,
    PRIMARY KEY (uid, friendUid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Requests still waiting for an answer. A and B may each have one to the
-- other at the same time; both wait until one is accepted.
CREATE TABLE IF NOT EXISTS friendRequests (
    fromUid CHAR(36) NOT NULL,
    toUid CHAR(36) NOT NULL,
    PRIMARY KEY (fromUid, toUid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- One row per send to sendFriendRequest.php, for the 30-a-minute limit.
-- sentAt is in UTC.
-- Rows older than a minute are removed by the endpoint as it goes.
CREATE TABLE IF NOT EXISTS friendRequestLog (
    uid CHAR(36) NOT NULL,
    sentAt DATETIME NOT NULL,
    KEY uidSentAt (uid, sentAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
