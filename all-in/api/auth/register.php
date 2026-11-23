<?php

//DOCUMENTATION:
//expected input: POST request with a JSON body, two key values pairs, {"email": ??, "password":??}
//expected output: JSON - {"success": [true/false], "errorMsg": ??} -- if anything is incorrect, or
//prevents a successful account registration, errorMsg will describe the issue




$config = require './../config.php';
require_once './uuid.php';

header('Content-Type: application/json');



//for error detection during development
// ini_set('display_errors', 1);
// ini_set('display_startup_errors', 1);
// error_reporting(E_ALL);



if ($_SERVER['REQUEST_METHOD'] === 'POST'){
    $input = file_get_contents('php://input');

    $data = (array) json_decode($input);

    if ($data == null){
        echo json_encode([
            "success" => false,
            "errorMsg" => "no input received"
        ]);
        exit;
    }

    $raw_pass = $data['password'];
    // ?? so a missing email is refused below instead of printing a PHP warning
    $raw_email = $data['email'] ?? null;

    if (strlen($raw_pass) < 5){
        echo json_encode([
            "success" => false,
            "errorMsg" => "invalid password"
        ]);
        exit;
    }

    // card 233: the email must be text, pass PHP's email check, and the part
    // after the @ must be names separated by dots ending in 2+ letters
    // (gmail.com, mail.buffalo.edu). PHP's check alone lets through
    // x@gmail.c and x@[127.0.0.1].
    if (!is_string($raw_email)
        || filter_var($raw_email, FILTER_VALIDATE_EMAIL) === false
        || !preg_match('/^([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$/', substr(strrchr($raw_email, '@'), 1))){
        echo json_encode([
            "success" => false,
            "errorMsg" => "invalid email format"
        ]);
        exit;
    }

    try{
        $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

        $email_check = $dbConn->prepare("SELECT * FROM userAuth WHERE email = ?");

        $email_check->bind_param("s", $raw_email);

        $email_check->execute();

        $query_result = $email_check->get_result();
        $rows = $query_result->num_rows;

        $email_check->close();

        if ($rows == 0){

            $passHash = password_hash($raw_pass, PASSWORD_BCRYPT);

            $uid = uuid4();

            $newUser = $dbConn->prepare(
                "INSERT INTO userAuth (email, passwordHash, uid) VALUES (?, ?, ?)"
            );

            $newUser->bind_param("sss", $raw_email, $passHash, $uid);
            $newUser->execute();
            $newUser->close();

            //TODO: fill in initial/default information for users userData table entry
            $initialBalance = 2500;
            $lifetimeGains = 0;
            $usernameDefault = explode("@", $raw_email)[0] . substr($uid, 0, 5);
            $collectables = json_encode([]);
            $title = "";
            $avatar = "";

            $newUserData = $dbConn->prepare(
                "INSERT INTO userData (uid, balance, lifetimeGains, username, collectables, title, avatar) VALUES (?, ?, ?, ?, ?, ?, ?)"
            );

            $newUserData->bind_param("siissss", 
            $uid, $initialBalance, $lifetimeGains, $usernameDefault, $collectables, $title, $avatar
            );
            $newUserData->execute();

            $newUserData->close();
            $dbConn->close();

            echo json_encode([
                "success"=>true,
                "errorMsg"=>""
            ]);



        } else {
            $dbConn->close();
            echo json_encode([
                "success" => false,
                "errorMsg" => "invalid email"
            ]);
        }

    } catch(mysqli_sql_exception $e){
        echo json_encode([
            "success"=>false,
            "errorMsg"=>"db connection failure: " . $e
        ]);
        exit;
    }
    
} else {
    if ($data == null){
        echo json_encode([
            "success" => false,
            "errorMsg" => "invalid request method"
        ]);
    }
}


