# Arquitectura de CUADRA

## Flujo principal

```mermaid
flowchart LR
    A[Persona fotografía el comprobante] --> B[App móvil<br/>React Native + Expo]
    B -->|sube la imagen| C[(Supabase Storage<br/>bucket privado)]
    B -->|solicita lectura| D[Función del servidor<br/>Edge Function]
    D -->|imagen + instrucciones| E[API de IA<br/>lee imagen y texto]
    E -->|JSON con campos y confianza| D
    D --> B
    B --> F{¿Confianza<br/>≥ 80 % en todos<br/>los campos?}
    F -->|Sí| G[Persona confirma con un toque]
    F -->|No| H[App marca el dato dudoso<br/>y la persona lo corrige]
    H --> G
    G -->|guarda| I[(PostgreSQL<br/>movimientos)]
    I --> J[Vista saldo_usuario<br/>aritmética exacta]
    J --> B
```

## Dónde interviene la IA

| Paso | Entra a la IA | Sale de la IA |
|---|---|---|
| Lectura del comprobante | Foto de la boleta, voucher o transferencia | Tipo, comercio, fecha, monto y categoría sugerida |
| Evaluación de la lectura | La misma foto | Confianza (0 a 1) por cada campo |

La IA **no** calcula el saldo ni guarda datos por sí sola.

## Decisiones

- **La clave de la IA vive en el servidor.** La app nunca la contiene; llama a una función que consulta la API.
- **Nada se guarda sin confirmación** de la persona (reduce el riesgo de lecturas erróneas).
- **Saldo exacto:** se calcula con SQL, no con IA.
- **Privacidad:** seguridad a nivel de fila en todas las tablas; bucket de imágenes privado con una carpeta por usuario. Las imágenes pueden descartarse tras la lectura exitosa.
- **Umbral de confianza de 80 %:** valor inicial; se ajustará con las pruebas.
- **Duplicados:** antes de guardar se consulta `posible_duplicado` (mismo comercio, fecha y monto).

## Modelo de datos

- `categorias`: lista compartida de categorías de gasto e ingreso.
- `movimientos`: un registro por gasto o ingreso (usuario, tipo, comercio, fecha, monto, categoría, origen, confianza, imagen).
- `saldo_usuario` y `gasto_mensual_por_categoria`: vistas que alimentan la pantalla de inicio y el gráfico.
- `estadisticas_resumen`, `gasto_por_categoria` y `gasto_por_periodo`: funciones que alimentan la pantalla de Estadísticas (ver más abajo).

El esquema completo está en `supabase/migrations/0001_init.sql`; las funciones de estadísticas, en `supabase/migrations/0002_estadisticas.sql`.

## Estadísticas de gastos

La pantalla de Estadísticas (Semana, Mes o Año) se calcula en la base de datos, igual que el saldo: **la IA no interviene**. La app envía el rango de fechas del filtro elegido y recibe los datos ya agregados.

| Parte de la pantalla | Función | Devuelve |
|---|---|---|
| Tarjeta de total y tarjetas de datos clave | `estadisticas_resumen(desde, hasta, [desde_ant, hasta_ant])` | Total, total anterior, variación %, promedio diario, mayor gasto y su comercio |
| Gráfico de barras | `gasto_por_periodo(desde, hasta, 'day' \| 'month')` | Total por día o por mes, con ceros en los periodos sin gastos |
| Gasto por categoría | `gasto_por_categoria(desde, hasta)` | Categoría, total y porcentaje, de mayor a menor |

Solo cuentan los movimientos de tipo gasto del usuario. Las funciones usan `security invoker`, por lo que la seguridad a nivel de fila sigue aplicando.

## Qué queda fuera del MVP

Conexión directa con bancos, predicciones o consejos de inversión, y cuentas compartidas entre varias personas.
