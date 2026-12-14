# Mockups

Prototipo completo en Figma: <https://www.figma.com/design/ZsqSHQQ274mKdzabreBKnl/GastoIA?node-id=0-1>
(7 pantallas, con la pantalla 7 en tres vistas, y un diagrama de flujo con la IA señalada).

## Pantallas

| N.º | Pantalla | Qué muestra | Imagen |
|---|---|---|---|
| 1 | Acceso | Entrada a la app y aceptación del tratamiento de datos | `img/P1-acceso.png` |
| 2 | Inicio y saldo | Saldo del mes, últimos movimientos y gasto por categoría | `img/P2-inicio-y-saldo.png` |
| 3 | Fotografiar comprobante | Entrada de la IA: cámara, guía de encuadre y subida desde galería | `img/P3-fotografiar-comprobante.png` |
| 4 | Resultado de la IA | Salida de la IA: campos leídos con su confianza y saldo después | `img/P4-resultado-de-la-ia.png` |
| 5 | Corregir datos | Campo dudoso destacado cuando la confianza es baja | `img/P5-corregir-datos.png` |
| 6 | Historial | Movimientos guardados y cómo se consultan | `img/P6-historial.png` |
| 7 | Estadísticas | Gastos por periodo (Semana, Mes o Año): total y comparación con el periodo anterior, gráfico de barras, gasto por categoría y datos clave | Mes: `img/P7-estadisticas-mes.png`<br>Semana: `img/P7-estadisticas-semana.png`<br>Año: `img/P7-estadisticas-anio.png` |

### Pantalla 7: Estadísticas

Reemplaza a la antigua pantalla "Métricas", que medía el tiempo de registro y la precisión de la IA para la prueba del proyecto. Esa medición ya no tiene pantalla propia en la app (ver "Métrica de éxito" en el `README.md` principal).

Se llega desde la pestaña **Estadísticas** de la barra de navegación. Cada vista es la misma pantalla con otro filtro de periodo:

| Vista | Periodo | Gráfico de barras | Consultas de `0002_estadisticas.sql` |
|---|---|---|---|
| Semana | Lunes a domingo | Gasto por día | `gasto_por_periodo(..., 'day')` |
| Mes | Mes calendario | Últimos 6 meses | `gasto_por_periodo(..., 'month')` |
| Año | Enero hasta hoy | Gasto por mes | `gasto_por_periodo(..., 'month')` |

En las tres vistas, el total y la comparación vienen de `estadisticas_resumen(...)` y las barras por categoría de `gasto_por_categoria(...)`. La barra de cada categoría mide su porcentaje del total.

Las cifras de los mockups son de ejemplo; las de noviembre de 2026 coinciden con el gráfico de la pantalla 2.

El PDF con todas las pantallas y el diagrama de flujo (`CUADRA_Mockups.pdf`) se agrega en esta carpeta cuando se exporte desde Figma.
