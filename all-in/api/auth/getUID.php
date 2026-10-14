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
            // only the exact format login.php writes counts; anything else
            // (NULL, '', 'now', 'notadate', 2026-02-31) is treated as expired
            // instead of crashing or being read as a valid date
            $formatExpTime = is_string($expTime)
                ? DateTime::createFromFormat('!Y-m-d H:i:s', $expTime, new DateTimeZone('America/New_York'))
                : false;
            $parseErrors = DateTime::getLastErrors();
            if ($formatExpTime === false
                || ($parseErrors !== false && ($parseErrors['warning_count'] > 0 || $parseErrors['error_count'] > 0))){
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