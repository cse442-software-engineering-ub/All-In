<?php

// Shared by setChatMute.php, getChat.php and newChat.php (card 171).
// playerLobbies.chat_muted holds a JSON list of the playerIds who muted the
// chat in that lobby, e.g. ["9a79009f-..."]. NULL (a lobby made before the
// column existed) counts as nobody muted.

// The list of muted playerIds; anything that isn't a list of strings counts
// as empty, so a bad value never stops the chat from working
function mutedPlayers($stored){
    if ($stored === null){
        return [];
    }
    $list = json_decode($stored, true);
    if (!is_array($list) || array_values($list) !== $list){
        return [];
    }
    return array_values(array_filter($list, 'is_string'));
}

// True when this playerId muted the chat
function isMuted($stored, $playerId){
    return is_string($playerId) && in_array($playerId, mutedPlayers($stored), true);
}
