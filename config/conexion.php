<?php
mysqli_report(MYSQLI_REPORT_OFF);
$config = require __DIR__ . '/config.php';

$conn = new mysqli($config['DB_HOST'], $config['DB_USER'], $config['DB_PASS'], $config['DB_NAME']);

if ($conn->connect_error) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(["ok" => false, "success" => false, "error" => "Error de conexión"]);
    exit;
}
$conn->set_charset('utf8mb4');