import { useEffect, useState } from 'react'
import { obtenerHistorial } from '../services/historial'
import './Historial.css'

const formateadorMoneda = new Intl.NumberFormat('es-EC', {
  style: 'currency',
  currency: 'USD',
})

const FILTROS_VACIOS = { desde: '', hasta: '', producto: '' }

function resumenVacio() {
  return { total_ventas: 0, total_unidades: 0, total_cobrado: 0, mostrando: 0 }
}

/** Convierte "2026-11-24 15:30:00" en "24/11/2026 15:30" sin depender de la zona horaria. */
function formatearFecha(valor) {
  const partes = String(valor ?? '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/)

  if (!partes) return String(valor ?? '—')

  const [, anio, mes, dia, hora, minuto] = partes
  return hora ? `${dia}/${mes}/${anio} ${hora}:${minuto}` : `${dia}/${mes}/${anio}`
}

export default function Historial() {
  const [filtros, setFiltros] = useState(FILTROS_VACIOS)
  const [filtrosAplicados, setFiltrosAplicados] = useState(FILTROS_VACIOS)
  const [datos, setDatos] = useState({ resumen: resumenVacio(), ventas: [] })
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [abiertas, setAbiertas] = useState(() => new Set())

  useEffect(() => {
    let activo = true

    obtenerHistorial(filtrosAplicados)
      .then((respuesta) => {
        if (activo) setDatos(respuesta)
      })
      .catch((falla) => {
        if (activo) setError(falla.message || 'No se pudo obtener el historial de ventas.')
      })
      .finally(() => {
        if (activo) setCargando(false)
      })

    return () => {
      activo = false
    }
  }, [filtrosAplicados])

  function manejarCambio(evento) {
    const { name, value } = evento.target
    setFiltros((previos) => ({ ...previos, [name]: value }))
  }

  function aplicarFiltros(evento) {
    evento.preventDefault()
    setCargando(true)
    setError('')
    setFiltrosAplicados({ ...filtros })
  }

  function limpiarFiltros() {
    setCargando(true)
    setError('')
    setFiltros(FILTROS_VACIOS)
    setFiltrosAplicados(FILTROS_VACIOS)
  }

  function alternarDetalle(id) {
    setAbiertas((previas) => {
      const siguientes = new Set(previas)
      if (siguientes.has(id)) siguientes.delete(id)
      else siguientes.add(id)
      return siguientes
    })
  }

  const { resumen, ventas } = datos

  const tarjetas = [
    { etiqueta: 'Ventas', valor: String(resumen.total_ventas) },
    { etiqueta: 'Unidades vendidas', valor: String(resumen.total_unidades) },
    { etiqueta: 'Total cobrado', valor: formateadorMoneda.format(resumen.total_cobrado) },
  ]

  return (
    <section className="historial">
      <header className="historial__cabecera">
        <span className="historial__etiqueta">Transacciones</span>
        <h1>Historial de ventas</h1>
        <p>Todas las ventas registradas, de la más reciente a la más antigua.</p>
      </header>

      <form className="historial__filtros" onSubmit={aplicarFiltros}>
        <div className="campo">
          <label htmlFor="hist-desde">Desde</label>
          <input
            id="hist-desde"
            name="desde"
            type="date"
            value={filtros.desde}
            onChange={manejarCambio}
          />
        </div>
        <div className="campo">
          <label htmlFor="hist-hasta">Hasta</label>
          <input
            id="hist-hasta"
            name="hasta"
            type="date"
            value={filtros.hasta}
            onChange={manejarCambio}
          />
        </div>
        <div className="campo">
          <label htmlFor="hist-producto">Producto</label>
          <input
            id="hist-producto"
            name="producto"
            type="search"
            placeholder="Buscar producto…"
            value={filtros.producto}
            onChange={manejarCambio}
          />
        </div>
        <div className="historial__filtros-acciones">
          <button type="submit" className="boton boton--primario">
            Aplicar filtros
          </button>
          <button type="button" className="boton boton--secundario" onClick={limpiarFiltros}>
            Limpiar
          </button>
        </div>
      </form>

      {error && (
        <p className="historial__error" role="alert">
          {error}
        </p>
      )}

      <div className="historial__tarjetas">
        {tarjetas.map((tarjeta) => (
          <article key={tarjeta.etiqueta} className="historial__tarjeta">
            <span>{tarjeta.etiqueta}</span>
            <strong>{tarjeta.valor}</strong>
          </article>
        ))}
      </div>

      <section className="historial__lista" aria-busy={cargando}>
        <div className="historial__lista-cabecera">
          <h2>Transacciones</h2>
          {cargando ? (
            <span>Actualizando…</span>
          ) : (
            resumen.total_ventas > resumen.mostrando && (
              <span>
                Mostrando las {resumen.mostrando} más recientes de {resumen.total_ventas}
              </span>
            )
          )}
        </div>

        {ventas.length === 0 && !cargando ? (
          <p className="historial__vacio">
            {filtrosAplicados.desde || filtrosAplicados.hasta || filtrosAplicados.producto
              ? 'No hay ventas que coincidan con los filtros.'
              : 'Aún no hay ventas registradas. Registra una venta para verla aquí.'}
          </p>
        ) : (
          <ul className="historial__items">
            {ventas.map((venta) => {
              const abierta = abiertas.has(venta.id)
              const idDetalle = `hist-detalle-${venta.id}`
              const conGanancia = Number(venta.ganancia) >= 0

              return (
                <li key={venta.id} className="historial__item">
                  <div className="historial__fila">
                    <div className="historial__principal">
                      <strong className="historial__producto">{venta.producto}</strong>
                      <span className="historial__fecha">{formatearFecha(venta.fecha)}</span>
                    </div>
                    <div className="historial__montos">
                      <strong>{formateadorMoneda.format(Number(venta.total))}</strong>
                      <span className="historial__cantidad">
                        {venta.cantidad} {Number(venta.cantidad) === 1 ? 'unidad' : 'unidades'}
                      </span>
                    </div>
                  </div>

                  <div className="historial__meta">
                    {venta.vendedor && <span className="historial__chip">{venta.vendedor}</span>}
                    <span
                      className={`historial__chip ${conGanancia ? 'historial__chip--positivo' : 'historial__chip--negativo'}`}
                    >
                      Ganancia {formateadorMoneda.format(Number(venta.ganancia))}
                    </span>
                    <button
                      type="button"
                      className="historial__detalle-boton"
                      aria-expanded={abierta}
                      aria-controls={idDetalle}
                      onClick={() => alternarDetalle(venta.id)}
                    >
                      {abierta ? 'Ocultar detalle' : 'Ver detalle'}
                    </button>
                  </div>

                  {abierta && (
                    <div id={idDetalle} className="historial__detalle">
                      {venta.insumos?.length ? (
                        <table>
                          <thead>
                            <tr>
                              <th scope="col">Insumo</th>
                              <th scope="col">Cantidad</th>
                              <th scope="col">Costo unit.</th>
                            </tr>
                          </thead>
                          <tbody>
                            {venta.insumos.map((insumo) => (
                              <tr key={`${venta.id}-${insumo.insumo_id}`}>
                                <td>{insumo.nombre}</td>
                                <td>
                                  {insumo.cantidad_usada} {insumo.unidad_medida}
                                </td>
                                <td>{formateadorMoneda.format(Number(insumo.costo_unitario))}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      ) : (
                        <p className="historial__sin-detalle">
                          Esta venta no tiene insumos registrados.
                        </p>
                      )}
                      <p className="historial__costos">
                        Costo de insumos: <strong>{formateadorMoneda.format(Number(venta.costo_total))}</strong>
                        {' · '}
                        Margen: <strong>{Number(venta.margen_porcentaje).toFixed(2)}%</strong>
                      </p>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </section>
  )
}
