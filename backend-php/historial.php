<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';

/**
 * SCRUM-10: Historial de transacciones.
 *
 * GET /historial.php
 *   Parámetros opcionales:
 *     desde    (YYYY-MM-DD)  fecha inicial, inclusive
 *     hasta    (YYYY-MM-DD)  fecha final, inclusive
 *     producto (texto)       búsqueda parcial por nombre de producto
 *     limite   (1 a 500)     máximo de ventas a devolver (por defecto 100)
 *
 * Devuelve las ventas más recientes primero, con el vendedor, el costo,
 * la ganancia y el detalle de insumos usados en cada venta. El resumen
 * se calcula sobre TODAS las ventas que cumplen los filtros, no solo
 * sobre las devueltas.
 */
configurarCors();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    responder(405, ['ok' => false, 'mensaje' => 'Método no permitido.']);
}

$conexion = conectarBaseDatos();

$condiciones = [];
$parametros = [];

$desde = isset($_GET['desde']) ? trim((string) $_GET['desde']) : '';
$hasta = isset($_GET['hasta']) ? trim((string) $_GET['hasta']) : '';
$producto = isset($_GET['producto']) ? trim((string) $_GET['producto']) : '';
$limite = isset($_GET['limite']) && is_numeric($_GET['limite']) ? (int) $_GET['limite'] : 100;
$limite = max(1, min(500, $limite));

if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $desde)) {
    $condiciones[] = 'DATE(v.fecha) >= ?';
    $parametros[] = $desde;
}

if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $hasta)) {
    $condiciones[] = 'DATE(v.fecha) <= ?';
    $parametros[] = $hasta;
}

if ($producto !== '') {
    $condiciones[] = 'v.producto LIKE ?';
    $parametros[] = '%' . $producto . '%';
}

$filtroSql = $condiciones === [] ? '' : ' WHERE ' . implode(' AND ', $condiciones);

try {
    // 1) Resumen de todas las ventas que cumplen los filtros.
    $consultaResumen = $conexion->prepare(
        'SELECT COUNT(*) AS total_ventas,
                COALESCE(SUM(v.cantidad), 0) AS total_unidades,
                COALESCE(SUM(v.total), 0.00) AS total_cobrado
         FROM ventas v' . $filtroSql
    );

    if ($parametros !== []) {
        $consultaResumen->bind_param(str_repeat('s', count($parametros)), ...$parametros);
    }

    $consultaResumen->execute();
    $filaResumen = $consultaResumen->get_result()->fetch_assoc() ?: [];

    // 2) Ventas más recientes primero, con el nombre del vendedor.
    $consultaVentas = $conexion->prepare(
        'SELECT v.id, v.fecha, v.producto, v.cantidad, v.total, v.usuario_id,
                u.nombre AS vendedor
         FROM ventas v
         LEFT JOIN usuarios u ON u.id = v.usuario_id' . $filtroSql . '
         ORDER BY v.fecha DESC, v.id DESC
         LIMIT ?'
    );

    $parametrosVentas = $parametros;
    $parametrosVentas[] = $limite;
    $consultaVentas->bind_param(
        str_repeat('s', count($parametros)) . 'i',
        ...$parametrosVentas
    );

    $consultaVentas->execute();
    $resultadoVentas = $consultaVentas->get_result();
} catch (Throwable $error) {
    responder(500, [
        'ok' => false,
        'mensaje' => 'No se pudo consultar el historial.',
        'detalle' => $error->getMessage(),
    ]);
}

$ventas = [];
$idsVentas = [];

while ($fila = $resultadoVentas->fetch_assoc()) {
    $id = (int) $fila['id'];
    $idsVentas[] = $id;
    $ventas[$id] = [
        'id' => $id,
        'fecha' => $fila['fecha'],
        'producto' => $fila['producto'],
        'cantidad' => (int) $fila['cantidad'],
        'total' => (float) $fila['total'],
        'usuario_id' => $fila['usuario_id'] === null ? null : (int) $fila['usuario_id'],
        'vendedor' => $fila['vendedor'],
        'costo_total' => 0.0,
        'ganancia' => 0.0,
        'margen_porcentaje' => 0.0,
        'insumos' => [],
    ];
}

// 3) Detalle de insumos de las ventas devueltas (una sola consulta).
if ($idsVentas !== []) {
    try {
        $marcadores = implode(',', array_fill(0, count($idsVentas), '?'));
        $consultaDetalle = $conexion->prepare(
            "SELECT dv.venta_id, dv.insumo_id, i.nombre, i.unidad_medida, dv.cantidad_usada,
                    COALESCE(NULLIF(dv.costo_unitario, 0.00), i.costo_unitario) AS costo_unitario
             FROM detalle_ventas dv
             INNER JOIN insumos i ON i.id = dv.insumo_id
             WHERE dv.venta_id IN ({$marcadores})
             ORDER BY dv.id ASC"
        );
        $consultaDetalle->bind_param(str_repeat('i', count($idsVentas)), ...$idsVentas);
        $consultaDetalle->execute();
        $resultadoDetalle = $consultaDetalle->get_result();
    } catch (Throwable $error) {
        responder(500, [
            'ok' => false,
            'mensaje' => 'No se pudo consultar el detalle de las ventas.',
            'detalle' => $error->getMessage(),
        ]);
    }

    while ($fila = $resultadoDetalle->fetch_assoc()) {
        $ventaId = (int) $fila['venta_id'];
        $cantidadUsada = (float) $fila['cantidad_usada'];
        $costoUnitario = (float) $fila['costo_unitario'];

        $ventas[$ventaId]['insumos'][] = [
            'insumo_id' => (int) $fila['insumo_id'],
            'nombre' => $fila['nombre'],
            'unidad_medida' => $fila['unidad_medida'],
            'cantidad_usada' => $cantidadUsada,
            'costo_unitario' => $costoUnitario,
        ];
        $ventas[$ventaId]['costo_total'] += $cantidadUsada * $costoUnitario;
    }
}

foreach ($ventas as &$venta) {
    $venta['costo_total'] = round($venta['costo_total'], 2);
    $venta['ganancia'] = round($venta['total'] - $venta['costo_total'], 2);
    $venta['margen_porcentaje'] = $venta['total'] > 0
        ? round(($venta['ganancia'] / $venta['total']) * 100, 2)
        : 0.0;
}
unset($venta);

$totalVentas = (int) ($filaResumen['total_ventas'] ?? 0);

responder(200, [
    'ok' => true,
    'resumen' => [
        'total_ventas' => $totalVentas,
        'total_unidades' => (int) ($filaResumen['total_unidades'] ?? 0),
        'total_cobrado' => round((float) ($filaResumen['total_cobrado'] ?? 0), 2),
        'mostrando' => count($ventas),
    ],
    'ventas' => array_values($ventas),
]);
