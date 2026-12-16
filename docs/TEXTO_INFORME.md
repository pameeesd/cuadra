# Texto actualizado del stack (para el preinforme y la diapositiva 7)

## Preinforme — sección 10, reemplaza el párrafo "Stack que se evalúa"

Stack del prototipo: aplicación móvil desarrollada en React Native con Expo y TypeScript (Android 7.0 o superior).
La lectura de comprobantes combina dos tipos de IA: Google ML Kit Text Recognition, que aplica OCR en el propio
celular sin conexión, y la API de Gemini (Google), un modelo de lenguaje que interpreta el texto leído para
obtener comercio, fecha, monto y categoría con un porcentaje de confianza por campo. El saldo se calcula con
aritmética convencional. Los datos se guardan en Supabase (PostgreSQL) o, sin la clave, en el propio celular
(AsyncStorage), detrás de una capa de repositorios, de modo que el cambio de modo no cambia las pantallas.
La elección definitiva del servicio de base de datos dependerá de costo, seguridad y facilidad de integración.

## Presentación — diapositiva 7, línea del stack (versión corta)

Stack: app en React Native (Expo) con TypeScript, OCR con Google ML Kit en el celular, Gemini para interpretar
y clasificar, y Supabase (PostgreSQL) con modo local en el celular.

## Si preguntan por qué cambió el stack (sugerencia, ajústenla a la razón real del equipo)

React Native permite usar el OCR de ML Kit en el celular con un módulo nativo: funciona sin internet y sin costo por
imagen, y solo el texto (no la foto) se envía al modelo de lenguaje. El alcance del MVP no cambia.
