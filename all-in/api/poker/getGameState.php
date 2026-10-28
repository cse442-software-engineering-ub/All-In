<?php


$config = require './../config.php';
require_once './../auth/getUID.php';
require_once './../auth/uuid.php';
require_once './handLogic.php';

header('Content-Type: text/event-stream');
header('Cache-Control: no-cache');

ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

$timeout = 10;

$sorted_deck = [
    "2H", "3H", "4H", "5H", "6H", "7H", "8H", "9H", "10H", "JH", "QH", "KH", "AH", 
    "2D", "3D", "4D", "5D", "6D", "7D", "8D", "9D", "10D", "JD", "QD", "KD", "AD", 
    "2S", "3S", "4S", "5S", "6S", "7S", "8S", "9S", "10S", "JS", "QS", "KS", "AS", 
    "2C", "3C", "4C", "5C", "6C", "7C", "8C", "9C", "10C", "JC", "QC", "KC", "AC",  
];

//ignore_user_abort(false);
function fail($errorMsg, $status){
    http_response_code($status);
    $to_send =  json_encode([
        "success" => false,
        "errorMsg" => $errorMsg
    ]);
    echo "data: {$to_send}\n\n";
    full_flush();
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

if(!array_key_exists('lobbyId', $data) ||
    !array_key_exists('playerId', $data)
){
    fail("missing input", 401);
}

$my_player_id = $data['playerId'];
$lobby_id = $data['lobbyId'];
$is_host = false;

try{

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

    $init_check = $dbConn->prepare(
        "SELECT host_id, lobby_members FROM playerLobbies WHERE lobby_id = ?"
    );
    
    $init_check->bind_param("s", $lobby_id);
    $init_check->execute();
    $check_results = $init_check->get_result();
    $lobby_exists = ($check_results)->num_rows;

    if ($lobby_exists == 0){
        $init_check->close();
        $dbConn->close();
        fail("lobby for status query does not exist", 404);
    }

    $check_data = $check_results->fetch_assoc();
    $host_id = $check_data['host_id'];
    $lobby_members = json_decode($check_data['lobby_members'], true);
    $is_in_lobby = false;

    if (!key_exists($my_player_id, $lobby_members)){
        $init_check->close();
        $dbConn->close();
        fail("cannot get status for lobby; must be lobby member", 401);
    }

    if($lobby_members[$my_player_id]['uid'] == $host_id){
        $is_host = true;
    }    
    
    $init_check->close();

    $get_game_info = $dbConn->prepare(
        "SELECT game_state, in_waiting_room, lobby_members, heartbeat_timestamps FROM playerLobbies WHERE lobby_id = ?"
    );
    $get_game_info->bind_param("s", $lobby_id);    

    $update_game_state = $dbConn->prepare(
        "UPDATE playerLobbies SET game_state = ? WHERE lobby_id = ?"
    );


    $update_heartbeat = $dbConn->prepare(
        "UPDATE playerLobbies SET heartbeat_timestamps = ? WHERE lobby_id = ?"
    );

    $running = true;
    $my_cards = [];

    while ($running){
        $get_game_info->execute();
        $results = $get_game_info->get_result();

        if ($results->num_rows == 0){
            echo json_encode([
                "errorMsg"=>"lobby can no longer be found, closing game"
            ]);
            full_flush();
            exit();
        }

        $results_list = $results->fetch_assoc();
        $curr_game_state = json_decode($results_list['game_state'], true);
        $in_waiting = (bool) $results_list['in_waiting_room'];
        $lobby_members = json_decode($results_list['lobby_members'], true);
        $heartbeats = json_decode($results_list['heartbeat_timestamps'], true);

        $now = new DateTime('now', new DateTimeZone('America/New_York'));

        //update timestamp block, comment out if causing issues and go back to heartbeat.php
        $heartbeats[$my_player_id] = (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d H:i:s');
        $encoded_heartbeats = json_encode($heartbeats);

        $update_heartbeat->bind_param("ss", $encoded_heartbeats, $lobby_id);
        $update_heartbeat->execute();

        $lobby_usernames = [];

        foreach($lobby_members as $member){
            $lobby_usernames[] = $member['username'];
        }

        if($in_waiting){
            $to_send = json_encode($lobby_usernames);
            echo "data: {$to_send}\n\n";
            full_flush();
        } else {

            $balances = $curr_game_state['balances']; //list of player balances in game
            $order = $curr_game_state['order']; //list of players in order containing important info
            $hand_ongoing = $curr_game_state['hand_ongoing'];
            $hand_state = $curr_game_state['hand_state'];
            $deck = $curr_game_state['deck'];
            $shown_cards = $curr_game_state['shown_cards'];
            $sm_blind_pos = $curr_game_state['small_blind_pos'];
            $sm_blind_val = $curr_game_state['small_blind_val'];
            $curr_bet = $curr_game_state['curr_bet'];
            $pot = $curr_game_state['pot'];
            $current_player = $curr_game_state['current_player'];
            $current_moved = $curr_game_state['current_moved'];

            /*
            hand state defined as follows:
            0 = pre flop
            1 = flop
            2 = turn
            3 = river

            if you can move past 3, hand is over, determine winner
            */

            if($is_host && !$hand_ongoing){
                //starts a new hand
                $deck = $sorted_deck;
                $pot = 0;
                shuffle($deck);
                foreach(array_keys($order) as $player){
                    $order[$player]['hand'] = [];
                    $order[$player]["folded"] = false;
                    if($balances[$order[$player]["id"]] > 0){
                        $order[$player]['hand'][] = array_shift($deck);
                    }
                }
                foreach(array_keys($order) as $player){
                    if($balances[$order[$player]["id"]] > 0){
                        $order[$player]['hand'][] = array_shift($deck);
                        if ($order[$player]["id"] == $my_player_id){
                            $my_cards = $order[$player]["hand"];
                        }
                    }
                }

                $current_player = first_player($order, $balances);
                $hand_ongoing = true;
                $curr_game_state['balances'] =$balances;
                $curr_game_state['order'] = $order;
                $curr_game_state['hand_ongoing'] = $hand_ongoing;
                $curr_game_state['deck'] = $deck;
                $curr_game_state['current_player'] = $current_player;
                $curr_game_state['pot'] = $pot;

                $encoded_game_state = json_encode($curr_game_state);

                $update_game_state->bind_param("ss", $encoded_game_state, $lobby_id);
                $update_game_state->execute();
            }

            if($is_host){

                //check result of current player
                //if move not made, skip
                //if move made, check if folded,
                //if not folded, check if raised or called
                // update game status accordingly and move to next player

                if($current_moved){

                    //check if player folded
                    if($order[$current_player]['folded'] == false){
                        //player has not folded, check if they raised
                        //set the current bet as the max of the current bet and the current players bet

                        $curr_bet = max($curr_bet, $order[$current_player]['my_curr_bet']);
                    }

                    //now that bet has been potentially updated to reflect a raise, check if the all players meet that
                    $move_forward = round_good($order, $curr_bet);

                    if($move_forward){

                        if($hand_state == 3){
                            //determine winner, set hand in motion as false

                            $final_hands = [];

                            foreach(array_keys($order) as $player){
                                if($order[$player]['folded'] == false){
                                    $tmp_hand = array_merge($order[$player]['hand'], $shown_cards);
                                    $best = get_best_hand($tmp_hand);

                                    $to_comp = [
                                        "player_id"=>$player,
                                        "hand_strength"=>$best['hand_strength']
                                    ];
                                    $final_hands[] = $to_comp;
                                }

                            }
                            $winner = compare_hands($final_hands);

                            $balances[$winner] += $pot;
                            $hand_ongoing = false;

                            $curr_game_state['balances'] =$balances;
                            $curr_game_state['order'] = $order;
                            $curr_game_state['hand_ongoing'] = $hand_ongoing;
                            $curr_game_state['deck'] = $deck;

                            $curr_game_state['hand_state'] = $hand_state;
                            $curr_game_state['shown_cards'] = $shown_cards ;
                            $curr_game_state['small_blind_pos'] = $sm_blind_pos;
                            $curr_game_state['small_blind_val'] = $sm_blind_val;
                            $curr_game_state['curr_bet'] = $curr_bet;
                            $curr_game_state['pot'] = $pot;
                            $curr_game_state['current_player'] = $current_player;
                            $curr_game_state['current_moved'] = $current_moved;

                            $encoded_game_state = json_encode($curr_game_state);

                            $update_game_state->bind_param("ss", $encoded_game_state, $lobby_id);
                            $update_game_state->execute();
                            continue;
                        }else{
                            //reveal new cards
                            if($hand_state == 0){
                                array_shift($deck); // burn card
                                $shown_cards[] = array_shift($deck);
                                $shown_cards[] = array_shift($deck);
                                $shown_cards[] = array_shift($deck);
                                $hand_state += 1;
                            }else{
                                array_shift($deck); // burn card
                                $shown_cards[] = array_shift($deck);
                                $hand_state +=1;
                            }
                        }
                    }

                    //move player forward, if cannot move forward, mark last remaining player as winner
                    $next_player = get_next_player($current_player, $order);

                    if($next_player == false){
                        //update balances, curr player has won the hand
                        $balances[$current_player] += $pot;
                        $hand_ongoing = false;
                    }else{
                        $current_player = $next_player;
                        $order[$next_player]['folded'] = false;
                    }

                    


                    $curr_game_state['balances'] =$balances;
                    $curr_game_state['order'] = $order;
                    $curr_game_state['hand_ongoing'] = $hand_ongoing;
                    $curr_game_state['deck'] = $deck;

                    $curr_game_state['hand_state'] = $hand_state;
                    $curr_game_state['shown_cards'] = $shown_cards ;
                    $curr_game_state['small_blind_pos'] = $sm_blind_pos;
                    $curr_game_state['small_blind_val'] = $sm_blind_val;
                    $curr_game_state['curr_bet'] = $curr_bet;
                    $curr_game_state['pot'] = $pot;
                    $curr_game_state['current_player'] = $current_player;
                    $curr_game_state['current_moved'] = $current_moved;

                    $encoded_game_state = json_encode($curr_game_state);

                    $update_game_state->bind_param("ss", $encoded_game_state, $lobby_id);
                    $update_game_state->execute();
                }    

            }

            $player_states = [];
            foreach($order as $player){

                if($player['id'] == $my_player_id){
                    $my_cards = $player['hand'];
                }

                $player_state = [
                    "username"=>($lobby_members[$player['id']])["username"],
                    "folded"=>$player["folded"],
                    "balance"=>$balances[$player['id']]
                ];
                $player_states[] = $player_state;
            }
            

            $raw_to_send = [
                "player_states"=>$player_states,
                "my_cards"=>$my_cards,
                "current_turn"=>$lobby_members[$current_player]['username']
            ];

            $raw_to_send['my_cards'] = $my_cards;


            $to_send = json_encode($raw_to_send);

            echo "data: {$to_send}\n\n";
            full_flush();

        }

        sleep(2);
    }

}catch(mysqli_sql_exception $e){
    fail("database error" . $e, 500);
}


function full_flush(){
    if(ob_get_level() > 0){
        ob_flush();
    }
    flush();
}

function get_next_player($curr_player_id, $order){
    //returns id of next player, or false if id is the current player
    $double_list = array_merge($order, $order);

    $curr_found = false;
    $next = 0;
    foreach($order as $player){

        if($player["id"] == $curr_player_id){
            $curr_found = true;
            continue;
        }

        if($curr_found && !$player['folded']){
            $next = $player['id'];
            break;
        }
    }
    
    if($curr_player_id == $next){
        return false;
    }else{
        return $next;
    }


}

function round_good($order, $bet){

    foreach($order as $player){
        if(!($player["my_curr_bet"] == $bet) && !$player['folded']){
            return false;
        }
    }
    return true;
}

function first_player($order, $balance){
    foreach(array_keys($order) as $player){
        if($balance[$player] > 0){
            return $player;
        }
    }
}