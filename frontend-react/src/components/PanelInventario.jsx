import { useEffect, useState } from 'react'
import { crearInsumo, listarInsumos } from '../services/insumos'
import './PanelInventario.css'

const vacio = {
  nombre: '',
  unidad_medida: 'unidades',
  stock_actual: '',
  stock_minimo: '',
  costo_unitario: '',
}

export default function PanelInventario() {
  const [insumos, setInsumos] = useState([])
  const [formulario, setFormulario] = useState(vacio)
  const [mensaje, setMensaje] = useState('')
  const [cargando, setCargando] = useState(true)

  const cargarDatos = async () => {
    try {
      const lista = await listarInsumos()
      setInsumos(lista)
    } catch (error) {
      setMensaje(error.message || 'No se pudo cargar el inventario.')
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    cargarDatos()
  }, [])

  async function guardar(evento) {
    evento.preventDefault()
    setMensaje('')
    try {
      await crearInsumo({
        nombre: formulario.nombre.trim(),
        unidad_medida: formulario.unidad_medida,
        stock_actual: Number(formulario.stock_actual),
        stock_minimo: Number(formulario.stock_minimo),
        costo_unitario: Number(formulario.costo_unitario || 0),
      })
      setFormulario(vacio)
      setMensaje('Insumo guardado correctamente en la base de datos.')
      await cargarDatos()
    } catch (error) {
      setMensaje(error.message)
    }
  }

  return (
    <section className="inventario" aria-label="Control de inventario">
      <h2>Inventario de insumos</h2>
      {cargando ? (
        <p>Cargando inventario...</p>
      ) : (
        <div className="inventario__tabla">
          <table>
            <thead>
              <tr>
                <th>Insumo</th>
                <th>Disponible</th>
                <th>Minimo</th>
                <th>Costo Unit.</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {insumos.map((insumo) => {
                const bajoStock = Number(insumo.stock_actual) <= Number(insumo.stock_minimo)
                return (
                  <tr key={insumo.id}>
                    <td>{insumo.nombre}</td>
                    <td>
                      {insumo.stock_actual} {insumo.unidad_medida}
                    </td>
                    <td>{insumo.stock_minimo}</td>
                    <td>${Number(insumo.costo_unitario || 0).toFixed(2)}</td>
                    <td>
                      <span className={bajoStock ? 'inventario__bajo' : 'inventario__bien'}>
                        {bajoStock ? 'Bajo Stock' : 'Disponible'}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <h3>Registrar insumo</h3>
      <form className="inventario__form" onSubmit={guardar}>
        <label>
          Nombre
          <input
            required
            value={formulario.nombre}
            onChange={(e) => setFormulario({ ...formulario, nombre: e.target.value })}
          />
        </label>
        <label>
          Unidad
          <select
            value={formulario.unidad_medida}
            onChange={(e) => setFormulario({ ...formulario, unidad_medida: e.target.value })}
          >
            <option>unidades</option>
            <option>litros</option>
            <option>gramos</option>
            <option>kilogramos</option>
          </select>
        </label>
        <label>
          Stock inicial
          <input
            required
            type="number"
            min="0"
            step="0.01"
            value={formulario.stock_actual}
            onChange={(e) => setFormulario({ ...formulario, stock_actual: e.target.value })}
          />
        </label>
        <label>
          Stock minimo
          <input
            required
            type="number"
            min="0"
            step="0.01"
            value={formulario.stock_minimo}
            onChange={(e) => setFormulario({ ...formulario, stock_minimo: e.target.value })}
          />
        </label>
        <label>
          Costo unitario ($)
          <input
            type="number"
            min="0"
            step="0.01"
            value={formulario.costo_unitario}
            onChange={(e) => setFormulario({ ...formulario, costo_unitario: e.target.value })}
          />
        </label>
        <button type="submit">Anadir insumo</button>
      </form>
      {mensaje && <p role="status">{mensaje}</p>}
    </section>
  )
}