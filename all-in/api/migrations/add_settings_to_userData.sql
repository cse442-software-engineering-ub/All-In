-- Adds the column api/settings.php reads. NULL means "use the defaults".
-- Shape matches all-in/src/data/mockSettings.js, e.g.
-- {"soundEffects": true, "music": true, "muteAll": false, "masterVolume": 100,
--  "notifications": true, "dailyBonusReminders": true, "theme": "Dark"}
ALTER TABLE userData ADD COLUMN settings JSON NULL;
