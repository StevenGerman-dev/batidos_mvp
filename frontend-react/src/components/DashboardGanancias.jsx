import { useEffect, useState } from 'react'
import { registrarGasto } from '../services/gastos'
import { obtenerDashboardGanancias } from '../services/ganancias'
import './DashboardGanancias.css'

const formateadorMoneda = new Intl.NumberFormat('es-EC', {
  style: 'currency',
  currency: 'USD',
})

function fechaLocal(date = new Date()) {
  const desfase = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - desfase).toISOString().slice(0, 10)
}

function fechaHaceDias(dias) {
  const fecha = new Date()
  fecha.setDate(fecha.getDate() - dias)
  return fechaLocal(fecha)
}

function porcentaje(valor) {
  return `${Number(valor || 0).toFixed(2)}%`
}

function resumenVacio() {
  return {
    total_ventas: 0,
    total_cobrado: 0,
    total_costo: 0,
    ganancia_bruta: 0,
    costo_mermas: 0,
    total_gastos: 0,
    utilidad_neta: 0,
    margen_neto: 0,
  }
}

function gastoInicial() {
  return { fecha: fechaLocal(), concepto: '', categoria: 'Operativo', monto: '', observaciones: '' }
}

export default function DashboardGanancias() {
  const [filtros, setFiltros] = useState({ desde: '', hasta: '' })
  const [filtrosAplicados, setFiltrosAplicados] = useState({ desde: '', hasta: '' })
  const [datos, setDatos] = useState({ resumen: resumenVacio(), ventas: [], gastos: [] })
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [gasto, setGasto] = useState(gastoInicial)
  const [guardandoGasto, setGuardandoGasto] = useState(false)
  const [mensajeGasto, setMensajeGasto] = useState('')
  const [actualizacion, setActualizacion] = useState(0)

  useEffect(() => {
    let activo = true
    setCargando(true)
    setError('')

    obtenerDashboardGanancias(filtrosAplicados)
      .then((respuesta) => {
        if (activo) setDatos(respuesta)
      })
      .catch(() => {
        if (activo) setError('No se pudo calcular el dashboard de ganancias.')
      })
      .finally(() => {
        if (activo) setCargando(false)
      })

    return () => {
      activo = false
    }
  }, [filtrosAplicados, actualizacion])

  function cambiarFiltro(evento) {
    const { name, value } = evento.target
    setFiltros((previos) => ({ ...previos, [name]: value }))
  }

  function aplicarFiltros(evento) {
    evento.preventDefault()
    setFiltrosAplicados({ ...filtros })
  }

  function limpiarFiltros() {
    const vacios = { desde: '', hasta: '' }
    setFiltros(vacios)
    setFiltrosAplicados(vacios)
  }

  function aplicarRango(dias) {
    const rango =
      dias === null
        ? { desde: '', hasta: '' }
        : { desde: fechaHaceDias(dias), hasta: fechaLocal() }
    setFiltros(rango)
    setFiltrosAplicados(rango)
  }

  async function manejarGasto(evento) {
    evento.preventDefault()
    setMensajeGasto('')

    const monto = Number(gasto.monto)
    if (gasto.concepto.trim().length < 2 || !Number.isFinite(monto) || monto <= 0) {
      setMensajeGasto('Ingresa un concepto y un monto mayor a 0.')
      return
    }

    setGuardandoGasto(true)
    try {
      await registrarGasto(gasto)
      setGasto(gastoInicial())
      setMensajeGasto('Gasto registrado. La utilidad neta se recalculó.')
      setActualizacion((valor) => valor + 1)
    } catch (fallo) {
      setMensajeGasto(fallo.message || 'No se pudo registrar el gasto.')
    } finally {
      setGuardandoGasto(false)
    }
  }

  const { resumen, ventas, gastos } = datos
  const positiva = Number(resumen.utilidad_neta) >= 0

  const tarjetas = [
    { etiqueta: 'Total cobrado', valor: formateadorMoneda.format(resumen.total_cobrado) },
    { etiqueta: 'Costo de insumos', valor: formateadorMoneda.format(resumen.total_costo) },
    { etiqueta: 'Utilidad bruta', valor: formateadorMoneda.format(resumen.ganancia_bruta) },
    { etiqueta: 'Costo de mermas', valor: formateadorMoneda.format(resumen.costo_mermas) },
    { etiqueta: 'Gastos operativos', valor: formateadorMoneda.format(resumen.total_gastos) },
    {
      etiqueta: 'Utilidad neta',
      valor: formateadorMoneda.format(resumen.utilidad_neta),
      destacado: true,
      negativa: !positiva,
    },
    { etiqueta: 'Margen neto', valor: porcentaje(resumen.margen_neto) },
    { etiqueta: 'Ventas analizadas', valor: String(resumen.total_ventas ?? 0) },
  ]

  const barras = [
    { etiqueta: 'Ingresos', valor: Number(resumen.total_cobrado), tipo: 'ingreso' },
    { etiqueta: 'Insumos', valor: -Number(resumen.total_costo), tipo: 'costo' },
    { etiqueta: 'Mermas', valor: -Number(resumen.costo_mermas), tipo: 'costo' },
    { etiqueta: 'Gastos', valor: -Number(resumen.total_gastos), tipo: 'costo' },
    {
      etiqueta: 'Utilidad neta',
      valor: Number(resumen.utilidad_neta),
      tipo: positiva ? 'neto' : 'costo',
    },
  ]
  const maximaBarra = Math.max(...barras.map((barra) => Math.abs(barra.valor)), 1)

  return (
    <section className="ganancias">
      <header className="ganancias__cabecera">
        <span className="ganancias__etiqueta">Rentabilidad · SCRUM-24</span>
        <h1>Dashboard de Ganancias</h1>
        <p>
          Utilidad neta = total cobrado − costo de insumos − mermas − gastos operativos. Los costos
          quedan congelados al momento de cada venta.
        </p>
      </header>

      <section className="ganancias__panel">
        <div className="ganancias__panel-titulo">
          <h2>Período del análisis</h2>
          <div className="ganancias__atajos" aria-label="Rangos rápidos">
            <button type="button" onClick={() => aplicarRango(0)}>Hoy</button>
            <button type="button" onClick={() => aplicarRango(7)}>7 días</button>
            <button type="button" onClick={() => aplicarRango(30)}>30 días</button>
            <button type="button" onClick={() => aplicarRango(null)}>Todo</button>
          </div>
        </div>

        <form className="ganancias__filtros" onSubmit={aplicarFiltros}>
          <div className="campo">
            <label htmlFor="gan-desde">Desde</label>
            <input
              id="gan-desde"
              name="desde"
              type="date"
              value={filtros.desde}
              onChange={cambiarFiltro}
            />
          </div>
          <div className="campo">
            <label htmlFor="gan-hasta">Hasta</label>
            <input
              id="gan-hasta"
              name="hasta"
              type="date"
              value={filtros.hasta}
              onChange={cambiarFiltro}
            />
          </div>
          <div className="ganancias__filtros-acciones">
            <button type="submit" className="boton boton--primario">Aplicar filtros</button>
            <button type="button" className="boton boton--secundario" onClick={limpiarFiltros}>
              Limpiar
            </button>
          </div>
        </form>
        {cargando && <p className="ganancias__estado">Actualizando…</p>}
        {error && <p className="ganancias__error">{error}</p>}
      </section>

      <div className="ganancias__tarjetas">
        {tarjetas.map((tarjeta) => (
          <article
            key={tarjeta.etiqueta}
            className={[
              'ganancias__tarjeta',
              tarjeta.destacado ? 'ganancias__tarjeta--destacada' : '',
              tarjeta.negativa ? 'ganancias__tarjeta--negativa' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <span>{tarjeta.etiqueta}</span>
            <strong>{tarjeta.valor}</strong>
          </article>
        ))}
      </div>

      <section className="ganancias__panel">
        <div className="ganancias__panel-titulo">
          <h2>Composición de la utilidad</h2>
          <span>{formateadorMoneda.format(resumen.utilidad_neta)}</span>
        </div>
        <div className="ganancias__barras">
          {barras.map((barra) => (
            <div className="ganancias__barra" key={barra.etiqueta}>
              <span className="ganancias__barra-etiqueta">{barra.etiqueta}</span>
              <div className="ganancias__barra-pista">
                <div
                  className={`ganancias__barra-relleno ganancias__barra-relleno--${barra.tipo}`}
                  style={{ width: `${Math.max((Math.abs(barra.valor) / maximaBarra) * 100, 1)}%` }}
                />
              </div>
              <span className="ganancias__barra-valor">
                {barra.tipo === 'costo' ? '−' : ''}
                {formateadorMoneda.format(Math.abs(barra.valor))}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="ganancias__columnas">
        <div className="ganancias__panel">
          <div className="ganancias__panel-titulo">
            <h2>Gastos operativos</h2>
            <span>{formateadorMoneda.format(resumen.total_gastos)}</span>
          </div>

          <form className="ganancias__gasto-form" onSubmit={manejarGasto}>
            <div className="campo">
              <label htmlFor="gas-fecha">Fecha</label>
              <input
                id="gas-fecha"
                name="fecha"
                type="date"
                value={gasto.fecha}
                onChange={(evento) => setGasto((previo) => ({ ...previo, fecha: evento.target.value }))}
              />
            </div>
            <div className="campo">
              <label htmlFor="gas-concepto">Concepto</label>
              <input
                id="gas-concepto"
                name="concepto"
                type="text"
                placeholder="Ej. Servicio de luz"
                value={gasto.concepto}
                onChange={(evento) => setGasto((previo) => ({ ...previo, concepto: evento.target.value }))}
              />
            </div>
            <div className="campo">
              <label htmlFor="gas-categoria">Categoría</label>
              <select
                id="gas-categoria"
                name="categoria"
                value={gasto.categoria}
                onChange={(evento) => setGasto((previo) => ({ ...previo, categoria: evento.target.value }))}
              >
                <option value="Operativo">Operativo</option>
                <option value="Personal">Personal</option>
                <option value="Marketing">Marketing</option>
                <option value="Otro">Otro</option>
              </select>
            </div>
            <div className="campo">
              <label htmlFor="gas-monto">Monto (USD)</label>
              <input
                id="gas-monto"
                name="monto"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Ej. 12.50"
                value={gasto.monto}
                onChange={(evento) => setGasto((previo) => ({ ...previo, monto: evento.target.value }))}
              />
            </div>
            <div className="ganancias__gasto-acciones">
              <button type="submit" className="boton boton--primario" disabled={guardandoGasto}>
                {guardandoGasto ? 'Guardando…' : 'Registrar gasto'}
              </button>
            </div>
          </form>

          {mensajeGasto && <p className="ganancias__gasto-mensaje">{mensajeGasto}</p>}

          {gastos.length === 0 ? (
            <p className="ganancias__vacio">No hay gastos registrados en el período.</p>
          ) : (
            <ul className="ganancias__lista">
              {gastos.slice(0, 8).map((gastoItem) => (
                <li key={gastoItem.id}>
                  <span>
                    <strong>{gastoItem.concepto}</strong>
                    <small>
                      {String(gastoItem.fecha).slice(0, 10)} · {gastoItem.categoria}
                    </small>
                  </span>
                  <b>{formateadorMoneda.format(Number(gastoItem.monto))}</b>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="ganancias__panel">
          <div className="ganancias__panel-titulo">
            <h2>Detalle por venta</h2>
            <span>{ventas.length} registros</span>
          </div>

          {ventas.length === 0 && !cargando ? (
            <p className="ganancias__vacio">Registra ventas con insumos para ver la utilidad.</p>
          ) : (
            <div className="ganancias__tabla-contenedor">
              <table className="ganancias__tabla">
                <thead>
                  <tr>
                    <th scope="col">Fecha</th>
                    <th scope="col">Producto</th>
                    <th scope="col">Cobrado</th>
                    <th scope="col">Costo</th>
                    <th scope="col">Utilidad</th>
                  </tr>
                </thead>
                <tbody>
                  {ventas.slice(0, 10).map((venta) => (
                    <tr key={venta.venta_id}>
                      <td>{String(venta.fecha).slice(0, 10)}</td>
                      <td>{venta.producto}</td>
                      <td>{formateadorMoneda.format(Number(venta.total_cobrado))}</td>
                      <td>{formateadorMoneda.format(Number(venta.costo_total))}</td>
                      <td className={Number(venta.ganancia) < 0 ? 'ganancias__negativo' : ''}>
                        {formateadorMoneda.format(Number(venta.ganancia))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </section>
  )
}
