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
        "SELECT host_id FROM playerLobbies WHERE lobby_id = ?"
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
        fail("you cannot delete other's lobbies", 401);
    }
    $owner_check->close();

    $delete_lobby = $dbConn->prepare(
        "DELETE FROM playerLobbies WHERE lobby_id = ?"
    );

    $delete_lobby->bind_param("s", $lobby_id);
    $delete_lobby->execute();

    echo json_encode([
        "success"=>true
    ]);
    $delete_lobby->close();
    $dbConn->close();

    

}catch(mysqli_sql_exception $e){
    fail("database error" . $e, 500);
}
