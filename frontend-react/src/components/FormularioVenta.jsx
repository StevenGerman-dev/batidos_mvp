import { useEffect, useMemo, useState } from 'react'
import { listarInsumos } from '../services/insumos'
import { calcularMetricas, listarVentas, registrarVenta } from '../services/ventas'
import './FormularioVenta.css'

function fechaHoy() {
  const hoy = new Date()
  const offset = hoy.getTimezoneOffset() * 60000
  return new Date(hoy.getTime() - offset).toISOString().slice(0, 10)
}

export default function FormularioVenta() {
  const [fecha, setFecha] = useState(fechaHoy())
  const [producto, setProducto] = useState('')
  const [cantidad, setCantidad] = useState('')
  const [totalCobrado, setTotalCobrado] = useState('')

  const [insumosDisponibles, setInsumosDisponibles] = useState([])
  const [insumoId, setInsumoId] = useState('')
  const [cantidadUsada, setCantidadUsada] = useState('')
  const [insumosAgregados, setInsumosAgregados] = useState([])

  const [ventas, setVentas] = useState([])
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [guardando, setGuardando] = useState(false)

  const cargarTodo = async () => {
    try {
      const [listaInsumos, listaVentas] = await Promise.all([
        listarInsumos(),
        listarVentas(),
      ])
      setInsumosDisponibles(listaInsumos)
      if (listaInsumos.length > 0) {
        setInsumoId((actual) => actual || String(listaInsumos[0].id))
      }
      setVentas(listaVentas)
    } catch (err) {
      setError(err.message || 'Error al cargar datos de ventas e insumos.')
    }
  }

  useEffect(() => {
    cargarTodo()
  }, [])

  const agregarInsumo = () => {
    setError('')
    const seleccionado = insumosDisponibles.find(
      (item) => Number(item.id) === Number(insumoId)
    )
    if (!seleccionado) {
      setError('Selecciona un insumo válido.')
      return
    }

    const cant = Number(cantidadUsada)
    if (!cant || cant <= 0) {
      setError('Ingresa una cantidad usada mayor a 0.')
      return
    }

    const stockDisponible = Number(seleccionado.stock_actual)
    const yaExiste = insumosAgregados.find(
      (item) => Number(item.insumo_id) === Number(seleccionado.id)
    )
    const cantidadTotal = yaExiste
      ? Number((yaExiste.cantidad_usada + cant).toFixed(2))
      : cant

    if (cantidadTotal > stockDisponible) {
      setError(
        `Stock insuficiente de ${seleccionado.nombre}. Disponible: ${stockDisponible} ${seleccionado.unidad_medida}.`
      )
      return
    }

    if (yaExiste) {
      setInsumosAgregados((prev) =>
        prev.map((item) =>
          Number(item.insumo_id) === Number(seleccionado.id)
            ? { ...item, cantidad_usada: cantidadTotal }
            : item
        )
      )
    } else {
      setInsumosAgregados((prev) => [
        ...prev,
        {
          insumo_id: Number(seleccionado.id),
          nombre: seleccionado.nombre,
          unidad_medida: seleccionado.unidad_medida,
          costo_unitario: Number(seleccionado.costo_unitario || 0),
          cantidad_usada: cant,
        },
      ])
    }

    setCantidadUsada('')
  }

  const quitarInsumo = (id) => {
    setInsumosAgregados((prev) =>
      prev.filter((item) => Number(item.insumo_id) !== Number(id))
    )
  }

  const metricas = useMemo(
    () => calcularMetricas(Number(totalCobrado || 0), insumosAgregados),
    [totalCobrado, insumosAgregados]
  )

  const manejarSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setMensaje('')

    if (producto.trim().length < 2) {
      setError('Ingresa el nombre del batido o producto.')
      return
    }
    if (Number(cantidad) <= 0) {
      setError('La cantidad vendida debe ser mayor a 0.')
      return
    }
    if (Number(totalCobrado) < 0 || totalCobrado === '') {
      setError('Ingresa el total cobrado.')
      return
    }
    if (insumosAgregados.length === 0) {
      setError('Agrega al menos un insumo utilizado en este batido.')
      return
    }

    setGuardando(true)
    try {
      await registrarVenta({
        fecha,
        producto: producto.trim(),
        cantidad: Number(cantidad),
        totalCobrado: Number(totalCobrado),
        insumos: insumosAgregados,
      })

      setProducto('')
      setCantidad('')
      setTotalCobrado('')
      setInsumosAgregados([])
      setCantidadUsada('')
      setMensaje('Venta registrada y stock de insumos actualizado en la base de datos.')
      await cargarTodo()
    } catch (err) {
      setError(err.message || 'No se pudo guardar la venta.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section className="venta-contenedor" aria-label="Registro de ventas">
      <div className="venta-tarjeta">
        <h2>Registrar Venta</h2>
        <form onSubmit={manejarSubmit} className="venta-formulario">
          <div className="venta-grid">
            <label>
              Fecha
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                required
              />
            </label>

            <label>
              Producto
              <input
                type="text"
                placeholder="Ej. Batido de frutilla"
                value={producto}
                onChange={(e) => setProducto(e.target.value)}
                required
              />
            </label>

            <label>
              Cantidad vendida
              <input
                type="number"
                min="1"
                step="1"
                placeholder="Ej. 2"
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value)}
                required
              />
            </label>

            <label>
              Total cobrado (USD)
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Ej. 8.50"
                value={totalCobrado}
                onChange={(e) => setTotalCobrado(e.target.value)}
                required
              />
            </label>
          </div>

          <hr className="venta-separador" />

          <div className="venta-insumos">
            <h3>Insumos utilizados en este batido</h3>
            <p className="venta-subtitulo">
              Selecciona cada ingrediente, indica cuánto se usó y pulsa <strong>+ Agregar</strong>. Puedes añadir varios insumos al mismo batido.
            </p>

            <div className="venta-insumos__controles">
              <label>
                Insumo
                <select
                  value={insumoId}
                  onChange={(e) => setInsumoId(e.target.value)}
                >
                  {insumosDisponibles.map((ins) => (
                    <option key={ins.id} value={ins.id}>
                      {ins.nombre} · stock {ins.stock_actual} {ins.unidad_medida} · $
                      {Number(ins.costo_unitario || 0).toFixed(2)}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Cantidad usada
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="Ej. 1.5"
                  value={cantidadUsada}
                  onChange={(e) => setCantidadUsada(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      agregarInsumo()
                    }
                  }}
                />
              </label>

              <button
                type="button"
                className="venta-btn-agregar"
                onClick={agregarInsumo}
              >
                + Agregar
              </button>
            </div>

            {insumosAgregados.length === 0 ? (
              <div className="venta-vacio">
                Aún no agregas insumos a esta venta.
              </div>
            ) : (
              <table className="venta-tabla-insumos">
                <thead>
                  <tr>
                    <th>Insumo</th>
                    <th>Cantidad</th>
                    <th>Costo unit.</th>
                    <th>Subtotal</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {insumosAgregados.map((item) => (
                    <tr key={item.insumo_id}>
                      <td>{item.nombre}</td>
                      <td>
                        {item.cantidad_usada} {item.unidad_medida}
                      </td>
                      <td>${item.costo_unitario.toFixed(2)}</td>
                      <td>${(item.cantidad_usada * item.costo_unitario).toFixed(2)}</td>
                      <td>
                        <button
                          type="button"
                          className="venta-btn-quitar"
                          onClick={() => quitarInsumo(item.insumo_id)}
                        >
                          Quitar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="venta-resumen">
              <span>
                Costo estimado: <strong>${metricas.costo_total.toFixed(2)}</strong>
              </span>
              <span>
                Ganancia estimada: <strong>${metricas.ganancia.toFixed(2)}</strong>
              </span>
              <span>
                Margen estimado: <strong>{metricas.margen_porcentaje.toFixed(2)}%</strong>
              </span>
            </div>
          </div>

          {error && <p className="venta-error">{error}</p>}
          {mensaje && <p className="venta-exito">{mensaje}</p>}

          <div className="venta-acciones">
            <button type="submit" className="venta-btn-guardar" disabled={guardando}>
              {guardando ? 'Guardando...' : 'Guardar Venta'}
            </button>
          </div>
        </form>
      </div>

      {ventas.length > 0 && (
        <div className="venta-tarjeta">
          <h3>Historial reciente de ventas</h3>
          <div className="venta-tabla-scroll">
            <table className="venta-tabla-insumos">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Producto</th>
                  <th>Cant.</th>
                  <th>Total</th>
                  <th>Costo</th>
                  <th>Ganancia</th>
                </tr>
              </thead>
              <tbody>
                {ventas.map((v) => (
                  <tr key={v.id}>
                    <td>{String(v.fecha).slice(0, 10)}</td>
                    <td>{v.producto}</td>
                    <td>{v.cantidad}</td>
                    <td>${Number(v.total).toFixed(2)}</td>
                    <td>${Number(v.costo_total || 0).toFixed(2)}</td>
                    <td>${Number(v.ganancia || 0).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}