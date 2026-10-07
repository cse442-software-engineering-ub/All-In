<?php
// GET api/settings.php?uid=<uid>
// Returns a player's saved settings from userData.settings:
//   200 {"settings": {...}}  saved settings
//   200 {"settings": null}   nothing saved yet, or the column doesn't exist
//                            yet (see migrations/add_settings_to_userData.sql);
//                            the front end then uses its defaults
//   400 / 404 / 500          {"error": "..."}
// TODO: once login exists, take the uid from the session instead of the URL.

$config = require 'config.php';

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

$uid = $_GET['uid'] ?? '';
if ($uid === '' || strlen($uid) > 36) {
    http_response_code(400);
    echo json_encode(['error' => 'uid is required']);
    exit;
}

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

try {
    $mysqlConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);
} catch (mysqli_sql_exception $e) {
    http_response_code(500);
    echo json_encode(['error' => 'error connecting to database']);
    exit;
}

try {
    $stmt = $mysqlConn->prepare('SELECT settings FROM userData WHERE uid = ?');
    $stmt->bind_param('s', $uid);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
} catch (mysqli_sql_exception $e) {
    // 1054 = unknown column: the settings column hasn't been added yet.
    if ($e->getCode() === 1054) {
        echo json_encode(['settings' => null]);
    } else {
        http_response_code(500);
        echo json_encode(['error' => 'error reading settings']);
    }
    $mysqlConn->close();
    exit;
}

if ($row === null) {
    http_response_code(404);
    echo json_encode(['error' => 'user not found']);
} else {
    $settings = $row['settings'] === null ? null : json_decode($row['settings'], true);
    echo json_encode(['settings' => $settings]);
}

$mysqlConn->close();
