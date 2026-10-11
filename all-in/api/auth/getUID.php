<?php


$config = require './../config.php';

// for error detection during development
// ini_set('display_errors', 1);
// ini_set('display_startup_errors', 1);
// error_reporting(E_ALL);


function getUID($authToken){
    global $config;
    if(!is_string($authToken)){
        return [
            "success"=>false,
            "uid"=>"",
            "errorMsg"=>"invalid input"
        ];
    }

    try{
        $authHash = hash('sha256', $authToken);

        $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

        $authCheck = $dbConn->prepare(
            "SELECT * FROM userAuth WHERE authToken = ?"
        );

        $authCheck->bind_param("s", $authHash);
        $authCheck->execute();

        $query_result = $authCheck->get_result();
        $rows = $query_result->num_rows;

        if ($rows == 0){
            $authCheck->close();
            $dbConn->close();
            return [
                "success" => false,
                "uid"=> "",
                "errorMsg" => "invalid authToken"
            ];
            
            exit;
        }

        foreach ($query_result as $row){
            $uid = $row['uid'];
            $expTime = $row['authExpire'];

            $currTime = new DateTime('now', new DateTimeZone('America/New_York'));
            // an empty or unreadable expiry counts as expired instead of
            // crashing the reply
            try {
                $formatExpTime = new DateTime($expTime ?? 'invalid', new DateTimeZone('America/New_York'));
            } catch (Exception $e) {
                $formatExpTime = $currTime;
            }

            $authCheck->close();
            $dbConn->close();

            if ($currTime < $formatExpTime){
                return [
                    "success" => true,
                    "uid"=> $uid,
                    "errorMsg" => ""
                ];
            } else{
                return [
                    "success" => false,
                    "uid"=> "",
                    "errorMsg" => "authToken expired"
                ];
            }

            
            exit;
        }


    } catch (mysqli_sql_exception $e){
        return [
            "success" => false,
            "uid"=>"",
            "errorMsg" => "database error: " . $e
        ];
    }

}