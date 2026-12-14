# GastoIA (CUADRA) — App Android en Java

Registro de gastos e ingresos con una foto: la IA lee el comprobante, propone la categoría y el saldo queda al día.
Proyecto de Aplicaciones de Inteligencia Artificial (TI2082), INACAP — Pamela Salas y Pablo Jara.

## Cómo abrirlo en Android Studio

1. **File → Open** y elige la carpeta `GastoIA` (la que tiene `settings.gradle.kts`).
2. Espera a que termine **Gradle Sync** (la primera vez descarga dependencias; necesita internet).
   Si Android Studio pide un JDK para Gradle, usa el 17 o el 21 (Settings → Build Tools → Gradle → Gradle JDK).
3. (Opcional, recomendado) Activa Gemini: abre `local.properties` (Android Studio lo crea) y agrega
   `GEMINI_API_KEY=tu_clave`. La clave se crea gratis en Google AI Studio. Ver `local.properties.example`.
   **Sin clave la app funciona igual**: lee con ML Kit y clasifica con reglas locales (menos precisas).
4. Ejecuta en un celular o emulador con Android 7.0 (API 24) o superior.

En modo local hay una cuenta de prueba con movimientos de ejemplo: **demo@cuadra.cl / demo1234**. Con Supabase, crea tu cuenta desde la pantalla de acceso.

> En el emulador, la cámara muestra una escena virtual. Para probar con boletas reales usa un celular,
> o arrastra una foto de boleta al emulador y elige **Subir de galería**.

## Flujo implementado (igual al diagrama del Figma)

| Pantalla Figma | Clase |
|---|---|
| P1 · Acceso (correo, contraseña, crear cuenta, consentimiento) | `ui/auth/LoginActivity` |
| P2 · Inicio y saldo (saldo, Registrar Gasto/Abono, últimos movimientos, gráfico por categoría) | `ui/home/HomeFragment` |
| P3 · Fotografiar comprobante (Gasto/Ingreso, cámara, galería, consejos) | `ui/capture/CaptureActivity` |
| **Interviene la IA · Lee y clasifica** | `ai/ReceiptAnalyzer` → `OcrEngine` (ML Kit) + `GeminiClient` |
| ¿Confianza ≥ 80 %? Sí → P4 · Resultado de la IA | `ui/review/ReviewActivity` |
| No → P5 · Corregir datos (campo marcado, Tomar otra foto, Ingresar a mano) | `ui/review/CorrectActivity` |
| Confirmar y guardar · El saldo se descuenta | `ui/review/SaveFlow` |
| P6 · Historial (filtros Todos/Gastos/Ingresos, eliminar con pulsación larga) | `ui/history/HistoryFragment` |
| P7 · Estadísticas (Semana / Mes / Año, gasto por día o mes, por categoría, datos clave) | `ui/stats/StatsFragment` + `StatsCalculator` |

El umbral de 80 % está en `ai/AiConfig.CONFIDENCE_THRESHOLD` (valor inicial, se ajusta con las pruebas).

## Dónde interviene la IA

1. **Visión por computador con OCR** — Google ML Kit Text Recognition, en el celular y sin internet.
   Entra: foto de la boleta. Sale: texto leído.
2. **Modelo de lenguaje** — Gemini (`gemini-3.5-flash-lite` por defecto, configurable con `GEMINI_MODEL`).
   Entra: texto leído. Sale: comercio, fecha, monto, categoría y confianza por campo (0–100 %).
   Si los dígitos del monto no aparecen en el texto del OCR, la confianza del monto se limita a 60 %.
3. **El saldo se calcula con aritmética convencional** (ingresos − gastos), nunca con la IA.

Si no hay clave o conexión, `ai/RuleBasedParser` interpreta el texto con reglas y asigna confianzas más bajas,
así que la mayoría de las boletas pasan por "Corregir datos".

## Métricas (sección 7 del preinforme)

- **Tiempo por registro**: se cronometra desde que se abre la pantalla de cámara hasta "Confirmar y guardar".
  "Con GastoIA" es la mediana de los registros hechos con foto. La **línea base manual** se ingresa tocando
  "Método manual" en Métricas (mediana de 3 participantes × 5 gastos).
  Reducción (%) = (T manual − T GastoIA) / T manual × 100. Meta ≥ 30 %.
- **Precisión de la lectura**: cada campo que el usuario cambia respecto de lo que leyó la IA cuenta como error.
  Precisión = campos correctos / campos leídos. Meta ≥ 90 %.

Los movimientos de ejemplo de la cuenta demo son "Manual" y no se cuentan en las métricas.

## Datos: Supabase (PostgreSQL) o modo local

Las pantallas solo usan las interfaces de `data/` (`AuthRepository`, `MovementRepository`, `MetricsRepository`).
`data/DataModule` elige la implementación automáticamente:

- **Supabase** (`data/remote`), cuando `local.properties` tiene `SUPABASE_URL` y `SUPABASE_ANON_KEY`.
  Usa Supabase Auth, la tabla `movimientos`, la tabla `categorias` y la vista `saldo_usuario`.
- **Local** (`data/local`), si falta la clave: SQLite en el celular con la cuenta demo@cuadra.cl / demo1234.

Detalles en `docs/CONECTAR_BASE_DE_DATOS.md`.

## Riesgos del preinforme cubiertos en la app

- La IA lee mal un dato → se muestran los datos y se exige confirmación; campos con baja confianza se marcan.
- Fotos borrosas → consejos en pantalla, "Tomar otra foto" e "Ingresar a mano".
- Datos personales → consentimiento expreso antes de procesar imágenes; el usuario puede eliminar sus registros.
- Registro duplicado → antes de guardar se busca un movimiento con el mismo tipo, monto y fecha.

## Notas

- Tipografía: se usa la sans-serif del sistema. Para usar Inter como en la guía CUADRA, agrega los `.ttf` en `res/font` y cámbialos en `themes.xml`.
- Versiones: AGP 8.7.3, Gradle 8.14.3, compileSdk 35, minSdk 24, Java 17. Si Android Studio ofrece actualizar AGP, puedes aceptar.
