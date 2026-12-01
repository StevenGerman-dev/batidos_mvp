# Avance SCRUM-24 — Dashboard de Ganancias (utilidad neta)

## Alcance

Dashboard que completa el análisis de rentabilidad existente. Donde `Rentabilidad`
muestra la utilidad **bruta** por venta, este módulo muestra la utilidad **neta**
del negocio al descontar mermas y gastos operativos.

### Backend (`backend-php/`)

- `gastos.php`: `GET` (con filtros `desde`/`hasta`) y `POST` de gastos operativos.
- `rentabilidad.php`: el resumen ahora incluye `costo_mermas`, `total_gastos`,
  `ganancia_bruta`, `utilidad_neta` y `margen_neto`, filtrados por el mismo
  período que las ventas.
- `gastos` agregada a `batidos_mvp.sql`.
- `migracion_dashboard_ganancias.sql` para bases ya instaladas.

### Frontend (`frontend-react/src/`)

- `services/gastos.js`: lista y registra gastos (API o `localStorage`).
- `services/ganancias.js`: consolida rentabilidad + mermas + gastos y calcula
  `utilidad_neta` y `margen_neto`.
- `components/DashboardGanancias.jsx` + `.css`: pantalla con KPIs, filtros por
  período (Hoy / 7 días / 30 días / Todo), desglose visual de ingresos y costos,
  formulario de gastos y detalle por venta.
- `App.jsx` y `PantallaInicio.jsx`: módulo «Ganancias» disponible en la
  navegación y en la pantalla de inicio.
- `README.md`: documentación del cálculo y de los nuevos archivos.

## Fórmula

```
utilidad_neta = total_cobrado − costo_insumos − costo_mermas − gastos
margen_neto   = (utilidad_neta / total_cobrado) × 100
```

Los costos de insumos se toman congelados en `detalle_ventas`. Las mermas se
valoran con el `costo_unitario` vigente de cada insumo. Los gastos se registran
con fecha, concepto, categoría y monto.

## Modo demostración

Sin `VITE_API_URL`, todo se calcula desde `localStorage`:

- Ventas: `ventas_registradas`
- Mermas: `mermas_registradas`
- Gastos: `gastos_registrados`
- Insumos y costos: `insumos_batidos`

## Pendiente / consideraciones

- El frontend no implementa `DELETE` de gastos (el endpoint tampoco lo expone).
- En producción, el cálculo debe hacerse en MySQL/PHP para que ventas, mermas y
  gastos queden consistentes dentro de la misma transacción y con el mismo
  huso horario del local.
- Requiere importar la migración de `gastos` antes de usar el módulo con API.
