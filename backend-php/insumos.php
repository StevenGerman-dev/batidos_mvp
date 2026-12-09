<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';

configurarCors();

$metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$conexion = conectarBaseDatos();

if ($metodo === 'GET') {
    $resultado = $conexion->query(
        "SELECT id, nombre, stock_actual, unidad_medida, costo_unitario, stock_minimo,
                CASE WHEN stock_actual <= stock_minimo THEN 1 ELSE 0 END AS alerta_stock
         FROM insumos
         ORDER BY nombre ASC"
    );

    $insumos = [];
    if ($resultado) {
        while ($fila = $resultado->fetch_assoc()) {
            $insumos[] = [
                'id' => (int) $fila['id'],
                'nombre' => $fila['nombre'],
                'stock_actual' => (float) $fila['stock_actual'],
                'unidad_medida' => $fila['unidad_medida'],
                'costo_unitario' => (float) $fila['costo_unitario'],
                'stock_minimo' => (float) $fila['stock_minimo'],
                'alerta_stock' => (bool) $fila['alerta_stock'],
            ];
        }
    }

    responder(200, ['ok' => true, 'insumos' => $insumos]);
}

if ($metodo !== 'POST') {
    responder(405, ['ok' => false, 'mensaje' => 'Metodo no permitido.']);
}

$datos = leerCuerpo();
$nombre = texto($datos, 'nombre');
$unidad = texto($datos, 'unidad_medida', 'unidades');
$stockActual = numero($datos, 'stock_actual');
$stockMinimo = numero($datos, 'stock_minimo');
$costoUnitario = numero($datos, 'costo_unitario');

if (mb_strlen($nombre) < 2) {
    responder(422, ['ok' => false, 'mensaje' => 'El nombre del insumo debe tener al menos 2 caracteres.']);
}

if ($stockActual < 0 || $stockMinimo < 0 || $costoUnitario < 0) {
    responder(422, ['ok' => false, 'mensaje' => 'Los valores numericos no pueden ser negativos.']);
}

$stmt = $conexion->prepare(
    'INSERT INTO insumos (nombre, stock_actual, unidad_medida, costo_unitario, stock_minimo) VALUES (?, ?, ?, ?, ?)'
);
$stmt->bind_param('sdsdd', $nombre, $stockActual, $unidad, $costoUnitario, $stockMinimo);
$stmt->execute();
$nuevoId = (int) $conexion->insert_id;

responder(201, [
    'ok' => true,
    'insumo' => [
        'id' => $nuevoId,
        'nombre' => $nombre,
        'stock_actual' => $stockActual,
        'unidad_medida' => $unidad,
        'costo_unitario' => $costoUnitario,
        'stock_minimo' => $stockMinimo,
        'alerta_stock' => $stockActual <= $stockMinimo,
    ],
]);