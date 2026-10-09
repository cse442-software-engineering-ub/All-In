<?php

require_once __DIR__ . './../vendor/autoload.php';
require_once './uuid.php';
$config = require './../config.php';

header('Content-Type: application/json');

use League\OAuth2\Client\Provider\Google;
use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\SMTP;
use PHPMailer\PHPMailer\Exception;

if ($_SERVER['REQUEST_METHOD'] != 'POST'){
    echo json_encode([
        "success"=>false,
        "errorMsg"=>'incorrect request method'
    ]);
    exit;
}

$redirect_link = match ($config['env']){
    'local' => 'http://localhost/CSE442/2026-Fall/cse-442ae/#/reset-password?token=',
    'aptitude' => 'https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442ae/#/reset-password?token=',
    'cattle' => 'https://cattle.cse.buffalo.edu/CSE442/2026-Fall/cse-442ae/#/reset-password?token='
};



$input = file_get_contents('php://input');

$data = (array) json_decode($input);

if ($data === null){
    echo json_encode([
        "success"=>false,
        "errorMsg"=>'no input received'
    ]);
    exit;
}

$email = $data['email'];

try {
    $dbConn = new mysqli($config['db_host'], $config['db_user'], $config['db_pass'], $config['db_name']);

    $email_check = $dbConn->prepare("SELECT * FROM userAuth WHERE email = ?");

    $email_check->bind_param("s", $email);

    $email_check->execute();

    $query_result = $email_check->get_result();
    $rows = $query_result->num_rows;

    $email_check->close();

    if($rows == 0){
        echo json_encode([
            "success"=>false,
            "errorMsg"=>'unregistered email'
        ]);
        exit;
    }

    

    $raw_reset_token = uuid4();
    $reset_hash = hash('sha256', $raw_reset_token);

    $expTime = new DateTime('now', new DateTimeZone('America/New_York'));
        
    $expTime->modify('+15 minutes');
    $expStr = $expTime->format('Y-m-d H:i:s');

    $reset_update = $dbConn->prepare(
        "UPDATE userAuth SET resetToken = ?, resetExpire = ? WHERE email = ?"
    );

    $reset_update->bind_param("sss", $reset_hash, $expStr, $email);
    $reset_update->execute();
    $reset_update->close();
    $dbConn->close();

    $full_link = $redirect_link . $raw_reset_token;

    $mail = new PHPMailer(true);

    //Configure an SMTP
    $mail->isSMTP();
    $mail->Host = 'smtp.gmail.com';
    $mail->SMTPAuth = true;
    $mail->Username = 'cseteamae@gmail.com';
    $mail->Password = $config['gmail_reset_password'];
    $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
    $mail->Port = 587;

    $mail->setFrom('cseteamae@gmail.com', 'All In');

    $mail->addAddress($email);

    $mail->isHTML(true);
    $mail->Subject = 'All In password reset';
    $mail->Body = "Please click <a href=\"" . $full_link . "\">this link</a> to reset your password.";

    // Attempt to send the email
    if (!$mail->send()) {
        echo json_encode([
            "success"=>false,
            "errorMsg"=>"email sending error: " .  $mail->ErrorInfo
        ]);
    } else {
        echo json_encode([
            "success"=>true,
            "errorMsg"=>""
        ]);
    }

    

    $mail->smtpClose();

} catch(mysqli_sql_exception $e){
    echo json_encode([
        "success"=>false,
        "errorMsg"=>"db connection failure: " . $e
    ]);
    exit;
}






