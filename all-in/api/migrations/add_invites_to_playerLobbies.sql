-- Adds the column the lobby invite endpoints use (card 206: inviteFriend.php,
-- getInvites.php, respondInvite.php in api/poker/).
-- A JSON list of the uids of players the host invited, e.g. ["<uid>", "<uid>"].
-- NULL means no invites. Deleting the lobby's row removes its invites too.
ALTER TABLE playerLobbies ADD COLUMN invites JSON NULL;
