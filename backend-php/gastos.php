<?php
declare(strict_types=1);

/**
 * Gastos operativos del negocio. Se usan para calcular la utilidad neta:
 * utilidad_neta = total_cobrado - costo_insumos - costo_mermas - gastos
 */
require_once __DIR__ . '/config.php';

configurarCors();

$metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$conexion = conectarBaseDatos();

if ($metodo === 'GET') {
    $condiciones = [];
    $parametros = [];

    $desde = isset($_GET['desde']) ? trim((string) $_GET['desde']) : '';
    $hasta = isset($_GET['hasta']) ? trim((string) $_GET['hasta']) : '';

    if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $desde)) {
        $condiciones[] = 'DATE(g.fecha) >= ?';
        $parametros[] = $desde;
    }

    if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $hasta)) {
        $condiciones[] = 'DATE(g.fecha) <= ?';
        $parametros[] = $hasta;
    }

    $sql = 'SELECT g.id, g.fecha, g.concepto, g.categoria, g.monto,
                   g.observaciones, g.usuario_id, u.nombre AS usuario
            FROM gastos g
            LEFT JOIN usuarios u ON u.id = g.usuario_id';

    if ($condiciones !== []) {
        $sql .= ' WHERE ' . implode(' AND ', $condiciones);
    }

    $sql .= ' ORDER BY g.fecha DESC, g.id DESC';

    try {
        $sentencia = $conexion->prepare($sql);

        if ($parametros !== []) {
            $sentencia->bind_param(str_repeat('s', count($parametros)), ...$parametros);
        }

        $sentencia->execute();
        $resultado = $sentencia->get_result();
    } catch (Throwable $error) {
        responder(500, [
            'ok' => false,
            'mensaje' => 'No se pudo listar los gastos.',
            'detalle' => $error->getMessage(),
        ]);
    }

    $gastos = [];
    while ($fila = $resultado->fetch_assoc()) {
        $gastos[] = [
            'id' => (int) $fila['id'],
            'fecha' => $fila['fecha'],
            'concepto' => $fila['concepto'],
            'categoria' => $fila['categoria'],
            'monto' => (float) $fila['monto'],
            'observaciones' => $fila['observaciones'],
            'usuario_id' => $fila['usuario_id'] === null ? null : (int) $fila['usuario_id'],
            'usuario' => $fila['usuario'],
        ];
    }

    responder(200, ['ok' => true, 'gastos' => $gastos]);
}

if ($metodo === 'POST') {
    $datos = leerCuerpo();

    $concepto = texto($datos, 'concepto');
    $categoria = texto($datos, 'categoria', 'Operativo');
    $fecha = normalizarFecha(texto($datos, 'fecha', date('Y-m-d')));
    $monto = numero($datos, 'monto');
    $observaciones = texto($datos, 'observaciones');
    $usuarioId = enteroOpcional($datos, 'usuario_id');

    $errores = [];
    if ($concepto === '') {
        $errores[] = 'El concepto del gasto es obligatorio.';
    }
    if ($monto <= 0) {
        $errores[] = 'El monto debe ser mayor a 0.';
    }
    if (!preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $fecha)) {
        $errores[] = 'La fecha no es válida.';
    }

    if ($errores !== []) {
        responder(422, ['ok' => false, 'errores' => $errores]);
    }

    try {
        $sentencia = $conexion->prepare(
            'INSERT INTO gastos (fecha, concepto, categoria, monto, observaciones, usuario_id)
             VALUES (?, ?, ?, ?, ?, NULLIF(?, \'\'))',
        );

        $sentencia->bind_param(
            'sssdss',
            $fecha,
            $concepto,
            $categoria,
            $monto,
            $observaciones,
            $usuarioId ?? '',
        );
        $sentencia->execute();
        $id = $sentencia->insert_id;
    } catch (Throwable $error) {
        responder(500, [
            'ok' => false,
            'mensaje' => 'No se pudo registrar el gasto.',
            'detalle' => $error->getMessage(),
        ]);
    }

    responder(201, [
        'ok' => true,
        'gasto' => [
            'id' => $id,
            'fecha' => $fecha,
            'concepto' => $concepto,
            'categoria' => $categoria,
            'monto' => $monto,
            'observaciones' => $observaciones,
            'usuario_id' => $usuarioId,
        ],
    ]);
}

responder(405, ['ok' => false, 'mensaje' => 'Método no permitido.']);
