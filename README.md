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
| Evaluación Sumativa 4: MVP | App en **React Native + TypeScript** (`mobile/`), conectada a Supabase |

## El problema, en breve

En entrevistas a 10 personas, 5 de 10 olvidan registrar sus compras con frecuencia, 6 de 10 descartan las boletas y solo 3 de 10 registran todos o casi todos sus gastos. Registrar a mano exige tiempo y constancia, y cuando falla se pierde el control del dinero disponible. Detalle y fuentes en el preinforme.

## Cómo funciona

1. La persona fotografía el comprobante (gasto o ingreso).
2. La IA lee la imagen y devuelve comercio, fecha, monto y categoría sugerida, con un porcentaje de confianza por campo.
3. Si la confianza es menor a 80 %, la app marca el dato dudoso para que se corrija. Nada se guarda sin confirmación.
4. Al confirmar, el movimiento se guarda y el saldo se recalcula con aritmética exacta en la base de datos (la IA no calcula el saldo).

El diagrama completo está en `docs/arquitectura.md`.

## Stack

- **App móvil:** **React Native con Expo y TypeScript** (`mobile/`), Android 7.0 (API 24) o superior.
- **IA:** Google **ML Kit** lee el texto de la foto (OCR, en el celular y sin internet) y **Gemini** interpreta los campos, propone la categoría y entrega la confianza por campo. La elección final del modelo de IA depende de precisión, costo y facilidad de integración.
- **Datos y cuentas:** **Supabase** (PostgreSQL, autenticación y seguridad a nivel de fila). Ver `docs/CONECTAR_BASE_DE_DATOS.md`.

## Cómo ejecutar la app

Las instrucciones para instalarla, configurar las claves, probarla y generar el APK, junto con las pantallas y dónde interviene la IA, están en [mobile/README.md](mobile/README.md).

## Estructura del repositorio

```
cuadra/
├── README.md
├── mobile/                    App React Native + TypeScript
├── docs/
│   ├── arquitectura.md        Flujo, componentes y decisiones
│   ├── CONECTAR_BASE_DE_DATOS.md
│   ├── TEXTO_INFORME.md       Texto del stack para el preinforme y la presentación
│   ├── diseno/estilo.md       Paleta, tipografía y reglas visuales
│   ├── mockups/               Pantallas del prototipo (Figma) y enlace
│   └── entregables/           Preinforme, presentación y guion (EV3)
├── supabase/
│   └── migrations/            Esquema de base de datos y seguridad (RLS)
├── ai/
│   ├── prompts/               Instrucciones para extraer datos del comprobante
│   └── schemas/               Formato JSON esperado de la IA
├── .env.example
└── .gitignore
```

## Métrica de éxito

- **Principal:** reducir al menos 30 % el tiempo para registrar un gasto frente al método manual.
- **Complementaria:** al menos 90 % de campos (monto, fecha, comercio y categoría) leídos correctamente en comprobantes legibles.

Estas métricas se miden en las pruebas; ya no tienen pantalla propia en la app. Cada movimiento leído por la IA guarda en la columna `confianza` la confianza por campo, los campos corregidos y el tiempo de registro, para calcularlas. La pestaña de la barra de navegación ahora es **Estadísticas** y muestra los gastos de la persona por periodo y categoría.

## Datos personales

Los comprobantes pueden contener datos personales. La app pide aceptación expresa antes de procesar imágenes, guarda solo lo necesario y permite ver y eliminar los registros. Para las pruebas se usan boletas de ejemplo o aportadas voluntariamente; no se usan datos reales de terceros sin autorización.

## Diseño

Prototipo en Figma: <https://www.figma.com/design/ZsqSHQQ274mKdzabreBKnl/CUADRA?node-id=0-1>
