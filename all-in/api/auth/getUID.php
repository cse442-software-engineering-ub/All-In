<?php


$config = require './../config.php';

header('Content-Type: application/json');

// for error detection during development
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);



if ($_SERVER['REQUEST_METHOD'] === 'GET'){
    $input = file_get_contents('php://input');

    $data = (array) json_decode($input);

    if ($data == null){
        echo json_encode([
            "success" => false,
            "uid"=>"",
            "errorMsg" => "no input received"
        ]);
        exit;
    }

    if (!array_key_exists('authToken', $data)){
        echo json_encode([
            "success" => false,
            "authToken"=>"",
            "errorMsg" => "missing required fields"
        ]);
        exit;
    }

    $authToken = $data['authToken'];
    $authHash = hash('sha256', $authToken);
    try {
        $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

        $authCheck = $dbConn->prepare(
            "SELECT * FROM userAuth WHERE authToken = ?"
        );

        $authCheck->bind_param("s", $authHash);
        $authCheck->execute();

        $query_result = $authCheck->get_result();
        $rows = $query_result->num_rows;

        if ($rows == 0){
            echo json_encode([
                "success" => false,
                "uid"=> "",
                "errorMsg" => "invalid authToken"
            ]);
            $authCheck->close();
            $dbConn->close();
            exit;
        }

        foreach ($query_result as $row){
            $uid = $row['uid'];
            $expTime = $row['authExpire'];

            $currTime = new DateTime('now', new DateTimeZone('America/New_York'));
            $formatExpTime = new DateTime($expTime);

            if ($currTime < $formatExpTime){
                echo json_encode([
                    "success" => true,
                    "uid"=> $uid,
                    "errorMsg" => ""
                ]);
            } else{
                echo json_encode([
                    "success" => false,
                    "uid"=> "",
                    "errorMsg" => "authToken expired"
                ]);
            }

            $authCheck->close();
            $dbConn->close();
            exit;
        }


    } catch (mysqli_sql_exception $e){
        echo json_encode([
            "success" => false,
            "uid"=>"",
            "errorMsg" => "database error: " . $e
        ]);
        exit;
    }

}else {
    echo json_encode([
        "success" => false,
        "uid"=> "",
        "errorMsg" => "invalid request method"
    ]);
}