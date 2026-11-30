<?php


$config = require './../config.php';
require_once './../auth/getUID.php';
require_once './../auth/uuid.php';
require_once './handLogic.php';
require_once __DIR__ . '/../gameLogic/collectables.php'; // the Crown (card 226)

header('Content-Type: text/event-stream');
header('Cache-Control: no-cache');

// ini_set('display_errors', 1);
// ini_set('display_startup_errors', 1);
// error_reporting(E_ALL);

$timeout = 20;

$sorted_deck = [
    "2H", "3H", "4H", "5H", "6H", "7H", "8H", "9H", "TH", "JH", "QH", "KH", "AH", 
    "2D", "3D", "4D", "5D", "6D", "7D", "8D", "9D", "TD", "JD", "QD", "KD", "AD", 
    "2S", "3S", "4S", "5S", "6S", "7S", "8S", "9S", "TS", "JS", "QS", "KS", "AS", 
    "2C", "3C", "4C", "5C", "6C", "7C", "8C", "9C", "TC", "JC", "QC", "KC", "AC",  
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
        "SELECT game_state, in_waiting_room, lobby_members, heartbeat_timestamps, entry_cost FROM playerLobbies WHERE lobby_id = ?"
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
    $all_in = false;
    $update_db = false;

    while ($running){
        $get_game_info->execute();
        $results = $get_game_info->get_result();

        if ($results->num_rows == 0){
            $to_send = json_encode([
                "errorMsg"=>"lobby can no longer be found, closing game"
            ]);

            echo "data: {$to_send}\n\n";
            full_flush();
            exit();
        }

        $results_list = $results->fetch_assoc();
        $curr_game_state = json_decode($results_list['game_state'], true);
        $in_waiting = (bool) $results_list['in_waiting_room'];
        $lobby_members = json_decode($results_list['lobby_members'], true);
        $entry_cost = $results_list['entry_cost'];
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

        $last_winner = $curr_game_state['last_winner'] ?? null;

        $waiting_room_send = [];
        $waiting_room_send['members'] = $lobby_usernames;
        if ($last_winner != null){
            $waiting_room_send['last_winner'] = $last_winner;
        }

        if($in_waiting){
            $to_send = json_encode($waiting_room_send);
            echo "data: {$to_send}\n\n";
            full_flush();
        } else {

            $balances = $curr_game_state['balances']; //list of player balances in game
            $order = $curr_game_state['order']; //list of players in order containing important info
            $hand_state = $curr_game_state['hand_state']; // the state of the hand, pre-flop, flop, etc. in number form
            $deck = $curr_game_state['deck']; //the current shuffled deck
            $shown_cards = $curr_game_state['shown_cards']; // the cards revealed to all players via the flop, turn and river
            $sm_blind_pos = $curr_game_state['small_blind_pos']; // the position of the current small blind
            $sm_blind_val = $curr_game_state['small_blind_val']; // the current value of the small blind
            $curr_bet = $curr_game_state['curr_bet']; //the current bet needed from player to see the next hand
            $pot = $curr_game_state['pot']; //current chips in the pot
            $current_player = $curr_game_state['current_player']; //player whos turn it is
            $current_moved = $curr_game_state['current_moved']; //if the current player has moves
            $start_new_hand = $curr_game_state['start_new_hand']; //tells the host if they need to start a new hand
            $active = $curr_game_state['active'];
            $last_wand_winner = $curr_game_state['last_hand_winner'];
            $showdown = $curr_game_state['showdown'];
            $curr_timestamp = $curr_game_state['curr_timestamp'];

            

            /*
            hand state defined as follows:
            0 = pre flop
            1 = flop
            2 = turn
            3 = river

            if you can move past 3, hand is over, determine winner
            */
            //echo "data: mk-2\n\n";
            $tmp = json_encode($active);
            //echo "data: {$tmp}, {$sm_blind_pos}\n\n";
            $tmp = $sm_blind_pos % count($active);
            //echo "data: {$tmp}\n\n";
            $small_blind_id = ($active[($sm_blind_pos % count($active))]);
            $big_blind_id = ($active[(($sm_blind_pos + 1) % count($active))]);
            //echo "data: mk-1\n\n";
            $update_db = false;
            $short_pause = false;
            if($is_host){
                
                //check if host needs to start a new hand

                if($start_new_hand){
                    $update_db = true;
                    //check through players to see if their balance is positive
                    //echo "data: mk1\n\n";
                    $showdown = false;
                    $sm_blind_pos += 1;
                    $new_active = [];
                    $pot = 0;
                    foreach(array_keys($order) as $active_player){
                        $tmp = $order[$active_player]['balance'];
                        //echo "data: b={$active_player}\n\n";
                        if($order[$active_player]['balance'] != 0 && $order[$active_player]['abandoned'] == false){
                            $new_active[] = $active_player;
                        }
                        $order[$active_player]['my_curr_bet'] = 0;
                    }
                    $active = $new_active;
                    //echo "data: mk2\n\n";
                    if(count($active) == 1){
                        //declare winner
                        //echo "data: updating balances\n\n";
                        $winner = $active[0];
                        //echo "data: winner is {$winner}\n\n";
                        $get_balance = $dbConn->prepare(
                            "SELECT balance FROM userData WHERE uid = ?"
                        );
                        //echo "data: mk1\n\n";
                        $update_balance = $dbConn->prepare(
                            "UPDATE userData SET balance = ? WHERE uid = ?"
                        );          
                        //echo "data: mk2\n\n";
                        foreach(array_keys($lobby_members) as $member){
                            if($winner == $member){
                                //echo "data: mk3\n\n";
                                $uid = $lobby_members[$member]['uid'];
                                $get_balance->bind_param("s", $uid);
                                $get_balance->execute();
                                $result = $get_balance->get_result();
                                $data = $result->fetch_assoc();
                                $winner_pre_balance = $data['balance'];
                                //echo "data: mk3.01\n\n";
                                $new_balance = $winner_pre_balance + ($entry_cost * (count($lobby_members) - 1));
                                $update_balance->bind_param("is", $new_balance, $uid);
                                $update_balance->execute();
                                // winning the game earns the Crown (card 226); a
                                // problem saving it never stops the game ending
                                try {
                                    giveCollectable($dbConn, $uid, MEDAL_CROWN);
                                } catch (Throwable $e) {
                                }
                                //echo "data: mk3.5\n\n";
                            }else{
                                //echo "data: mk4\n\n";
                                $uid = $lobby_members[$member]['uid'];
                                $get_balance->bind_param("s", $uid);
                                $get_balance->execute();
                                $result = $get_balance->get_result();
                                $data = $result->fetch_assoc();
                                $winner_pre_balance = $data['balance'];
                                $new_balance = $winner_pre_balance - $entry_cost;
                                $update_balance->bind_param("is", $new_balance, $uid);
                                $update_balance->execute();
                                //echo "data: mk4.5\n\n";
                            }
                        }
                        $update_balance->close();
                        $get_balance->close();
                        //echo "data: mk5\n\n";
                        $winner_name = $lobby_members[$winner]['username'];
                        $last_win = [
                            "last_winner"=>$winner_name
                        ];
                        $encoded_winner = json_encode($last_win);
                        $tmp = json_encode($lobby_members[$winner]);
                        //echo "data: winner is {$winner_name} -- {$encoded_winner} -- {$tmp}\n\n";
                        $in_waiting = (boolean)true;
                        $end_game = $dbConn->prepare(
                            "UPDATE playerLobbies SET in_waiting_room = ?, game_state = ? WHERE lobby_id = ?"
                        );
                        //echo "data: mk6\n\n";
                        $end_game->bind_param("iss", $in_waiting, $encoded_winner, $lobby_id);
                        $end_game->execute();
                        //$encoded_game->close();
                        //echo "data: end\n\n";

                        //remove abandoned players
                        $non_abandoned = [];
                        foreach(array_keys($lobby_members) as $member){
                            if ($order[$member]['abandoned'] == false){
                                $non_abandoned[$member] = $lobby_members[$member];
                            }
                        }
        
                        $remove_member_cmd = $dbConn->prepare(
                            "UPDATE playerLobbies SET lobby_members = ? WHERE lobby_id = ?"
                        );
                        $encoded_new_members = json_encode($non_abandoned);
                        

                        $remove_member_cmd->bind_param("ss", $encoded_new_members, $lobby_id);
                        $remove_member_cmd->execute();
                        $remove_member_cmd->close();

                        continue;
                    }
                    //echo "data: mk3\n\n";
                    //reset pot, hands, update blinds
                    $deck = $sorted_deck;
                    $pot = 0;
                    shuffle($deck);
                    $shown_cards = [];
                    $sm_blind_val = $sm_blind_val * 2;
                    $curr_bet = $sm_blind_val * 2;
                    $start_new_hand = false;
                    //echo "data: mk4\n\n";
                    foreach(array_keys($order) as $player){
                        $order[$player]['hand'] = [];
                        $order[$player]["folded"] = false;
                        if(in_array($player, $active)){
                            $order[$player]['hand'][] = array_shift($deck);
                        }
                    }
                    foreach(array_keys($order) as $player){
                        if(in_array($player, $active)){
                            $order[$player]['hand'][] = array_shift($deck);
                        }
                    }
                    //echo "data: mk5\n\n";
                    //set blinds
                    $tmp = count($active);
                    //echo "data: {$sm_blind_pos} - {$tmp}\n\n";
                    $small_index = ($sm_blind_pos % count($active));
                    $big_index = (($sm_blind_pos + 1) % count($active));
                    //echo "data: mk5.4 {$small_index} - {$big_index}\n\n";
                    $small_blind_id = ($active[$small_index]);
                    $big_blind_id = ($active[$big_index]);
                    //echo "data: mk5.5 {$small_index} - {$big_index}\n\n";
                    $order[$small_blind_id]['my_curr_bet'] = $sm_blind_val;
                    //$order[$small_blind_id]['balance'] -= $sm_blind_val;
                    $order[$big_blind_id]['my_curr_bet'] = ($sm_blind_val * 2);
                    //$order[$big_blind_id]['balance'] -= ($sm_blind_val * 2);
                    //echo "data: mk6\n\n";
                    $current_player = get_next_player($big_blind_id, $active, $order);
                    $current_moved = false;
                    $curr_timestamp = (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d H:i:s');
                   // echo "data: mk7\n\n";
                }else{
                    //check if the current player made a move
                    //check for raise, fold, check

                    if($current_player != "" && $order[$current_player]['balance'] == 0){
                        //echo "data: short circuit\n\n";
                        $current_moved = true;
                        $order[$current_player]['made_move'] = true;
                        $all_in = true;
                    }

                    if($order[$current_player]['abandoned'] == true){
                        $current_moved = true;
                    }

                    $now = new DateTime('now', new DateTimeZone('America/New_York'));
                    $time_chk = DateTime::createFromFormat('Y-m-d H:i:s', $curr_timestamp, new DateTimeZone('America/New_York'));

                    if (abs(($now->getTimestamp() - $time_chk->getTimestamp())) > $timeout){
                        $order[$current_player]['folded'] = true;
                        //$order[$current_player]['made_move'] = true;
                        $current_moved = true;
                    }

                    if($current_moved){
                        $update_db = true;
                        //handle fold or call/raise from current player
                        $next = get_next_player($current_player, $active, $order);
                        $curr_timestamp = (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d H:i:s');

                        if($order[$current_player]['folded'] == true || $order[$current_player]['abandoned'] == true){
                            //if the current player folded remove them from active
                            unset($active[array_search($current_player, $active)]);
                            $active = array_values($active);
                            $pot += $order[$current_player]['my_curr_bet'];
                            $order[$current_player]['balance'] -= $order[$current_player]['my_curr_bet'];
                            $order[$current_player]['my_curr_bet'] = 0;
                        }else{
                            $raise_to = $order[$current_player]['my_curr_bet'];
                            $curr_bet = max($curr_bet, $raise_to);
                            //echo "data: comparing {$curr_bet} and {$raise_to}\n\n";
                        }

                        //check if there is only one player left after a potential fold

                        if(count($active) == 1){
                            $start_new_hand = true;
                            $order[$active[0]]['balance'] += $pot;
                        }else{

                            //check if all players are either folded or have bet == curr_bet
                            //if so, advance hand to either flop, turn, river, or evaluation
                            //if not, advance to next player
                            $can_advance = true;

                            foreach($active as $player){
                                if(!$order[$player]['folded'] && 
                                ((($order[$player]['my_curr_bet'] != $curr_bet || $order[$player]['balance'] == 0) && $order[$player]['my_curr_bet'] != $order[$player]['balance']) || 
                                !$order[$player]['made_move'])){
                                    $can_advance = false;
                                }
                            }

                            if($can_advance){
                                $tmp = count($shown_cards);
                                //echo "data: size of shown{$tmp}\n\n";
                                if(count($shown_cards) == 0){
                                    array_shift($deck);
                                    $shown_cards[] = array_shift($deck);
                                    $shown_cards[] = array_shift($deck);
                                    $shown_cards[] = array_shift($deck);
                                    $curr_bet = 0;

                                    foreach(array_keys($order) as $player){
                                        if($order[$player]['folded'] == false){
                                            $amount = $order[$player]['my_curr_bet'];
                                            $order[$player]['my_curr_bet'] = 0;
                                            $pot += $amount;
                                            $order[$player]['balance'] =  $order[$player]['balance'] - $amount;
                                            $order[$player]['made_move'] = false;
                                        }
                                    }

                                }elseif(count($shown_cards) == 3){
                                    array_shift($deck);
                                    $shown_cards[] = array_shift($deck);
                                    $curr_bet = 0;

                                    foreach($active as $player){
                                        $amount = $order[$player]['my_curr_bet'];
                                        $order[$player]['my_curr_bet'] = 0;
                                        $pot += $amount;
                                        $order[$player]['balance'] =  $order[$player]['balance'] - $amount;
                                        $order[$player]['made_move'] = false;
                                    }
                                }elseif(count($shown_cards) == 4){
                                    array_shift($deck);
                                    $shown_cards[] = array_shift($deck);
                                    $curr_bet = 0;

                                    foreach($active as $player){
                                        $amount = $order[$player]['my_curr_bet'];
                                        $order[$player]['my_curr_bet'] = 0;
                                        $pot += $amount;
                                        $order[$player]['balance'] =  $order[$player]['balance'] - $amount;
                                        $order[$player]['made_move'] = false;
                                    }
                                }elseif(count($shown_cards) == 5){
                                    //echo "data: should be decalring a winner\n\n";
                                    foreach($active as $player){
                                        if($order[$player]['folded'] == false){
                                            $amount = $order[$player]['my_curr_bet'];
                                            $order[$player]['my_curr_bet'] = 0;
                                            $pot += $amount;
                                            $order[$player]['balance'] =  $order[$player]['balance'] - $amount;
                                            $order[$player]['made_move'] = false;
                                        }
                                    }

                                    $all_hands = [];
                                    foreach($active as $player){
                                        $all_cards = array_merge($order[$player]['hand'], $shown_cards);
                                        $this_entry = [
                                            "player_id"=>$player,
                                            "hand_strength"=> get_best_hand($all_cards)['hand_strength']
                                        ];
                                        $all_hands[] = $this_entry;
                                    }
                                    $winner = compare_hands($all_hands);
                                    $showdown = true;
                                    $last_wand_winner = $lobby_members[$winner]['username'];
                                    $order[$winner]['balance'] += $pot;
                                    $start_new_hand = true;
                                    $short_pause = true;
                                }
                            }
                            $current_player = $next;
                            $current_moved = false;
                        }
                    }
                    //check if there is only one player left, if so they win the hand

                    //if there is more than one player left get next player

                    //if the current player did not raise go to next hand state, 
                    // 0 = pre-flop, 1 = flop, 2 = turn, 3 = river
                    // 0-> 1, 1->2, 2->3, 3-> eval hands, declare winner 
                    // if they did raise, don't advance hand state
                }

                if ($update_db){
                    $curr_game_state['balances'] = $balances;
                    $curr_game_state['order'] = $order;
                    $curr_game_state['hand_state'] = $hand_state; 
                    $curr_game_state['deck'] = $deck; 
                    $curr_game_state['shown_cards'] = $shown_cards;
                    $curr_game_state['small_blind_pos'] = $sm_blind_pos;
                    $curr_game_state['small_blind_val'] = $sm_blind_val;
                    $curr_game_state['curr_bet'] = $curr_bet; 
                    $curr_game_state['pot'] = $pot; 
                    $curr_game_state['current_player'] = $current_player; 
                    $curr_game_state['current_moved'] = $current_moved ; 
                    $curr_game_state['start_new_hand'] = $start_new_hand;
                    $curr_game_state['active'] = $active;
                    $curr_game_state['last_hand_winner'] = $last_wand_winner;
                    $curr_game_state['showdown'] = $showdown;
                    $curr_game_state['curr_timestamp'] = $curr_timestamp;

                    $encoded_game_state = json_encode($curr_game_state);
                    $update_game_state->bind_param("ss", $encoded_game_state, $lobby_id);
                    $update_game_state->execute();   

                    $update_db = false;
                } 
            }

            // $tmp = json_encode($order);
            // echo "data: number of players{$tmp}\n\n";

            //echo "data: mk\n\n";
            $player_states = [];
            foreach(array_keys($order) as $player){
                //echo "data: checking player {$player}\n\n";
                if($player == $my_player_id){
                    $my_cards = $order[$player]['hand'];
                }

                $player_state = [
                    "username"=>($lobby_members[$player])["username"],
                    "title"=>$order[$player]['title'],
                    "avatar"=>$order[$player]['avatar'],
                    "lifetimeGains"=>$order[$player]['lifetimeGains'],
                    "folded"=>$order[$player]["folded"],
                    "balance"=>$order[$player]['balance'],
                    "bet"=>$order[$player]['my_curr_bet'],
                    "has_abandoned"=>$order[$player]['abandoned'],
                ];
                if($showdown){
                    $player_state["cards"] = $order[$player]['hand'];
                }

                $player_states[] = $player_state;
                //echo "data: done with player {$player}\n\n";
            }
            //echo "data: after ml\n\n";

            $full_cards = array_merge($shown_cards, $my_cards);
            $best_hand = get_best_hand($full_cards);
            $tmp = json_encode($best_hand);
            $strength = $best_hand['hand_strength'] ?? 0;
            // echo "data: {$strength}\n\n";
            $hand_name = get_hand_name($strength);

            $curr_turn_name = $lobby_members[$current_player]['username'] ?? "None";
            $now = new DateTime('now', new DateTimeZone('America/New_York'));
            $time_chk = DateTime::createFromFormat('Y-m-d H:i:s', $curr_timestamp, new DateTimeZone('America/New_York'));

            $time_remaining = ($timeout - abs(($now->getTimestamp() - $time_chk->getTimestamp())));

            $raw_to_send = [
                "player_states"=>$player_states,
                "my_cards"=>$my_cards,
                "shown_cards"=>$shown_cards,
                "current_turn"=>$curr_turn_name,
                "bet_needed"=>$curr_bet,
                "my_bet" => $order[$my_player_id]['my_curr_bet'],
                "big_blind"=>$lobby_members[$big_blind_id]['username'],
                "small_blind"=>$lobby_members[$small_blind_id]['username'],
                "pot_value"=>$pot,
                "small_blind_val"=>$sm_blind_val,
                "big_blind_val"=>($sm_blind_val * 2),
                "my_hand_name"=>$hand_name,
                "last_hand_winner"=> $last_wand_winner,
                "showdown"=>$showdown,
                "curr_time_left"=>$time_remaining
            ];

            $raw_to_send['my_cards'] = $my_cards;


            $to_send = json_encode($raw_to_send);

            echo "data: {$to_send}\n\n";
            full_flush();

        }

        if($short_pause){
            sleep(5);
            $short_pause = false;
        }

        if($all_in){
            $all_in = false;
        }else{
            usleep(250000);
        }
        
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

function get_next_player($curr_player_id, $active, $order){
    //returns id of next player, or false otherwise
    $double_list = array_merge($active, $active);
    $size = count($double_list);
    //echo "data: doubel siz3=e {$size}\n\n";
    $found_curr = false;
    foreach($double_list as $player){
        //echo "data: {$player} == {$curr_player_id}\n\n";
        if($found_curr && !$order[$player]['folded']){
            return $player;
        }
        
        if($curr_player_id == $player){
            $found_curr = true;
        }

    }
    return false;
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