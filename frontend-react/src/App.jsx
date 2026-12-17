import { useState, useEffect } from 'react'
import Login from './components/Login.jsx'
import PantallaInicio from './components/PantallaInicio.jsx'
import FormularioVenta from './components/FormularioVenta.jsx'
import PanelInventario from './components/PanelInventario.jsx'
import Rentabilidad from './components/Rentabilidad.jsx'
import DashboardGanancias from './components/DashboardGanancias.jsx'
import RegistroMermas from './components/RegistroMermas.jsx'
import Historial from './components/Historial.jsx'

const MODULOS = [
  { id: 'inicio', etiqueta: 'Inicio' },
  { id: 'ventas', etiqueta: 'Ventas', componente: FormularioVenta },
  { id: 'inventario', etiqueta: 'Inventario', componente: PanelInventario },
  { id: 'rentabilidad', etiqueta: 'Rentabilidad', componente: Rentabilidad },
  { id: 'ganancias', etiqueta: 'Ganancias', componente: DashboardGanancias },
  { id: 'mermas', etiqueta: 'Mermas', componente: RegistroMermas },
  { id: 'historial', etiqueta: 'Historial', componente: Historial },
]

function App() {
  const [usuario, setUsuario] = useState(null)
  const [moduloActivo, setModuloActivo] = useState('inicio')

  useEffect(() => {
    const sesionGuardada = JSON.parse(localStorage.getItem('sesion_batidos'))
    if (sesionGuardada) {
      if (Date.now() < sesionGuardada.expira_en) {
        setUsuario(sesionGuardada.usuario)
      } else {
        localStorage.removeItem('sesion_batidos')
        alert('Tu sesión ha expirado. Inicia sesión nuevamente.')
      }
    }
  }, [])

  const cerrarSesion = () => {
    localStorage.removeItem('sesion_batidos')
    setUsuario(null)
    setModuloActivo('inicio')
  }

  if (!usuario) {
    return <Login onLoginExitoso={setUsuario} />
  }

  const ModuloActual = MODULOS.find((modulo) => modulo.id === moduloActivo)?.componente

  return (
    <div>
      <header className="app-header">
        <div className="app-marca">
          <span className="app-logo" aria-hidden="true" />
          <strong>Batidos Carlitos</strong>
        </div>

        <div className="app-cuenta">
          <span className="app-usuario" title={usuario.rol}>
            {usuario.nombre}
          </span>

          <button type="button" onClick={cerrarSesion}>
            Cerrar sesión
          </button>
        </div>
    </header>

      <nav className="app-nav" aria-label="Módulos del sistema">
        {MODULOS.map((modulo) => (
          <button
            key={modulo.id}
            type="button"
            className={modulo.id === moduloActivo ? 'app-nav__activo' : ''}
            onClick={() => setModuloActivo(modulo.id)}
            aria-current={modulo.id === moduloActivo ? 'page' : undefined}
          >
            {modulo.etiqueta}
          </button>
        ))}
      </nav>

      <main className="app">
        {moduloActivo === 'inicio' || !ModuloActual ? (
          <PantallaInicio onSeleccionarModulo={setModuloActivo} />
        ) : (
          <ModuloActual />
        )}
      </main>
    </div>
  )
}

export default App