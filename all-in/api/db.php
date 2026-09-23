<?php

// require __DIR__ . '/config.php';
$config = require 'config.php';


header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

$mysqlConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

if ($mysqlConn->connect_errno) {
    http_response_code(500);
    echo json_encode(['error' => 'error connecting to database']);
    exit;
}

if ($mysqlConn->connect_error){
    die("Connection failed: " . $mysqlConn->connect_error);
}

$result = $mysqlConn->query('SELECT id, name, email FROM users');
$users = [];
while($row = $result->fetch_assoc()){
    $users[] = [
        'id' => (int)$row['id'],
        'name' => $row['name'],
        'email' => $row['email']
    ];
}


echo json_encode($users);

$mysqlConn->close();