<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

session_start();

$conexion = new mysqli("localhost", "root", "", "batidos_mvp");
if ($conexion->connect_error) {
    http_response_code(500);
    echo json_encode(["ok" => false, "mensaje" => "Error de conexión a BD"]);
    exit();
}

$datos = json_decode(file_get_contents("php://input"), true);
$email = $conexion->real_escape_string(trim($datos['email'] ?? $datos['correo'] ?? ''));
$password = $datos['password'] ?? '';

if ($email === '' || $password === '') {
    http_response_code(400);
    echo json_encode(["ok" => false, "mensaje" => "Ingresa correo y contraseña"]);
    exit();
}

$resultado = $conexion->query("SELECT id, nombre, email, password, rol FROM usuarios WHERE email = '$email' LIMIT 1");

if ($resultado && $usuario = $resultado->fetch_assoc()) {
    $claveValida = password_verify($password, $usuario['password']) || $password === $usuario['password'];

    if ($claveValida) {
        echo json_encode([
            "ok" => true,
            "mensaje" => "Inicio de sesión exitoso",
            "usuario" => [
                "id" => $usuario['id'],
                "nombre" => $usuario['nombre'],
                "email" => $usuario['email'],
                "rol" => $usuario['rol']
            ]
        ]);
        $conexion->close();
        exit();
    }
}

http_response_code(401);
echo json_encode(["ok" => false, "mensaje" => "Correo o contraseña incorrectos"]);
$conexion->close();
exit();