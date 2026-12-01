import { request, usarApi } from './api'
import { calcularMetricas, listarVentas } from './ventas'

/**
 * SCRUM-10: servicio del Historial de transacciones.
 * Con VITE_API_URL consulta /historial.php (MySQL); sin API usa las ventas
 * guardadas en localStorage para poder hacer la demo.
 */

function construirResumen(ventas) {
  return {
    total_ventas: ventas.length,
    total_unidades: ventas.reduce((suma, venta) => suma + Number(venta.cantidad || 0), 0),
    total_cobrado: Number(
      ventas.reduce((suma, venta) => suma + Number(venta.total || 0), 0).toFixed(2),
    ),
    mostrando: ventas.length,
  }
}

function aplicarFiltrosLocales(ventas, filtros) {
  return ventas.filter((venta) => {
    const fecha = String(venta.fecha ?? '').slice(0, 10)

    if (filtros.desde && fecha < filtros.desde) return false
    if (filtros.hasta && fecha > filtros.hasta) return false

    if (filtros.producto) {
      const busqueda = filtros.producto.trim().toLowerCase()
      if (!String(venta.producto ?? '').toLowerCase().includes(busqueda)) return false
    }

    return true
  })
}

export async function obtenerHistorial(filtros = {}) {
  if (usarApi()) {
    const parametros = new URLSearchParams()

    Object.entries(filtros).forEach(([clave, valor]) => {
      if (valor) parametros.set(clave, String(valor))
    })

    const sufijo = parametros.toString() ? `?${parametros}` : ''
    const datos = await request(`/historial.php${sufijo}`)

    return {
      resumen: datos.resumen ?? construirResumen([]),
      ventas: datos.ventas ?? [],
    }
  }

  const registradas = await listarVentas()

  const ventas = aplicarFiltrosLocales(registradas, filtros)
    .map((venta) => {
      const insumos = venta.insumos ?? []
      const metricas = calcularMetricas(venta.total, insumos)

      return {
        id: venta.id,
        fecha: venta.fecha,
        producto: venta.producto,
        cantidad: Number(venta.cantidad || 0),
        total: Number(venta.total || 0),
        vendedor: venta.vendedor ?? null,
        insumos,
        ...metricas,
      }
    })
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))

  return { resumen: construirResumen(ventas), ventas }
}
