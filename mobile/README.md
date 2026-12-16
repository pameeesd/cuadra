# CUADRA · App móvil (React Native + TypeScript)

App de CUADRA hecha con **Expo (React Native)** y **TypeScript**. Es el port de la app Android en Java (`../app/`) con las mismas pantallas, el mismo flujo de IA y la misma base de datos.

| Pantalla | Ruta |
|---|---|
| P1 · Acceso | `src/app/login.tsx` |
| P2 · Inicio y saldo | `src/app/(tabs)/index.tsx` |
| P3 · Fotografiar comprobante | `src/app/capture.tsx` |
| P4 · Resultado de la IA | `src/app/review.tsx` |
| P5 · Corregir datos | `src/app/correct.tsx` |
| P6 · Historial | `src/app/(tabs)/history.tsx` |
| P7 · Estadísticas (Semana / Mes / Año) | `src/app/(tabs)/stats.tsx` + `src/stats/statsCalculator.ts` |

## Estructura

```
mobile/
├── src/
│   ├── app/        Pantallas (Expo Router: cada archivo es una ruta)
│   ├── ai/         OCR (ML Kit), Gemini, reglas de respaldo y analizador
│   ├── data/       Supabase (Auth + REST) y modo local (demo)
│   ├── stats/      Cálculo de Estadísticas (con pruebas)
│   ├── model/      Tipos y categorías
│   ├── ui/         Componentes visuales
│   └── util/       Dinero y fechas
├── scripts/build-apk.mjs   Genera el APK
└── .env.example            Plantilla de claves
```

## Dónde interviene la IA

1. **OCR en el celular:** Google ML Kit (`@react-native-ml-kit/text-recognition`). Entra: foto. Sale: texto.
2. **Gemini:** interpreta el texto y entrega comercio, fecha, monto, categoría y confianza por campo.
   Si no hay clave o no hay internet, `ruleBasedParser.ts` lo hace con reglas.
3. Con confianza **≥ 80 %** en todos los campos se pasa a *Revisar datos*; si no, a *Corregir datos* (`ai/config.ts`).
4. El saldo lo calcula la base de datos, nunca la IA.

## Probar en el computador

```powershell
cd mobile
npm install
npm run typecheck     # revisa los tipos
npm test              # pruebas de estadísticas, parser y Gemini
```

## Claves

```powershell
copy .env.example .env
```

Completa `EXPO_PUBLIC_SUPABASE_ANON_KEY` (y, si quieres, `EXPO_PUBLIC_GEMINI_API_KEY`). El archivo `.env` no se sube a GitHub. Sin la clave de Supabase la app funciona en **modo local** con la cuenta `demo@cuadra.cl` / `demo1234`.

> Las variables `EXPO_PUBLIC_*` quedan **dentro del APK** y se pueden extraer. La clave `anon` de Supabase es pública por diseño (la protegen las reglas RLS), pero **una clave de Gemini personal no debe ir en un APK que publiques**. Compila sin ella (usa reglas locales) o mueve la llamada a una Edge Function de Supabase.

## Generar el APK

Requisitos: Node 20+, JDK 17 y Android Studio (SDK de Android).

```powershell
npm run build:apk
```

Deja el archivo en `mobile/dist/cuadra-<versión>.apk`. Se firma con la llave de depuración que genera Expo: sirve para instalar directo en un celular (activa "instalar apps de orígenes desconocidos"). Para Google Play hace falta una llave propia.

El OCR usa código nativo (ML Kit, módulo propio en `modules/cuadra-ocr`), por eso la app **no funciona en Expo Go**: hay que instalar el APK o compilar con `npm run android`.

Notas de la compilación en Windows:

- **Rutas largas:** el código nativo de React Native genera rutas de más de 260 caracteres. Hace falta tener activado `LongPathsEnabled` de Windows y que el `ninja.exe` del SDK de Android (`Sdk\cmake\3.22.1\bin`) sea la versión 1.12 o superior (la que trae el SDK, 1.10, falla con `Filename longer than 260 characters`). Se reemplaza por un ninja nuevo, por ejemplo el de `C:\tools\ninja`.
- **Tamaño y velocidad:** por defecto solo se compila `arm64-v8a` (celulares) y `x86_64` (emulador). Para otras arquitecturas: `$env:CUADRA_ABIS="arm64-v8a,armeabi-v7a,x86_64"; npm run build:apk`.
- **R8 apagado:** la plantilla de Expo ofusca el código en release y eso rompe ML Kit (el OCR falla con un `NullPointerException`). El script lo deja apagado; para probarlo: `$env:CUADRA_MINIFY="true"; npm run build:apk`.

## Publicar en GitHub

Sube el APK como **Release** del repositorio (Releases → Draft a new release → adjuntar `cuadra-<versión>.apk`). No lo agregues a Git: `dist/` está ignorado.
