# Texto actualizado del stack (para el preinforme y la diapositiva 7)

## Preinforme — sección 10, reemplaza el párrafo "Stack que se evalúa"

Stack del prototipo: aplicación nativa Android desarrollada en Java con Android Studio (Android 7.0 o superior).
La lectura de comprobantes combina dos tipos de IA: Google ML Kit Text Recognition, que aplica OCR en el propio
celular sin conexión, y la API de Gemini (Google), un modelo de lenguaje que interpreta el texto leído para
obtener comercio, fecha, monto y categoría con un porcentaje de confianza por campo. El saldo se calcula con
aritmética convencional. Mientras se construye la base de datos remota (PostgreSQL), los datos se guardan en una
base local SQLite detrás de una capa de repositorios, de modo que la conexión posterior no cambia las pantallas.
La elección definitiva del servicio de base de datos dependerá de costo, seguridad y facilidad de integración.

## Presentación — diapositiva 7, línea del stack (versión corta)

Stack: app nativa Android en Java (Android Studio), OCR con Google ML Kit en el celular, Gemini para interpretar
y clasificar, y base local SQLite lista para conectarse a PostgreSQL.

## Si preguntan por qué cambió el stack (sugerencia, ajústenla a la razón real del equipo)

Android nativo permite usar el OCR de ML Kit directamente en el celular: funciona sin internet y sin costo por
imagen, y solo el texto (no la foto) se envía al modelo de lenguaje. El alcance del MVP no cambia.
