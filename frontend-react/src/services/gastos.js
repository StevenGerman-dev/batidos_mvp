import { request, usuarioActivoId, usarApi } from './api'

const CLAVE_ALMACEN = 'gastos_registrados'

function leerGastosLocales() {
  try {
    const crudo = window.localStorage.getItem(CLAVE_ALMACEN)
    const gastos = crudo ? JSON.parse(crudo) : []
    return Array.isArray(gastos) ? gastos : []
  } catch {
    return []
  }
}

function guardarGastosLocales(gastos) {
  window.localStorage.setItem(CLAVE_ALMACEN, JSON.stringify(gastos))
}

function filtrarPorFecha(gastos, filtros = {}) {
  return gastos.filter((gasto) => {
    const fecha = String(gasto.fecha ?? '').slice(0, 10)
    if (filtros.desde && fecha < filtros.desde) return false
    if (filtros.hasta && fecha > filtros.hasta) return false
    return true
  })
}

export async function listarGastos(filtros = {}) {
  if (usarApi()) {
    const parametros = new URLSearchParams()
    Object.entries(filtros).forEach(([clave, valor]) => {
      if (valor) parametros.set(clave, String(valor))
    })

    const sufijo = parametros.toString() ? `?${parametros}` : ''
    const datos = await request(`/gastos.php${sufijo}`)
    return datos.gastos ?? []
  }

  return filtrarPorFecha(leerGastosLocales(), filtros)
}

export async function registrarGasto(datos) {
  const gasto = {
    id: crypto.randomUUID(),
    fecha: datos.fecha,
    concepto: datos.concepto.trim(),
    categoria: datos.categoria?.trim() || 'Operativo',
    monto: Number(datos.monto),
    observaciones: (datos.observaciones ?? '').trim(),
    usuario_id: usuarioActivoId(),
    creadaEn: new Date().toISOString(),
  }

  if (usarApi()) {
    const respuesta = await request('/gastos.php', {
      method: 'POST',
      body: JSON.stringify(gasto),
    })
    return respuesta.gasto
  }

  const gastos = leerGastosLocales()
  gastos.push(gasto)
  guardarGastosLocales(gastos)
  return gasto
}
