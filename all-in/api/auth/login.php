<?php

require_once __DIR__ . './../vendor/autoload.php';

$config = require './../config.php';
use Ramsey\Uuid\Uuid;

header('Content-Type: application/json');



// for error detection during development
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);



if ($_SERVER['REQUEST_METHOD'] === 'POST'){
    $input = file_get_contents('php://input');

    $data = (array) json_decode($input);

    if ($data == null){
        echo json_encode([
            "success" => false,
            "authToken"=>"",
            "errorMsg" => "no input received"
        ]);
        exit;
    }

    if (!array_key_exists('password', $data) || !array_key_exists('email', $data)){
        echo json_encode([
            "success" => false,
            "authToken"=>"",
            "errorMsg" => "missing required fields"
        ]);
        exit;
    }


    $raw_pass = $data['password'];
    $raw_email = $data['email'];

    try {
        $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

        $email_check = $dbConn->prepare("SELECT * FROM userAuth WHERE email = ?");

        $email_check->bind_param("s", $raw_email);

        $email_check->execute();

        $query_result = $email_check->get_result();
        $rows = $query_result->num_rows;

        if ($rows == 0){
            echo json_encode([
                "success" => false,
                "authToken"=> "",
                "errorMsg" => "invalid email/password"
            ]);
            $email_check->close();
            $dbConn->close();
            exit;
        }
        


        foreach ($query_result as $row){

            $passHash = $row['passwordHash'];
            $uid = $row['uid'];

            $passCheck = password_verify($raw_pass, $passHash);

            if (!$passCheck){
                echo json_encode([
                    "success" => false,
                    "authToken"=> "",
                    "errorMsg" => "invalid email/password"
                ]);
                $email_check->close();
                $dbConn->close();
                exit;
            }

            $rawAuthToken = Uuid::uuid4();
            $authHash = hash('sha256', $rawAuthToken);

            $expTime = new DateTime('now', new DateTimeZone('America/New_York'));
        
            $expTime->modify('+6 hours');
            $expStr = $expTime->format('Y-m-d H:i:s');
            

            $authUpdate = $dbConn->prepare(
                "UPDATE userAuth SET authToken = ?, authExpire = ? WHERE uid = ?"
            );

            $authUpdate->bind_param("sss", $authHash, $expStr, $uid);
            $authUpdate->execute();

            echo json_encode([
                "success"=>true,
                "authToken"=>$rawAuthToken,
                "errorMsg"=>""
            ]);
            $authUpdate->close();
            $dbConn->close();
            exit;
        }

    } catch(mysqli_sql_exception $e){
        echo json_encode([
            "success" => false,
            "authToken"=>"",
            "errorMsg" => "database error: " . $e
        ]);
        exit;
    }

    


} else {
    echo json_encode([
        "success" => false,
        "authToken"=> "",
        "errorMsg" => "invalid request method"
    ]);
}