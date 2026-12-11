# Guía de modificación

Edita una copia y guarda otra intacta para comparar. Salvo donde se indique, los símbolos están en `eye.js`. No necesitas reinstalar ni recompilar después de editar.

| Ajuste | Parámetros reales y qué comprobar |
| --- | --- |
| Colores | `palette` asigna RGB a cada material. `veinSoft` y `veinDeep` definen los tonos de borde, rama, núcleo y acentos. `bg` define el fondo radial. Revisa los tres clics tras modificar una paleta. |
| Venas | `makeVeins` define raíces y ramificación; `veinCoverage`, `VEIN_DEPTH_STEPS` y `veinInkDepth` controlan el peso y la progresión. Cambia la paleta primero si solo buscas más contraste. |
| Lágrimas | `shafts` controla posiciones y variaciones; `prepareDrops` define crecimiento y longitud, y `shade` mezcla los caracteres sobre las columnas correspondientes. |
| Densidad ASCII | `cw`, `ch`, `nx`, `ny` definen la rejilla y se deben ajustar de forma coherente con `W` y `H` y el tamaño del Canvas en el HTML. `glyphs` define la rampa y `lineGlyphs`/`diskGlyphs` se usan en el clímax. Aumentar celdas puede costar FPS. |
| Intro y duración | `INTRO_MS`, los umbrales de `introText` y la revelación de `drawIntro`. `SHORT_BLINK_MS` y `PULSE_MS` definen los intervalos de interacción inicial. |
| Ondas | `PULSE_MS` cambia la duración y `ripple.front` en `currentInjury` cambia la curva de propagación; `RIPPLE_WIDTH`, `RIPPLE_EDGE` y `rippleProfile` moldean el paquete. |
| Succión | `CAPTURE_START`, `CAPTURE_PULL` y `CAPTURE_SWALLOW` son hitos relativos al final del pulso. La trayectoria vive en `drawCapturedCursor`; `INTERFERENCE_START` y `ABSORB_DELAY` sincronizan el traspaso. Si ajustas un hito, verifica que no aparezca el puntero nativo antes de que termine la apertura. |
| Escala y luminancia | El ancho base está en `styles.css` (regla `#eye,.eye-halo`). Los valores `peak` y `held` en `reaction` definen el máximo y la retención. `light`, `heat` y `paintHalo` controlan brillo y halo. |
| Interferencia y cierre | `glitch` y `breakup` en `introText` afectan solo al inicio. `shake`, `hitShake` y `shiftedRows` afectan al tercer clic. `CLOSE_START`, `CLOSED`, `REOPEN` y `RUN_MS` controlan el cierre y la recuperación. |

Antes de distribuir una modificación, comprueba el ciclo de los tres clics en una ventana de escritorio y móvil. Compara FPS en el mismo navegador, tamaño de ventana y equipo. No agregues un segundo bucle de renderizado para efectos individuales.
