# Overview

This document will go over how poker, and multiplayer lobbies have been implemented. There will be a gameplay section, front end section, saying what pages/features will be needed, a backend section, saying the backend files and what they, and their expected inputs/outputs<br/>
ALL COMMUNICATION BETWEEN FRONT END AND BACK END WILL BE VIA JSON, EACH ENTRY DEFINED AS {KEY: TYPE}, "success" key will state the explicit value<br/>

# Gameplay<br/>
Min players: 2, Max_players: 5<br/>
Each Lobby will have an entry cost, this is the wager each player will be placing, the bet<br/>
unlike many/most poker games, the wager you place does not correlate to the amount of chips you have in game<br/>
For each game, each player will start will 1,000 chips, and blinds will start at [5, 10], doubling every two full hands.<br/>
i.e [5, 10] -> [10, 20] -> [20, 40] -> [40, 80] -> etc.<br/>
once a player hits 0 chips, they are eliminated, and can either continue to spectate<br/>
Once all but one player is eliminated, the last remaining player will be deemed the winner<br/>
all eliminated players will have their balance decreased by the entry cost, and the winning player will have their balance increased by entry cost * (players -1)<br/> that is to say, they lose nothing, and gain the balance lost by every other player in the lobby.<br/>



# Frontend<br/>


# Backend<br/>
all backend files will be contained in /api/poker<br/>

## createLobby.php<br/>
INPUTS: {"authToken": String, "gamePassword": String, "entryCost": Int}<br/>
OUTPUTS:<br/>
on fail: {"success":false, "errorMsg": String }<br/>
on success: {"success":true, "player_id":String, "lobby_id": String }
createLobby.php will create a player lobby. The user who created the lobby will be deemed the host. A user can only have at most one lobby at any time. If a user who has a lobby wishes to make a new one, they must first delete their existing lobby<br/>

## deleteLobby.php<br/>
INPUTS: {"auth": String, "lobbyId": String}<br/>
OUTPUTS:<br/>
on success: {"success": true}<br/>
on fail: {"success": false, "errorMsg":String}<br/>
delete lobby will delete the users current lobby if it exists. if other users are in the lobby, or a game is ongoing this will be gracefully handled by getGameState.php. If a game is deleted while in progress, the host will loose their wager, and all other players will be refunded<br/>

## joinLobby.php<br/>
INPUTS: {"authToken": String, "lobbyId": String, "password": String}<br/>
OUTPUTS:<br/>
on success: {"success": true, "playerId": string}<br/>
on fail: {"success": false, "errorMsg": String}<br/>
join lobby will allow users to join a lobby. users cannot join if they have an insufficient balance, already in the lobby(will give same output as joining, but does not give duplicate entry in database), if the lobby is full, or if the lobby does not exist.<br/>

## leaveLobby.php<br/>
INPUTS: {"playerID": String, "lobbyId": String}<br/>
OUTPUT:<br/>
on success: {"success": true}<br/>
on fail: {"success": false, "errorMsg": String}<br/>
allows users in a lobby to leave, a user cannot leave if they are not in a lobby, if the lobby does not exist, or if they are the host.<br/>

## getGameState.php<br/>
INPUTS: {"playerID": String, "lobbyId": String}<br/>
OUTPUT: 



