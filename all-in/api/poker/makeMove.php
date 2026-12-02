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

if(!array_key_exists('playerId', $data) ||
    !array_key_exists('lobbyId', $data) ||
    !array_key_exists('folded', $data) ||
    !array_key_exists('bet', $data)
){
    fail("missing input", 401);
}

$player_id = $data['playerId'];
$lobby_id = $data['lobbyId'];
$folded = $data['folded']; // t/f if the current player decided to fold
$bet = $data['bet']; // the bet the current player is making, has to be at least curr_bet

if(!is_bool($folded) || !is_int($bet)){
    fail("invalid type for bet or folded", 401);
}

try {

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

    $make_move = $dbConn->prepare(
        "SELECT game_state FROM playerLobbies WHERE lobby_id = ?"
    );

    $make_move->bind_param("s", $lobby_id);
    $make_move->execute();
    $query_result = $make_move->get_result();
    $num_rows = $query_result->num_rows;

    if ($num_rows == 0){
        fail("not fond", 404);
    }

    $query_data = json_decode(($query_result->fetch_assoc())['game_state'], true);
    $order = $query_data['order'];
    $min_bet = $query_data['curr_bet'];

    if($query_data['current_moved'] == true){
        fail("cannot make additional move", 401);
    }

    if($query_data['current_player'] == $player_id ){
        //now can do stuff
        //echo $bet;
        // if ( $init_bet != $query_data['order'][$player_id]['balance'] &&($bet < $min_bet || $bet > $query_data['order'][$player_id]['balance'])){
        //     fail("invalid bet amount", 401);
        // }

        if($order[$player_id]['abandoned'] == true){
            fail("cannot make move after abandoning match", 401);
        }

        if($bet < $order[$player_id]['my_curr_bet'] && $bet != $order[$player_id]['balance']){
            fail("you cannot decrease your bet", 401);
        }

        if ($bet < $min_bet && $bet != $order[$player_id]['balance']){
            fail("you cannot bet less than {$min_bet}", 401);
        }

        if($bet > $order[$player_id]['balance']){
            fail("you cannot bet more than your balance", 401);
        }

        if ($folded){
            $query_data['order'][$player_id]['folded'] = true;
        }else{
            $query_data['order'][$player_id]['my_curr_bet'] = $bet;
            $query_data['order'][$player_id]['made_move'] = true;
        }

        $query_data['current_moved'] = true;
    }else{
        fail("cant move if not your turn", 401);
    }
    $encoded = json_encode($query_data);
    $update = $dbConn->prepare(
        "UPDATE playerLobbies SET game_state = ? WHERE lobby_id = ?"
    );
    $update->bind_param("ss", $encoded, $lobby_id);
    $update->execute();

    echo json_encode([
        "success"=>true
    ]);
    
}catch(mysqli_sql_exception $e){
    fail("database error" . $e, 500);
}


