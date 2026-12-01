# Batidos MVP

Sistema de ventas de batidos con React + Vite en el frontend y PHP + MySQL en el backend.

## Módulos

| Módulo | Descripción |
|---|---|
| **Ventas** | Registro de ventas con selección de insumos. Descuenta stock y congela el costo unitario en `detalle_ventas`. |
| **Rentabilidad** | Consulta analítica que muestra costo, ganancia y margen por producto vendido, con filtros por fecha y producto. |
| **Ganancias** | Dashboard de utilidad neta: descuenta mermas y gastos operativos de la utilidad bruta, con filtros por período y registro de gastos. |
| **Mermas** | Registro de desperdicios (descuentan stock) y ajustes de inventario (suman stock), con auditoría de stock anterior/nuevo. |

## Requisitos

- Node.js LTS y npm
- PHP 8.1+ con extensión `mysqli`
- MySQL 8+

## Backend

1. Crea la base de datos e importa `backend-php/batidos_mvp.sql`.
2. Si ya tenías la base del MVP, aplica `backend-php/migracion_rentabilidad_mermas.sql` y luego `backend-php/migracion_dashboard_ganancias.sql` (crea la tabla `gastos`).
3. Sirve la carpeta `backend-php` con Apache/WAMP en `http://localhost:8000` (o el puerto que uses).

### Variables de entorno opcionales

| Variable | Default |
|---|---|
| `DB_HOST` | `localhost` |
| `DB_PORT` | `3306` |
| `DB_NAME` | `batidos_mvp` |
| `DB_USER` | `root` |
| `DB_PASS` | vacío |
| `CORS_ORIGIN` | `*` |

### Endpoints

| Método | Ruta | Uso |
|---|---|---|
| `GET` | `/insumos.php` | Catálogo de insumos con stock y costo unitario |
| `GET` | `/ventas.php` | Historial de ventas con costo calculado |
| `POST` | `/ventas.php` | Registra venta + detalle de insumos y descuenta stock |
| `GET` | `/rentabilidad.php` | Métricas de rentabilidad y utilidad neta (acepta `desde`, `hasta`, `producto`) |
| `GET` | `/gastos.php` | Gastos operativos del período (acepta `desde`, `hasta`) |
| `POST` | `/gastos.php` | Registra un gasto operativo |
| `GET` | `/mermas.php` | Historial de mermas y ajustes |
| `POST` | `/mermas.php` | Registra merma/ajuste y actualiza stock en una transacción |

Ejemplo de `POST /ventas.php`:

```json
{
  "fecha": "2026-11-21",
  "producto": "Batido de frutilla",
  "cantidad": 2,
  "total": 8.5,
  "usuario_id": 1,
  "insumos": [
    { "insumo_id": 1, "cantidad_usada": 2 },
    { "insumo_id": 2, "cantidad_usada": 0.5 },
    { "insumo_id": 3, "cantidad_usada": 2 }
  ]
}
```

Ejemplo de `POST /mermas.php`:

```json
{
  "fecha": "2026-11-21",
  "insumo_id": 2,
  "tipo": "MERMA",
  "cantidad": 1.5,
  "motivo": "Derrame",
  "observaciones": "Derrame durante el servicio",
  "usuario_id": 1
}
```

## Frontend

```bash
cd frontend-react
npm install
npm run dev
```

Abre `http://localhost:5173`.

Para conectarte a la API crea `frontend-react/.env`:

```env
VITE_API_URL=http://localhost:8000
```

Sin esa variable los módulos funcionan en modo demostración usando `localStorage`, con los mismos cálculos de costo y mermas. En modo demo el login acepta cualquier contraseña.

Con la API configurada, el usuario inicial del SQL es:

- Correo: `admin@batidos.com`
- Contraseña: `admin123`

## Cálculo de rentabilidad

La vista `vw_rentabilidad_ventas` calcula:

- `costo_total = Σ(cantidad_usada × costo_unitario)`
- `ganancia = total_cobrado − costo_total`
- `margen_porcentaje = (ganancia / total_cobrado) × 100`
- `ganancia_por_unidad = ganancia / cantidad vendida`

Se usa el `costo_unitario` guardado en `detalle_ventas` (costo congelado al vender). Si por datos antiguos ese valor es `0`, se usa el costo vigente de `insumos` como respaldo.

### Cálculo de utilidad neta (SCRUM-24)

El dashboard de ganancias parte de la utilidad bruta y descuenta los costos que no están dentro del detalle de cada venta:

```
utilidad_bruta = Σ(total_cobrado − costo_insumos)   // vw_rentabilidad_ventas
costo_mermas   = Σ(cantidad × costo_unitario)       // mermas con signo −1
gastos         = Σ(monto)                           // tabla gastos
utilidad_neta  = utilidad_bruta − costo_mermas − gastos
margen_neto    = (utilidad_neta / total_cobrado) × 100
```

Todos los importes se filtran por el mismo rango `desde` / `hasta`. El resumen devuelto por `/rentabilidad.php` incluye `ganancia_bruta`, `costo_mermas`, `total_gastos`, `utilidad_neta` y `margen_neto`. En modo demostración (sin `VITE_API_URL`) el frontend hace el mismo cálculo con `localStorage`.

## Estructura relevante

```
backend-php/
├── config.php
├── insumos.php
├── ventas.php
├── rentabilidad.php
├── mermas.php
├── gastos.php
├── batidos_mvp.sql
├── migracion_rentabilidad_mermas.sql
└── migracion_dashboard_ganancias.sql

frontend-react/src/
├── components/
│   ├── FormularioVenta.jsx
│   ├── Rentabilidad.jsx
│   ├── DashboardGanancias.jsx
│   ├── DashboardGanancias.css
│   └── RegistroMermas.jsx
└── services/
    ├── api.js
    ├── insumos.js
    ├── ventas.js
    ├── rentabilidad.js
    ├── ganancias.js
    ├── gastos.js
    └── mermas.js
```
