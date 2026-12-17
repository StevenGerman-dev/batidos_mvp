import { useEffect, useState } from 'react'
import { obtenerDashboardGanancias } from '../services/ganancias'
import './PantallaInicio.css'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')
const moneda = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' })
const dinero = (n) => moneda.format(Number(n))
const fecha = (d) => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-')
const numero = (v) => v == null || !Number.isFinite(Number(v)) ? null : Number(v)

function rango(periodo) {
  const hoy = new Date()
  const desde = new Date(hoy)
  if (periodo === 'Todo') return { desde: '', hasta: '' }
  if (periodo === 'Semana') desde.setDate(hoy.getDate() - ((hoy.getDay()+6)%7))
  if (periodo === 'Mes') desde.setDate(1)
  return { desde: fecha(desde), hasta: fecha(hoy) }
}

function nombreUsuario() {
  try {
    return JSON.parse(localStorage.getItem('sesion_batidos'))?.usuario?.nombre || 'Administrador'
  } catch { return 'Administrador' }
}

async function insumosDisponibles(signal) {
  const respuesta = await fetch(API_URL + '/insumos.php', { signal })
  if (!respuesta.ok) throw new Error('Inventario no disponible')
  const datos = await respuesta.json()
  if (datos?.ok === false) throw new Error('Inventario no disponible')
  const lista = [datos, datos.insumos, datos.datos, datos.data, datos.data?.insumos, datos.datos?.insumos].find(Array.isArray)
  if (!lista || lista.some(i => numero(i.stock_actual) === null)) throw new Error('Formato de inventario no reconocido')
  return lista.filter(i => Number(i.stock_actual) > 0).length
}

function Icono({ tipo }) {
  return (
    <svg width="29" height="29" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {tipo === 'ingresos' && <><ellipse cx="9" cy="6" rx="5" ry="2.5"/><path d="M4 6v4c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V6M4 10v4c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5v-4M4 14v4c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5v-4M14 9c4.3-1 7 .3 7 2v7c0 1.4-2.2 2.5-5 2.5"/></>}
      {tipo === 'ventas' && <><path d="M2 3h3l3 12h11l3-9H6"/><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/></>}
      {tipo === 'utilidad' && <><path d="M3 21v-5m6 5v-8m6 8V9m6 12V4M3 11l7-5 4 2 7-6m-5 0h5v5"/></>}
      {tipo === 'insumos' && <><path d="m12 2 9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5M12 12v10"/></>}
    </svg>
  )
}

export default function PantallaInicio() {
  const [periodo, setPeriodo] = useState('Hoy')
  const [resumen, setResumen] = useState(null)
  const [stock, setStock] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [errorStock, setErrorStock] = useState(false)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let activo = true
    setResumen(null)
    setCargando(true)
    setError('')
    obtenerDashboardGanancias(rango(periodo))
      .then(r => {
        if (!r?.resumen) throw new Error('Respuesta incompleta')
        if (activo) setResumen(r.resumen)
      })
      .catch(() => { if (activo) setError('No se pudo consultar el resumen del período.') })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [periodo, revision])

  useEffect(() => {
    let activo = true
    const ac = new AbortController()
    setStock(null)
    setErrorStock(false)
    insumosDisponibles(ac.signal)
      .then(r => { if (activo) setStock(r) })
      .catch(() => { if (activo) setErrorStock(true) })
    return () => { activo = false; ac.abort() }
  }, [revision])

  const total = numero(resumen?.total_cobrado)
  const neto = numero(resumen?.utilidad_neta)
  const ventas = numero(resumen?.total_ventas)
  const costo = resumen && ['total_costo','costo_mermas','total_gastos'].every(k => numero(resumen[k]) !== null)
    ? Number(resumen.total_costo) + Number(resumen.costo_mermas) + Number(resumen.total_gastos) : null
  const porcentaje = total > 0 && costo !== null && costo >= 0 && neto !== null && neto >= 0 && Math.abs(total - costo - neto) < 0.02
    ? Math.min(100, Math.max(0, (neto / total) * 100)) : null
  const partidas = [
    { nombre: 'Insumos', valor: numero(resumen?.total_costo) },
    { nombre: 'Mermas', valor: numero(resumen?.costo_mermas) },
    { nombre: 'Gastos operativos', valor: numero(resumen?.total_gastos) },
  ]
  const mayor = Math.max(1, ...partidas.map(p => p.valor ?? 0))
  const formatoPorcentaje = (v) => v.toLocaleString('es-EC', { maximumFractionDigits: 1 }) + '%'
  const kpis = [
    { label: 'Ingresos', valor: total === null ? '—' : dinero(total), icono:'ingresos', tono:'verde', nota: periodo },
    { label: 'Ventas registradas', valor: ventas === null ? '—' : ventas, icono:'ventas', tono:'naranja', nota: periodo },
    { label: 'Utilidad neta', valor: neto === null ? '—' : dinero(neto), icono:'utilidad', tono:neto < 0 ? 'rojo' : 'verde', nota: periodo },
    { label: 'Insumos disponibles', valor: stock === null ? '—' : stock, icono:'insumos', tono:'naranja', nota: errorStock ? 'No disponible' : 'Tipos con stock · actual' },
  ]

  return (
    <section className="carlitos">
      <header className="carlitos-hero">
        <div className="carlitos-marca">
          <h1>Batidos Carlitos</h1>
          <p className="carlitos-eslogan">¡Belleza!</p>
          <p className="carlitos-bienvenida">Bienvenido, {nombreUsuario()}</p>
        </div>
        <div className="carlitos-escena" aria-hidden="true">
          <div className="carlitos-sombra" />
          <div className="carlitos-sprite carlitos-fresa" />
          <div className="carlitos-sprite carlitos-mango" />
          <div className="carlitos-sprite carlitos-banano" />
          <div className="carlitos-sprite carlitos-pina" />
          <div className="carlitos-sprite carlitos-durazno" />
          <div className="carlitos-sprite carlitos-coco" />
          <div className="carlitos-sprite carlitos-oreo" />
          <div className="carlitos-sprite carlitos-vaso" />
          <div className="carlitos-sprite carlitos-vaso-rosa" />
          <div className="carlitos-sprite carlitos-fresa-2" />
          <i className="carlitos-destello d1" /><i className="carlitos-destello d2" /><i className="carlitos-destello d3" /><i className="carlitos-destello d4" />
        </div>
      </header>

      <div className="carlitos-controles">
        <h2>Resumen del negocio</h2>
        <div className="carlitos-periodos" aria-label="Período del resumen">
          {['Hoy','Semana','Mes','Todo'].map(p => (
            <button key={p} type="button" aria-pressed={p === periodo} onClick={() => setPeriodo(p)}>{p}</button>
          ))}
          <button type="button" className="carlitos-refrescar" onClick={() => setRevision(n => n+1)}>↻ Actualizar</button>
        </div>
      </div>
      <div className="carlitos-kpis" aria-busy={cargando}>
        {kpis.map(k => (
          <article key={k.label} className={'carlitos-kpi '+k.tono}>
            <span className="carlitos-kpi-icono" aria-hidden="true"><Icono tipo={k.icono} /></span>
            <div><span>{k.label}</span><strong>{k.valor}</strong><small>{k.nota}</small></div>
          </article>
        ))}
      </div>
      {cargando && <p className="carlitos-estado" role="status">Consultando datos…</p>}
      {error && <p className="carlitos-error" role="alert">{error}</p>}

      <div className="carlitos-graficos">
        <section className="carlitos-panel">
          <h2>Costos y gastos</h2>
          <p>{periodo} · importes registrados</p>
          <div className="carlitos-costos">
            <div className="carlitos-barras" role="group" aria-label="Costos y gastos por categoría">
              {partidas.map(p => (
                <div className="carlitos-columna" key={p.nombre}>
                  <div className="carlitos-barra-area">
                    <div className="carlitos-barra" style={{height: (Math.max(0,p.valor ?? 0)/mayor*100)+'%'}}>
                      <span>{p.valor === null ? '—' : dinero(p.valor)}</span>
                    </div>
                  </div>
                  <small>{p.nombre}</small>
                </div>
              ))}
            </div>
            <div className="carlitos-total-costos">
              <Icono tipo="ingresos" />
              <span>Total de costos y gastos</span>
              <strong>{costo === null ? '—' : dinero(costo)}</strong>
            </div>
          </div>
        </section>

        <section className="carlitos-panel">
          <h2>Utilidad neta</h2>
          <p>{periodo} · costos y utilidad neta</p>
          <div className="carlitos-donut-fila">
            <div className="carlitos-donut" style={{background: porcentaje === null ? '#e3ebe5' : 'conic-gradient(#00952f 0% '+porcentaje+'%, #ff9900 '+porcentaje+'% 100%)'}} role="img" aria-label={porcentaje === null ? 'Distribución no aplicable' : 'Utilidad: '+porcentaje.toFixed(1)+' por ciento'}>
              <div><strong>{total === null ? '—' : dinero(total)}</strong><small>Ingresos</small></div>
            </div>
            <ul className="carlitos-leyenda">
              <li><i className="verde" /><span>Utilidad neta{porcentaje === null ? "" : " (" + formatoPorcentaje(porcentaje) + ")"}<strong>{neto === null ? '—' : dinero(neto)}</strong></span></li>
              <li><i className="naranja" /><span>Costos y gastos{porcentaje === null ? "" : " (" + formatoPorcentaje(100 - porcentaje) + ")"}<strong>{costo === null ? '—' : dinero(costo)}</strong></span></li>
            </ul>
          </div>
          {resumen && porcentaje === null && <p className="carlitos-estado">{total === 0 ? 'No hay ingresos en este período.' : 'No se puede representar la distribución con estos valores.'}</p>}
        </section>
      </div>
      {errorStock && <p className="carlitos-estado">No se pudo consultar el inventario real. No se muestran datos de demostración.</p>}
    </section>
  )
}
