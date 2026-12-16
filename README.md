# CUADRA

**Todo en orden, todo cuadra.**

CUADRA es una aplicación móvil para llevar las cuentas personales o del hogar con solo sacar una foto. La persona fotografía una boleta o un comprobante de transferencia, la inteligencia artificial lee los datos (comercio, fecha y monto) y propone una categoría, la persona confirma y el saldo se actualiza al instante.

El nombre viene de "cuadrar las cuentas": que lo que uno cree haber gastado coincida con el dinero que realmente tiene.

> Proyecto académico de **Aplicaciones de Inteligencia Artificial (TI2082)**, Ingeniería en Informática, INACAP.
> Integrantes: Pamela Salas y Pablo Jara.

## Estado

| Etapa | Estado |
|---|---|
| Evaluación Sumativa 3: preinforme, mockups y presentación | Entregada (ver `docs/entregables/`) |
| Evaluación Sumativa 4: MVP | App en **React Native + TypeScript** (`mobile/`), conectada a Supabase. La primera versión en Java sigue en `app/` |

## El problema, en breve

En entrevistas a 10 personas, 5 de 10 olvidan registrar sus compras con frecuencia, 6 de 10 descartan las boletas y solo 3 de 10 registran todos o casi todos sus gastos. Registrar a mano exige tiempo y constancia, y cuando falla se pierde el control del dinero disponible. Detalle y fuentes en el preinforme.

## Cómo funciona

1. La persona fotografía el comprobante (gasto o ingreso).
2. La IA lee la imagen y devuelve comercio, fecha, monto y categoría sugerida, con un porcentaje de confianza por campo.
3. Si la confianza es menor a 80 %, la app marca el dato dudoso para que se corrija. Nada se guarda sin confirmación.
4. Al confirmar, el movimiento se guarda y el saldo se recalcula con aritmética exacta en la base de datos (la IA no calcula el saldo).

El diagrama completo está en `docs/arquitectura.md`.

## Stack

- **App móvil:** **React Native con Expo y TypeScript** (`mobile/`), Android 7.0 (API 24) o superior. Primera versión en Android nativo con Java (`app/`), conservada como referencia.
- **IA:** Google **ML Kit** lee el texto de la foto (OCR, en el celular y sin internet) y **Gemini** interpreta los campos, propone la categoría y entrega la confianza por campo.
- **Datos y cuentas:** **Supabase** (PostgreSQL, autenticación y seguridad a nivel de fila).

La app en React Native sigue el stack planteado en el preinforme; la versión en Java fue el primer MVP y se portó a React Native conservando pantallas, flujo de IA y base de datos. La elección final del modelo de IA depende de precisión, costo y facilidad de integración.

## Estructura del repositorio

```
cuadra/
├── README.md
├── mobile/                    App React Native + TypeScript (ver mobile/README.md)
│   └── src/                   Pantallas, IA, datos y estadísticas
├── app/                       Primera versión Android (Java + XML)
│   └── src/main/java/cl/inacap/gastoia/
│       ├── ai/                OCR (ML Kit), Gemini y reglas de respaldo
│       ├── data/              Interfaces de datos
│       │   ├── remote/        Supabase (Auth + REST)
│       │   └── local/         SQLite (modo sin conexión / pruebas)
│       ├── model/             Movimiento, categorías, resultado de la IA
│       └── ui/                Pantallas P1 a P7
├── docs/
│   ├── arquitectura.md        Flujo, componentes y decisiones
│   ├── CONECTAR_BASE_DE_DATOS.md
│   ├── diseno/estilo.md       Paleta, tipografía y reglas visuales
│   ├── mockups/               Pantallas del prototipo (Figma) y enlace
│   └── entregables/           Preinforme, presentación y guion (EV3)
├── supabase/
│   └── migrations/            Esquema de base de datos y seguridad (RLS)
├── ai/
│   ├── prompts/               Instrucciones para extraer datos del comprobante
│   └── schemas/               Formato JSON esperado de la IA
├── gradle/, build.gradle.kts, settings.gradle.kts
├── local.properties.example   Plantilla de claves (local.properties no se sube)
├── .env.example
└── .gitignore
```

## App React Native (`mobile/`)

```powershell
cd mobile
npm install
npm test              # pruebas de estadísticas, parser y Gemini
npm run build:apk     # genera mobile/dist/cuadra-<versión>.apk
```

Las claves van en `mobile/.env` (plantilla en `mobile/.env.example`). Detalle en `mobile/README.md`.

## Cómo abrir y ejecutar la app en Java (versión anterior)

1. En Android Studio: **File → Open** y elige la carpeta del repositorio (la que tiene `settings.gradle.kts`).
2. Espera a que termine **Gradle Sync** (la primera vez descarga dependencias).
   Si pide un JDK para Gradle, usa el 17 o el 21 (Settings → Build Tools → Gradle → Gradle JDK).
3. Copia `local.properties.example` a `local.properties` (o agrega las líneas al que crea Android Studio) y completa:
   - `SUPABASE_URL` y `SUPABASE_ANON_KEY`: clave pública **anon** de Supabase (Project Settings → API Keys).
   - `GEMINI_API_KEY` (opcional, recomendado): clave gratis de Google AI Studio.
4. Ejecuta en un celular o emulador con Android 7.0 o superior.

Sin `SUPABASE_ANON_KEY` la app funciona en **modo local** (datos solo en el celular) con la cuenta de prueba **demo@cuadra.cl / demo1234**.
Sin `GEMINI_API_KEY` lee con ML Kit y clasifica con reglas locales (menos precisas).

## Flujo implementado (diagrama del Figma)

| Pantalla | Clase |
|---|---|
| P1 · Acceso (correo, contraseña, crear cuenta, consentimiento) | `ui/auth/LoginActivity` |
| P2 · Inicio y saldo (saldo, Registrar Gasto/Abono, últimos movimientos, gastos por categoría) | `ui/home/HomeFragment` |
| P3 · Fotografiar comprobante (Gasto/Ingreso, cámara, galería, consejos) | `ui/capture/CaptureActivity` |
| **Interviene la IA · Lee y clasifica** | `ai/ReceiptAnalyzer` → `OcrEngine` (ML Kit) + `GeminiClient` |
| ¿Confianza ≥ 80 %? Sí → P4 · Resultado de la IA | `ui/review/ReviewActivity` |
| No → P5 · Corregir datos (campo marcado, Tomar otra foto, Ingresar a mano) | `ui/review/CorrectActivity` |
| Confirmar y guardar · El saldo se descuenta | `ui/review/SaveFlow` |
| P6 · Historial (filtros Todos/Gastos/Ingresos, eliminar con pulsación larga) | `ui/history/HistoryFragment` |
| P7 · Estadísticas (Semana / Mes / Año, por día o mes, por categoría, datos clave) | `ui/stats/StatsFragment` + `StatsCalculator` |

El umbral de 80 % está en `ai/AiConfig.CONFIDENCE_THRESHOLD` (valor inicial, se ajusta con las pruebas).

## Dónde interviene la IA

1. **Visión por computador con OCR:** Google ML Kit Text Recognition. Entra: foto. Sale: texto leído.
2. **Modelo de lenguaje:** Gemini (`gemini-3.5-flash-lite` por defecto, configurable con `GEMINI_MODEL`).
   Entra: texto leído. Sale: comercio, fecha, monto, categoría y confianza por campo (0 a 100 %).
   Si los dígitos del monto no aparecen en el texto del OCR, la confianza del monto se limita a 60 %.
3. **El saldo** se calcula con aritmética convencional en la base (vista `saldo_usuario`), nunca con la IA.

## Base de datos (Supabase)

| App | Supabase |
|---|---|
| Cuentas y consentimiento | Supabase Auth (`user_metadata.consent`) |
| Movimientos | tabla `movimientos` (`tipo`, `comercio`, `fecha`, `monto`, `categoria_id`, `origen`, `confianza`) |
| Categorías | tabla `categorias` (11 categorías de gasto e ingreso) |
| Saldo | vista `saldo_usuario` |

Cada usuario solo ve, crea y elimina sus propios registros (RLS). Detalles en `docs/CONECTAR_BASE_DE_DATOS.md`.

## Métrica de éxito

- **Principal:** reducir al menos 30 % el tiempo para registrar un gasto frente al método manual.
- **Complementaria:** al menos 90 % de campos (monto, fecha, comercio y categoría) leídos correctamente en comprobantes legibles.

Estas métricas se miden en las pruebas; ya no tienen pantalla propia en la app. Cada movimiento leído por la IA guarda en la columna `confianza` la confianza por campo, los campos corregidos y el tiempo de registro, para calcularlas. La pestaña de la barra de navegación ahora es **Estadísticas** y muestra los gastos de la persona por periodo y categoría.

## Datos personales

Los comprobantes pueden contener datos personales. La app pide aceptación expresa antes de procesar imágenes, guarda solo lo necesario y permite ver y eliminar los registros. Para las pruebas se usan boletas de ejemplo o aportadas voluntariamente; no se usan datos reales de terceros sin autorización.

## Diseño

Prototipo en Figma: <https://www.figma.com/design/ZsqSHQQ274mKdzabreBKnl/GastoIA?node-id=0-1>
(el archivo conserva el nombre antiguo "GastoIA").
