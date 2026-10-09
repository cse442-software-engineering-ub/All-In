<?php

$config = require './../config.php';

header('Content-Type: application/json');

ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

if ($_SERVER['REQUEST_METHOD'] != 'POST'){
    echo json_encode([
        "success"=>false,
        "errorMsg"=>'incorrect request method'
    ]);
    exit;
}

$input = file_get_contents('php://input');

$data = (array) json_decode($input);

if ($data === null){
    echo json_encode([
        "success"=>false,
        "errorMsg"=>'no input received'
    ]);
    exit;
}

$new_pass = $data['newPassword'];
$reset_token = $data['resetToken'];

if (strlen($new_pass) < 5){
    echo json_encode([
        "success"=>false,
        "errorMsg"=>'invalid password'
    ]);
    exit;
}

try{

    $hashed_token = hash('sha256', $reset_token);

    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

    $token_check = $dbConn->prepare("SELECT * FROM userAuth WHERE resetToken = ?");

    $token_check->bind_param("s", $hashed_token);

    $token_check->execute();

    $query_result = $token_check->get_result();
    $rows = $query_result->num_rows;
    $token_check->close();

    if ($rows == 0){
        echo json_encode([
            "success"=>false,
            "errorMsg"=>'invalid token'
        ]);
        $dbConn->close();
        exit;
    }

    foreach($query_result as $row){
        $expTime = $row['resetExpire'];

        $currTime = new DateTime('now', new DateTimeZone('America/New_York'));
        $formatExpTime = new DateTime($expTime, new DateTimeZone('America/New_York'));
        // $formatExpTime = DateTime::createFromFormat('Y-m-d H:i:s', $expTime);

        //$d = (($expTime->diff($currTime))->format('%a days, %h hours, and %i minutes'));

        if ($currTime > $formatExpTime){
            echo json_encode([
                "success"=>false,
                "errorMsg"=>'token expired'
            ]);
            $dbConn->close();
            exit;
        }

        $new_pass_hash = password_hash($new_pass, PASSWORD_BCRYPT);

        $password_update = $dbConn->prepare(
            "UPDATE userAuth SET passwordHash = ? WHERE resetToken = ?"
        );

        $password_update->bind_param("ss", $new_pass_hash, $hashed_token);
        $password_update->execute();
        $password_update->close();

        $clear_reset = $dbConn->prepare(
            "UPDATE userAuth SET resetToken = ?, resetExpire = ? WHERE resetToken = ?"
        );

        $blank = "";

        $clear_reset->bind_param("sss", $blank, $blank, $hashed_token);
        $clear_reset->execute();

        $clear_reset->close();
        $dbConn->close();

        echo json_encode([
            "success"=>true,
            "errorMsg"=>""
        ]);
        exit;

    }


} catch(mysqli_sql_exception $e){
    echo json_encode([
        "success"=>false,
        "errorMsg"=>"db connection failure: " . $e
    ]);
    exit;
}


