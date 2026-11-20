<?php


/*
hand_ranks will take the 0-99 space
hand suit will take the 1xx - 4xx space
ace of hearts = 114, six of clubs = 406
*/

$sorted_deck = [
    "2H", "3H", "4H", "5H", "6H", "7H", "8H", "9H", "TH", "JH", "QH", "KH", "AH", 
    "2D", "3D", "4D", "5D", "6D", "7D", "8D", "9D", "TD", "JD", "QD", "KD", "AD", 
    "2S", "3S", "4S", "5S", "6S", "7S", "8S", "9S", "TS", "JS", "QS", "KS", "AS", 
    "2C", "3C", "4C", "5C", "6C", "7C", "8C", "9C", "TC", "JC", "QC", "KC", "AC",  
];

$heart = 100;
$diamond = 200;
$spade = 300;
$club = 400;

$suits = [
    'H' =>100,
    'D'=>200,
    'S'=>300,
    'C'=>400
];

$ace_of = 14;
$king_of = 13;
$queen_of = 12;
$jack_of = 11;
$ten_of = 10;
$nine_of = 9;
$eight_of = 8;
$seven_of = 7;
$six_of = 6;
$five_of = 5;
$four_of = 4;
$three_of = 3;
$two_of = 2;

$ranks = [
    "A"=>14,
    "K"=>13,
    "Q"=>12,
    "J"=>11,
    "T"=>10,
    "9"=>9,
    "8"=>8,
    "7"=>7,
    "6"=>6,
    "5"=>5,
    "4"=>4,
    "3"=>3,
    "2"=>2
];

$royal_flush = 1000;
$straight_flush = 900;
$four_of_a_kind = 800;
$full_house = 700;
$flush = 600;
$straight = 500;
$three_of_a_kind = 400;
$two_pair = 300;
$one_pair = 200;
$high_card = 100;

$unique_hands = 2598960;
$royal_flush_hands = 4;
$straight_flush_hands = 36;
$four_of_a_kind_hands = 624;
$full_house_hands = 3744;
$flush_hands = 5108;
$straight_hands = 10200;
$three_of_a_kind_hands = 54912;
$two_pair_hands = 123552;
$one_pair_hands = 1098240;
$high_card_hands = 1302540;

$hands_counts_list = [
    $high_card_hands,
    $one_pair_hands,
    $two_pair_hands,
    $three_of_a_kind_hands,
    $straight_hands,
    $flush_hands,
    $full_house_hands,
    $four_of_a_kind_hands,
    $straight_flush_hands,
    $royal_flush_hands
];

//$hands_counts_list = array_reverse($hands_counts_list);

$tmp = 0;
foreach($hands_counts_list as $num){
    $tmp += $num;
}

//echo $unique_hands . "\n";
//echo $tmp . "\n";


class card 
{
    public function __construct(
        public int $suit,
        public int $rank
    ){}
}

function obj_hand_strength($all_cards){
    // if (count($all_cards) < 5 || count($all_cards) > 7){
    //     return false;
    // }
    // $best_hand_score = 1060;
    // $worst_hand_score = 121;
    // $best = $best_hand_score - $worst_hand_score;

    $this_hand_strength = (get_best_hand($all_cards))["hand_strength"];

    //echo "this: " . $this_hand_strength . "\n";

    $hand_name = intdiv($this_hand_strength, 100);
    //echo "->: " . $hand_name . " " . count($GLOBALS['hands_counts_list']) ."\n";
    $beats = array_slice($GLOBALS['hands_counts_list'],$hand_name, 10);
    //echo ":: " . json_encode($beats) . "\n";
    $acc = 0;
    foreach($beats as $num){
        $acc += $num;
    }

    return (["strictly_beat_by"=>$acc, "may_be_beat_by"=>$GLOBALS['hands_counts_list'][$hand_name - 1]]) ;

}

//use rsort to go from high to low
function get_hand_name($hand_strength){

    switch(intdiv($hand_strength, 100)){
        case 1:
            return "high card";
        case 2:
            return "one pair";
        case 3:
            return "two pair";
        case 4:
            return "three of a kind";
        case 5:
            return "straight";
        case 6:
            return "flush";
        case 7:
            return "full house";
        case 8:
            return "four of a kind";
        case 9:
            return "straight flush";
        case 10:
            return "royal flush";
        default:
            return "no hand";
    }
}

function compare_hands($all_hands){
    //hands to be passed in as a list of:
    /*
    [
    "player_id"=> string,
    "hand_strength=> int
    ]
    */
    usort($all_hands, fn($player1, $player2) => $player2["hand_strength"] <=> $player1["hand_strength"]);
    return $all_hands[0]["player_id"];
}

function get_best_hand($all_possible){

    //takes a subset of a deck and determines the strongest poker hand
    // cards formatted as 2 of hearts = "2H", ace of clubs = "AC"
    //returns hand of 5 strongest cards, and its strength score
   // echo "data: can see me?\n\n";
    if(!is_array($all_possible) || (count($all_possible) < 5) || (count($all_possible) > 7) ){
        return ([
            "success"=>false,
            "errorMsg"=>"invalid input"
        ]);
    }

    $cards_numeric = [];
    
    foreach($all_possible as $card_string){
       // echo "data: conversion\n\n";
        $numeric = translate_card_to_num($card_string);
        $cards_numeric[] = $numeric;
    }

    $rank_list = $cards_numeric;
    $suit_list = $cards_numeric;
   // echo "data: pre sort\n\n";
    usort($rank_list, fn($card1, $card2) => $card2->rank <=> $card1->rank);
    usort($suit_list, fn($card1, $card2) => $card2->suit <=> $card1->suit);
   // echo "data: after sort\n\n";

    $straight_cards = get_straight_list($rank_list);
    $flush_cards = get_flush_list($suit_list);
   
    //sort flush by rank for future comparisons
    usort($flush_cards, fn($card1, $card2) => $card2->rank <=> $card1->rank);

    // print_r(check_full_house($rank_list));
    // return;

   // echo "data: at checks\n\n";
    //check for royal flush
    if (
        (count($flush_cards) >= 5) &&
        ($rank_list[0]->rank == $GLOBALS['ace_of']) &&
        ($rank_list[1]->rank == $GLOBALS['king_of']) &&
        ($rank_list[2]->rank == $GLOBALS['queen_of']) &&
        ($rank_list[3]->rank == $GLOBALS['jack_of']) &&
        ($rank_list[4]->rank == $GLOBALS['ten_of'])
    ){
        return package_best_five($rank_list, 'royal_flush');
    }

    //check for straight flush
    if(
        (count($flush_cards) >= 5) &&
        (count($straight_cards) >= 5) &&
        ($straight_cards[0]->rank == $flush_cards[0]->rank) &&
        ($straight_cards[1]->rank == $flush_cards[1]->rank) &&
        ($straight_cards[2]->rank == $flush_cards[2]->rank) &&
        ($straight_cards[3]->rank == $flush_cards[3]->rank) &&
        ($straight_cards[4]->rank == $flush_cards[4]->rank) 
    ){
        return package_best_five($rank_list, 'straight_flush');
    }

    //check for four of a kind
    $four_kind = check_four_kind($rank_list);
    if (count($four_kind) == 5){
        return package_best_five($four_kind, 'four_of_a_kind');
    }
    
    //check for full house
    $full_house = check_full_house($rank_list);

    if(count($full_house) == 5){
        return package_best_five($full_house, 'full_house');
    }

    //check flush
    if(count($flush_cards) >= 5){
        return package_best_five($flush_cards, 'flush');
    }

    //check straight
    if(count($straight_cards) >= 5){
        return package_best_five($straight_cards, 'straight');
    }

    //check three of a kind
    $three_kind = get_three_kind_list($rank_list);

    if (count($three_kind) >= 1){
        usort($three_kind, fn($card1, $card2) => $card2[0]->rank <=> $card1[0]->rank);
        return package_best_five($three_kind[0], 'three_of_a_kind');
    }

    //check for two pair
    $two_kind = get_two_kind_list($rank_list);

    if(count($two_kind) >= 2){

        $out_cards = [];
        usort($two_kind, fn($card1, $card2) => $card2[0]->rank <=> $card1[0]->rank);
        $out_cards[] = $two_kind[0][0];
        $out_cards[] = $two_kind[0][1];
        $filtered = array_values(array_filter($rank_list, fn($card) => !($card->rank == $two_kind[0][0]->rank)));

        $out_cards[] = $two_kind[1][0];
        $out_cards[] = $two_kind[1][1];
        $filtered = array_values(array_filter($filtered, fn($card) => !($card->rank == $two_kind[0][0]->rank)));
        $out_cards[] = $filtered[0];

        return package_best_five($out_cards, 'two_pair');
    }

    //check one pair
    if (count($two_kind) == 1){
        return package_best_five($two_kind[0], 'one_pair');
    }

    //else means just high card
    return package_best_five($rank_list, 'high_card');

}

function translate_card_to_num($card_string){

    global $suits;
    global $ranks;

    //echo count($card_string) . "\n";

   // echo "data: mk0\n\n";
    $rank = $card_string[0];
   // echo "data: mk1\n\n";
    $rank_num = $ranks[$rank];
   // echo "data: mk2\n\n";
    $suit = $card_string[1];
   // echo "data: mk3\n\n";
    $suit_num = $suits[$suit];
   // echo "data: mk4\n\n";

    $card = new card($suit_num, $rank_num);
   // echo "data: end of tranlate\n\n";
    //echo $card->rank . "\n";

    return $card;
}

function translate_card_from_num($card_numeric){

    global $ranks;
    global $suits;

    $suit = suit_from_numeric($card_numeric);
    $rank = rank_from_numeric($card_numeric);

    return (array_search($rank, $ranks) . array_search($suit, $suits));
}

function rank_from_numeric($card_numeric){
    return ($card_numeric->rank % 100);
}

function suit_from_numeric($card_numeric){
    return intdiv($card_numeric->suit, 100) * 100;
}

function get_straight_list($cards_list){
    
    $out_cards = [];
    $in_a_row = 0;
    $last_card;

    foreach($cards_list as $card){

        if ($in_a_row == 0){
            $last_card = $card;
            $in_a_row += 1;
            $out_cards[] = $card;
            continue;
        }

        if ($last_card->rank == ($card->rank + 1)){
            $in_a_row += 1;
            $last_card = $card;
            $out_cards[] = $card;
        } else{
            $last_card = $card;
            $in_a_row = 1;
            $out_cards = [];
            $out_cards[] = $card;
        }

        if ($in_a_row == 5){
            return $out_cards;
        }
    }
    return [];
}

function get_flush_list($cards_list){
    //only returns non-empty list if a suit type has 5 or more cards


    // $heart = 100;
    // $diamond = 200;
    // $spade = 300;
    // $club = 400;

    $suit_list = get_suit_collections($cards_list);

    if (count($suit_list['hearts']) >= 5){
        return $suit_list['hearts'];
    }

    if (count($suit_list['diamonds']) >= 5){
        return $suit_list['diamonds'];
    }

    if (count($suit_list['spades']) >= 5){
        return $suit_list['spades'];
    }

    if (count($suit_list['clubs']) >= 5){
        return $suit_list['clubs'];
    }

    return [];
}

function package_best_five($cards_list_by_rank, $hand_name){
                
    $output = [
        "best_five" => [],
        "hand_strength" => 0
    ];

    $best_five = array_slice($cards_list_by_rank, 0, 5);
    //echo "hand_strength is: " . $GLOBALS[$hand_name] . "\n";
    $output["hand_strength"] += $GLOBALS[$hand_name];
    foreach($best_five as $card){
        ($output["best_five"])[] = translate_card_from_num($card);
        $output["hand_strength"] += rank_from_numeric($card);
    }

    //echo "hand_strength_2 is: " . $output['hand_strength'] . "\n";

    return $output;
}

function check_four_kind($cards_list){

    $out_cards = [];

    foreach($cards_list as $card1){

        foreach($cards_list as $card2){
            if($card1->rank == $card2->rank){
                $out_cards[] = $card2;
            }
        }

        if(count($out_cards) == 4){
            $high_card = 0;

            $filtered = array_values(array_filter($cards_list, fn($card) => !($card->rank == $card1->rank)));
            $out_cards[] = $filtered[0];
            return $out_cards;
        }else{
            $out_cards = [];
        }
    }

    return [];

}

function check_full_house($cards_list){

    $three_kinds = get_three_kind_list($cards_list);
    $two_kinds = get_two_kind_list($cards_list);

    $out_list = [];
    if (!count($three_kinds) >= 1 || !count($two_kinds) >= 2){
        return [];
    }

    //get three kind
    if (count($three_kinds) == 2){
        if($three_kinds[0][0]->rank > $three_kinds[1][0]->rank){
            $out_list = array_slice($three_kinds[0], 0, 3);
        }else{
            $out_list = array_slice($three_kinds[1], 0, 3);
        }
    } else{
        $out_list = array_slice($three_kinds[0], 0, 3);
    }

    //get two kind
    $high_index = -1;
    $high_rank = 0;
    $ctr = -1;
    foreach($two_kinds as $dbl){
        $ctr += 1;
        if ($high_index == -1 && $dbl[0]->rank != $out_list[0]->rank){
            $high_index = $ctr;
            $high_rank = $dbl[0]->rank;
            continue;
        }

        if($dbl[0]->rank > $high_rank && $dbl[0]->rank != $out_list[0]->rank){
            $high_index = 0;
            $high_rank = $dbl[0]->rank;
            continue;
        }
    }
    $out_list[] = $two_kinds[$high_index][0];
    $out_list[] = $two_kinds[$high_index][1];
    
    return $out_list;

}

function get_three_kind_list($cards_list){
    //will return a list of three of a kind lists
    //can be at most two three of a kinds
    $out_list = [];

    $tmp_list = [];
    $three_kind_found_rank = [];
    foreach($cards_list as $card1){

        if (!in_array($card1->rank, $three_kind_found_rank)){
            foreach($cards_list as $card2){
                if($card1->rank == $card2->rank ){
                    $tmp_list[] = $card2;
                }
            }

            if(count($tmp_list) == 3){

                //adding first high cards
                $filtered = array_values(array_filter($cards_list, fn($card) => !($card->rank == $tmp_list[0]->rank)));

                $three_kind_found_rank[] = $tmp_list[0]->rank;
                $tmp_list[] = $filtered[0];
                $tmp_list[] = $filtered[1];
                $out_list[] = $tmp_list;
                $tmp_list = [];
            }
            $tmp_list = [];
        }
        
    }
    return $out_list;
}

function get_two_kind_list($cards_list){
    //will return a list of three of a kind lists
    //can be at most two three of a kinds
    $out_list = [];

    $tmp_list = [];
    $three_kind_found_rank = [];
    foreach($cards_list as $card1){

        if (!in_array($card1->rank, $three_kind_found_rank)){
            foreach($cards_list as $card2){
                if($card1->rank == $card2->rank ){
                    $tmp_list[] = $card2;
                }
            }

            if(count($tmp_list) == 2){

                //adding first high cards
                $filtered = array_values(array_filter($cards_list, fn($card) => !($card->rank == $tmp_list[0]->rank)));

                $three_kind_found_rank[] = $tmp_list[0]->rank;
                $tmp_list[] = $filtered[0];
                $tmp_list[] = $filtered[1];
                $tmp_list[] = $filtered[2];
                $out_list[] = $tmp_list;
                $tmp_list = [];
            }
            $tmp_list = [];
        }
        
    }
    return $out_list;
}

function get_suit_collections($cards_list){
    $out_hearts = [];
    $out_diamonds = [];
    $out_spades = [];
    $out_clubs = [];
    
    foreach($cards_list as $card){

        switch($card->suit){
            case $GLOBALS['heart']:
                $out_hearts[] = $card;
                continue 2;
            case $GLOBALS['diamond']:
                $out_diamonds[] = $card;
                continue 2;
            case $GLOBALS['spade']:
                $out_spades[] = $card;
                continue 2;
            case $GLOBALS['club']:
                $out_clubs[] = $card;
                continue 2;
        }
    }


    return [
        "hearts"=>$out_hearts,
        "diamonds"=>$out_diamonds,
        "spades"=>$out_spades,
        "clubs"=>$out_clubs
    ];
}




// $RF = ["AH", "KH", "TH", "JH", "QH"];
// $SF = ["KH", "TH", "JH", "QH", "9H"];
// $SF_low = ["2S", "3S", "4S", "5S", "6S"];
// $FK = ["2S", "2H", "2D", "2C", "3C"];
// $FH = ["AH", "AC", "AS", "2H", "2S"];
// $F = ["2H", "KH", "4H", "JH", "6H"];
// $S = ["TH", "9S", "8D", "7D", "6H"];
// $TK = ["KH", "KD", "KC", "2D", "AS"];
// $TP = ["KH", "4H", "4D", "TD", "TS"];
// $P = ["KH", "4H", "4D", "TD", "6S"];
// $H = ["KH", "QH", "4D", "TD", "6S"];

// $lowest = ["2H", "3C", "4H", "5H", "7S"];

// echo obj_hand_strength($lowest) . "\n";
// echo obj_hand_strength($RF) . "\n";
// echo obj_hand_strength($SF) . "\n";
// echo obj_hand_strength($FK) . "\n";
// echo obj_hand_strength($FH) . "\n";
// echo obj_hand_strength($F) . "\n";
// echo obj_hand_strength($S) . "\n";
// echo obj_hand_strength($TK) . "\n";
// echo obj_hand_strength($TP) . "\n";
// echo obj_hand_strength($P) . "\n";
// echo obj_hand_strength(["3H", "4D", "QH", "2D", "9S", "6C", "5D", "AS"]) . "\n";


// echo json_encode(get_best_hand($lowest)) . "\n";
// echo json_encode(get_best_hand($RF)) . "\n";
// echo json_encode(get_best_hand($SF)) . "\n";
// //echo json_encode(get_best_hand($SF_low)) . "\n";
// echo json_encode(get_best_hand($FK)) . "\n";
// echo json_encode(get_best_hand($FH)) . "\n";
// echo json_encode(get_best_hand($F)) . "\n";
// echo json_encode(get_best_hand($S)) . "\n";
// echo json_encode(get_best_hand($TK)) . "\n";
// echo json_encode(get_best_hand($TP)) . "\n";
// echo json_encode(get_best_hand($P)) . "\n";
// echo json_encode(get_best_hand($H)) . "\n";

