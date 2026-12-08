# TaskFlow Lite

**Daniel Alexander De León**

Tablero visual sencillo de tareas para pequeños equipos freelance. Se organiza en cuatro columnas: Por hacer, En curso, En revisión y Hecho.

**Foco heurístico:** flexibilidad y eficiencia de uso. Hay atajos visuales y de teclado, y se pueden arrastrar o reordenar tareas para quien ya tiene práctica, sin quitarle simplicidad a quien entra por primera vez.

## Cómo abrirlo

Abre `index.html` con doble clic en Chrome, Edge o Firefox. No necesita instalar nada.
Los cambios se guardan solo en ese navegador (localStorage). Las tareas que trae son de ejemplo.

| Archivo | Qué contiene |
| --- | --- |
| `index.html` | La estructura de la página |
| `styles.css` | El diseño: colores, columnas, tarjetas y la versión para celular |
| `app.js` | Toda la lógica. Cada parte está marcada con la heurística que cumple: `[H1]` … `[H10]` |

## Flexibilidad y eficiencia (H7): un camino sencillo y otro rápido

| Acción | Camino sencillo (usuario nuevo) | Camino rápido (usuario avanzado) |
| --- | --- | --- |
| Crear una tarea | Botón «+ Añadir tarea» o «Nueva tarea» con un formulario | Tecla **N** y escritura rápida: `Logo @ana !alta #gym mañana` llena responsable, prioridad, cliente y fecha en una sola línea |
| Mover de columna | Botones ‹ › de cada tarjeta | **Arrastrar y soltar** (con mouse, o manteniendo pulsado en el celular) o **Shift + ← →** |
| Reordenar dentro de la columna | Arrastrar | **Shift + ↑ ↓** |
| Terminar una tarea | Botón ✓ | Tecla **D** |
| Moverse por el tablero | Clic | Flechas del teclado y teclas **1 2 3 4** para saltar de columna |
| Buscar o filtrar | Caja de búsqueda y botones de persona o prioridad | **/** para buscar y **Ctrl + K** para la paleta de comandos («ver solo prioridad alta», «ir a En revisión», etc.) |
| Aprender los atajos | Interruptor «Ver atajos» que los muestra en cada botón | Se pueden ocultar cuando ya se saben |

## Las 10 heurísticas en la página

| # | Heurística | Dónde se cumple |
| --- | --- | --- |
| H1 | Visibilidad del estado del sistema | Barra de progreso («3 de 11 tareas hechas»), contador por columna, «Guardado · hora», aviso tras cada acción. Al arrastrar, la columna de destino se ilumina y aparece un hueco donde caerá la tarjeta. Fechas en rojo cuando una tarea está vencida. |
| H2 | Relación con el mundo real | Columnas como un tablero de notas real. Fechas en palabras («Vence mañana», «Venció ayer»). Todo en español sencillo. |
| H3 | Control y libertad | **Deshacer y rehacer** cualquier cambio (Ctrl + Z / Ctrl + Y o el botón del aviso). **Esc** cancela un arrastre o cierra cualquier ventana. |
| H4 | Consistencia y estándares | Todas las tarjetas son iguales. Los atajos son los de siempre (Ctrl + Z, Ctrl + K, /, Esc, Enter). |
| H5 | Prevención de errores | No deja crear tareas sin título. Aviso cuando «En curso» pasa de 3 tareas (límite recomendado). Las fechas imposibles no se aceptan. Eliminar se puede deshacer. |
| H6 | Reconocer antes que recordar | Personas y prioridades como botones para elegir, no para escribir. Sugerencias de clientes ya usados. Botones `@ana` `!alta` `#gym` `mañana` debajo del campo rápido. La paleta Ctrl + K lista todos los comandos. |
| H7 | Flexibilidad y eficiencia | Ver la tabla de arriba. |
| H8 | Diseño estético y minimalista | Un solo color fuerte (azul cobalto) para lo importante. Los botones de cada tarjeta solo aparecen al pasar el ratón, para no recargar. |
| H9 | Reconocer y recuperarse de errores | Mensajes claros en rojo («Escribe un título para la tarea»). Si el navegador no deja guardar, la página lo avisa. |
| H10 | Ayuda y documentación | Botón **?** (o tecla ?) con los pasos para empezar, la escritura rápida y todos los atajos. Consejo de bienvenida para quien entra por primera vez. Cada botón tiene su texto de ayuda. |
