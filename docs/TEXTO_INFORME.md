# Texto actualizado del stack (para el preinforme y la diapositiva 7)

## Preinforme — sección 10, reemplaza el párrafo "Stack que se evalúa"

Stack del prototipo: aplicación móvil desarrollada en React Native con Expo y TypeScript (Android 7.0 o superior).
Para leer los comprobantes usa Google ML Kit Text Recognition, una IA de OCR que corre en el propio celular sin
conexión, y un conjunto de reglas propias que interpreta el texto leído para obtener comercio, fecha, monto y
categoría con un porcentaje de confianza por campo. El saldo se calcula con aritmética convencional. Los datos se
guardan en Supabase (PostgreSQL), detrás de una capa de repositorios que separa el acceso a los datos de las pantallas.
La elección definitiva del servicio de base de datos dependerá de costo, seguridad y facilidad de integración.

## Presentación — diapositiva 7, línea del stack (versión corta)

Stack: app en React Native (Expo) con TypeScript, OCR con Google ML Kit en el celular, reglas propias para
interpretar y clasificar, y Supabase (PostgreSQL) para cuentas y datos.

## Si preguntan por qué cambió el stack (sugerencia, ajústenla a la razón real del equipo)

React Native permite usar el OCR de ML Kit en el celular con un módulo nativo: funciona sin internet y sin costo por
imagen. El alcance del MVP no cambia.
