-- Daily Bonus Wheel (card 129). Run once on each database (local, aptitude,
-- cattle) before using api/dailyBonus/*.php.
--
-- lastDailySpin: the New York date of the player's last wheel spin, e.g.
--   2026-10-26. NULL means they have never spun. A player can spin again
--   once today's New York date is later than this.
-- lastDailyWin: the chips that spin won (10000 to 50000), so the Home page
--   can say "You won 35,000 chips today" after a reload. NULL if never spun.
ALTER TABLE userData
    ADD COLUMN lastDailySpin DATE NULL,
    ADD COLUMN lastDailyWin INT NULL;
