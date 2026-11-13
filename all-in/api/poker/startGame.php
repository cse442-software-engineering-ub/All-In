<?php


$config = require './../config.php';
require_once './../auth/getUID.php';
require_once './../auth/uuid.php';

// ini_set('display_errors', 1);
// ini_set('display_startup_errors', 1);
// error_reporting(E_ALL);

header('Content-Type: application/json');

function fail($errorMsg, $status){
    http_response_code($status);
    echo json_encode([
        "success" => false,
        "errorMsg" => $errorMsg
    ]);
    exit;
}


if ($_SERVER['REQUEST_METHOD'] != 'POST'){
    fail("invalid method", 405);
}

$input = file_get_contents('php://input');

$data = json_decode($input, true);

if(!is_array($data)){
    fail("no input received", 400);
}

if(!array_key_exists('authToken', $data) ||
    !array_key_exists('lobbyId', $data) 
){
    fail("missing input", 401);
}

$auth_token = $data['authToken'];
$lobby_id = $data['lobbyId'];

$uidQuery = (array) getUID($auth_token);
if ($uidQuery['success'] === false){
    // getUID also fails on a database error, which isn't a login problem
    if (strpos($uidQuery['errorMsg'], "database error") === 0){
        fail("database error", 500);
    }
    fail("not logged in", 401);
}

$uid = $uidQuery['uid'];


try {

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

    $owner_check = $dbConn->prepare(
        "SELECT host_id, lobby_members, in_waiting_room FROM playerLobbies WHERE lobby_id = ?"
    );

    $owner_check->bind_param("s", $lobby_id);
    $owner_check->execute();
    $query_result = $owner_check->get_result();
    $num_rows = $query_result->num_rows;
    $query_data = $query_result->fetch_assoc();

    if($num_rows == 0){
        $owner_check->close();
        $dbConn->close();
        fail("lobby does not exist", 401);
    }

    if ($query_data['host_id'] != $uid){
        $owner_check->close();
        $dbConn->close();
        fail("non-host cannot start game", 401);
    }

    if ($query_data['in_waiting_room'] == false){
        $owner_check->close();
        $dbConn->close();
        fail("cannot start game; already started", 401);
    }

    
    $order = [];
    $balances = [];
    $active = [];

    $user_info = $dbConn->prepare(
        "SELECT title, avatar, lifetimeGains FROM userData where uid = ?"
    );
    $all_members = json_decode($query_data['lobby_members'], true);
    foreach(array_keys($all_members) as $member){
        
        $user_info->bind_param("s", $all_members[$member]['uid']);
        $user_info->execute();
        $data = ($user_info->get_result())->fetch_assoc();
        $balances[$member] = 1000;
        $player_entry = [
            "id"=>$member,
            "folded"=>true,
            "hand"=> [],
            "my_curr_bet"=>0,
            "balance"=>1000,
            "made_move"=>false,
            "title"=>$data['title'],
            "avatar"=>$data['avatar'],
            "lifetimeGains"=>$data['lifetimeGains'],
            "abandoned"=>false
        ];
        $order[$member] = $player_entry;
        $active[] = $member;
        
    }

    if(count($active) < 2){
        fail("must have at least 2 lobby members", 401);
    }

    $true = true;
    $move_made = false;
    $small_blind = 4;
    $bet_holder = 0;
    $pot = 0;
    $curr_timestamp = (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d H:i:s');

    $init_game_state = [
        "balances"=>$balances,
        "order"=>$order,
        "deck"=>[],
        "shown_cards"=>[],
        "small_blind_pos"=>$pot,
        "small_blind_val"=>$small_blind,
        "curr_bet"=>$bet_holder,
        "pot"=>$pot,
        "current_player"=>"",
        "current_moved"=> $move_made,
        "hand_state"=>$pot,
        "start_new_hand"=>$true,
        "active"=> $active,
        "last_hand_winner"=>"",
        "showdown"=>$move_made,
        "curr_timestamp"=>$curr_timestamp
        
    ];
   
    $encoded_game_state = json_encode($init_game_state);

    $start_game = $dbConn->prepare(
        "UPDATE playerLobbies SET in_waiting_room = ?, game_state = ? WHERE lobby_id = ?"
    );
    $game_active = (int) false;

    $start_game->bind_param("iss",
        $game_active, 
        $encoded_game_state,
        $lobby_id
    );
    $start_game->execute();
    $owner_check->close();
    $start_game->close();
    $dbConn->close();
    
    echo json_encode([
        "success"=>true
    ]);

}catch(mysqli_sql_exception $e){
    fail("database error" . $e, 500);
}
