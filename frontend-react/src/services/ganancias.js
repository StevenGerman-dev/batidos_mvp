import { usarApi } from './api'
import { listarGastos } from './gastos'
import { listarInsumos } from './insumos'
import { listarMermas } from './mermas'
import { obtenerRentabilidad } from './rentabilidad'

function enPeriodo(fecha, filtros) {
  const dia = String(fecha ?? '').slice(0, 10)
  if (filtros.desde && dia < filtros.desde) return false
  if (filtros.hasta && dia > filtros.hasta) return false
  return true
}

function redondear(valor) {
  return Number((Number(valor) || 0).toFixed(2))
}

/**
 * Dashboard de ganancias: une la rentabilidad por venta con los costos que no
 * están dentro del detalle (mermas y gastos operativos).
 *
 * utilidad_neta = total_cobrado - costo_insumos - costo_mermas - gastos
 *
 * Con API configurada, rentabilidad.php ya devuelve los cuatro importes; en
 * modo demo se calculan aquí desde localStorage.
 */
export async function obtenerDashboardGanancias(filtros = {}) {
  const [rentabilidad, gastos] = await Promise.all([
    obtenerRentabilidad(filtros),
    listarGastos({ desde: filtros.desde, hasta: filtros.hasta }),
  ])

  const resumen = rentabilidad.resumen ?? {}

  const ingresoTotal = redondear(resumen.total_cobrado)
  const costoInsumos = redondear(resumen.total_costo)
  const utilidadBruta = redondear(resumen.ganancia_bruta ?? resumen.ganancia_total)

  let costoMermas = redondear(resumen.costo_mermas)
  let totalGastos = redondear(resumen.total_gastos)

  if (!usarApi()) {
    const [mermas, insumos] = await Promise.all([listarMermas(), listarInsumos()])

    costoMermas = redondear(
      mermas
        .filter(
          (merma) =>
            merma.tipo === 'MERMA' &&
            Number(merma.signo) === -1 &&
            enPeriodo(merma.fecha, filtros),
        )
        .reduce((suma, merma) => {
          const insumo = insumos.find((item) => Number(item.id) === Number(merma.insumo_id))
          return suma + Number(merma.cantidad || 0) * Number(insumo?.costo_unitario || 0)
        }, 0),
    )

    totalGastos = redondear(
      gastos
        .filter((gasto) => enPeriodo(gasto.fecha, filtros))
        .reduce((suma, gasto) => suma + Number(gasto.monto || 0), 0),
    )
  }

  const utilidadNeta = redondear(utilidadBruta - costoMermas - totalGastos)
  const margenNeto = ingresoTotal > 0 ? redondear((utilidadNeta / ingresoTotal) * 100) : 0

  return {
    resumen: {
      ...resumen,
      total_cobrado: ingresoTotal,
      total_costo: costoInsumos,
      ganancia_bruta: utilidadBruta,
      costo_mermas: costoMermas,
      total_gastos: totalGastos,
      utilidad_neta: utilidadNeta,
      margen_neto: margenNeto,
    },
    ventas: rentabilidad.ventas ?? [],
    gastos,
  }
}
