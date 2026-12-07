# Panel de decisiones e IA de presencia

Módulo adicional del Campus Inteligente. **No modifica** `index.html`, `css/` ni `js/` del campus: vive solo en esta carpeta.

Abrir: `panel-ia/index.html` (doble clic, no necesita servidor). El botón «Volver al campus» regresa al resumen.

- `index.html`: estructura de las dos vistas.
- `css/panel.css`: estilos (misma paleta y tipografías del campus).
- `js/datos.js`: utilidades y datos base (tarifa $2.10/kWh, 18,420 kWh/mes, servicios).
- `js/decisiones.js`: panel de decisiones (semana / mes / año, medidas, meta, retorno, CSV).
- `js/ia.js`: IA de presencia simulada (detección de personas, recomendaciones, asistente).
- `js/main.js`: navegación entre vistas.

Todo es simulación en el navegador: no hay cámara real, servidor ni base de datos.

## Integración en el campus
El menú del campus muestra, debajo de «Simulador», «Decisiones» (con el ahorro al mes) e «IA de presencia» (con el número de recomendaciones). Abren una vista con el ahorro por semana, mes y año, el panel de decisiones y, debajo, la IA.
- `js/integracion.js` y `css/integracion.css` hacen la integración; el campus solo agrega esas dos líneas en `index.html`.
- Los paneles se muestran con `index.html?embed=dec` y `?embed=ia`.
