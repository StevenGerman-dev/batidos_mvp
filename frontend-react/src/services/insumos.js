const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')
const CLAVE_ALMACEN = 'insumos_batidos'

export const INSUMOS_BASE = [
  {
    id: 1,
    nombre: 'Pulpa de Frutilla',
    stock_actual: 15,
    unidad_medida: 'unidades',
    costo_unitario: 1.2,
    stock_minimo: 5,
    alerta_stock: false,
  },
  {
    id: 2,
    nombre: 'Leche Entera',
    stock_actual: 20,
    unidad_medida: 'litros',
    costo_unitario: 0.9,
    stock_minimo: 5,
    alerta_stock: false,
  },
  {
    id: 3,
    nombre: 'Vasos 16oz',
    stock_actual: 100,
    unidad_medida: 'unidades',
    costo_unitario: 0.35,
    stock_minimo: 20,
    alerta_stock: false,
  },
]

function leerInsumosLocales() {
  try {
    const crudo = window.localStorage.getItem(CLAVE_ALMACEN)
    if (!crudo) return [...INSUMOS_BASE]
    const insumos = JSON.parse(crudo)
    return Array.isArray(insumos) && insumos.length > 0 ? insumos : [...INSUMOS_BASE]
  } catch {
    return [...INSUMOS_BASE]
  }
}

export function actualizarStockLocal(movimientos = []) {
  const insumos = leerInsumosLocales()
  for (const movimiento of movimientos) {
    const insumo = insumos.find((item) => Number(item.id) === Number(movimiento.insumo_id))
    if (!insumo) continue
    const cantidad = Number(movimiento.cantidad)
    const stockNuevo = Number((Number(insumo.stock_actual) + movimiento.signo * cantidad).toFixed(2))
    insumo.stock_actual = Math.max(0, stockNuevo)
    insumo.alerta_stock = insumo.stock_actual <= Number(insumo.stock_minimo ?? 0)
  }
  window.localStorage.setItem(CLAVE_ALMACEN, JSON.stringify(insumos))
  return insumos
}

export async function listarInsumos() {
  const res = await fetch(`${API_URL}/insumos.php`)
  const texto = await res.text()
  let datos = null

  try {
    datos = JSON.parse(texto)
  } catch {
    throw new Error(`Respuesta no valida de insumos.php: ${texto.slice(0, 120)}`)
  }

  if (!res.ok || !datos || !Array.isArray(datos.insumos)) {
    throw new Error(datos?.mensaje || 'No se pudieron obtener los insumos desde MySQL.')
  }

  return datos.insumos
}

export async function crearInsumo(nuevoInsumo) {
  const res = await fetch(`${API_URL}/insumos.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(nuevoInsumo),
  })
  const datos = await res.json()

  if (!res.ok || !datos?.ok) {
    throw new Error(datos?.mensaje || 'No se pudo guardar el insumo en MySQL.')
  }

  return datos.insumo
}