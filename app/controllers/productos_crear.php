<?php
header('Content-Type: application/json; charset=utf-8');
ini_set('display_errors', 0);
error_reporting(E_ALL);

function responder($ok, $msg) {
    echo json_encode(['ok' => $ok, 'msg' => $msg]);
    exit;
}

// Mostrar error fatal
register_shutdown_function(function () {
    $e = error_get_last();
    if ($e && in_array($e['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR])) {
        echo json_encode(['ok' => false, 'msg' => 'Error fatal: ' . $e['message'] . ' (' . basename($e['file']) . ':' . $e['line'] . ')']);
    }
});

try {
    require_once __DIR__ . '/../middleware/validar_sesion.php';
    require_once __DIR__ . '/../../config/conexion.php';

    $producto = trim($_POST['producto'] ?? '');
    $codigo   = trim($_POST['codigo'] ?? '');
    if ($producto === '') responder(false, 'Falta el nombre del producto');
    if ($codigo === '')   responder(false, 'Falta el código');
    if (!isset($_POST['stock']) || $_POST['stock'] === '') responder(false, 'Falta el stock');

    $descripcion   = $_POST['descripcion'] ?? null;
    $categoria     = $_POST['categoria'] ?? null;
    $stock         = (int)$_POST['stock'];
    $precio_compra = (int)($_POST['precio_compra'] ?? 0);
    $precio_venta  = (int)($_POST['precio_venta'] ?? 0);
    $imagen        = $_POST['imagen'] ?? null;

    $stmt = $conn->prepare("INSERT INTO productos
        (producto, descripcion, categoria, stock, codigo, precio_compra, precio_venta, imagen)
        VALUES (?,?,?,?,?,?,?,?)");
    if (!$stmt) responder(false, 'Error al preparar: ' . $conn->error);

    $stmt->bind_param("sssisiis", $producto, $descripcion, $categoria, $stock, $codigo, $precio_compra, $precio_venta, $imagen);

    if (!$stmt->execute()) responder(false, 'Error al guardar: ' . $stmt->error);

    $conn->query("UPDATE inventario_meta SET ultima_actualizacion = NOW() WHERE id=1");
    responder(true, 'OK');

} catch (Throwable $e) {
    responder(false, 'Excepción: ' . $e->getMessage());
}