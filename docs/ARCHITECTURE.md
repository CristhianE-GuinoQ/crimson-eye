# Arquitectura

| Archivo | Responsabilidad |
| --- | --- |
| `index.html` | Documento, metadatos y Canvas de 1080 × 1140. Carga el CSS y el script clásico con rutas relativas. |
| `styles.css` | Pantalla negra fija, tamaño adaptable, origen de transformación y mezcla visual del halo. |
| `eye.js` | Motor, introducción, estados, geometría, renderizado ASCII e interacción. |
| `assets/preview/` | Grabación para el README. El sitio no la carga. |

El código dentro de `eye.js` se ejecuta en una función autocontenida. `loop(now)` es el único ciclo mediante `requestAnimationFrame`: primero llama a `drawIntro`; después, a `animateEye`, que interpola la mirada y llama a `draw`. El tiempo de los efectos se deriva de marcas temporales; los parpadeos automáticos usan el tiempo acumulado `t`.

El atlas Canvas rasteriza los caracteres y sus combinaciones de paleta e intensidad una vez, antes de dibujar. Las columnas y celdas cachean geometría local y muestras de venas. `shade` calcula material, luminosidad y deformación; `draw` pega los glifos del atlas con `drawImage`. `prepareDrops` ajusta las lágrimas por fotograma en un conjunto pequeño de elementos reutilizables. `paintHalo` dibuja el brillo en un Canvas a un cuarto de la resolución y limita su actualización durante el tramo sostenido; `frameClimax` aplica el zoom mediante CSS sin cambiar el tamaño del buffer.

Los eventos de puntero alimentan `pointer`, que normaliza las coordenadas con el rectángulo de la escena. `hit` usa `lastGeometry` y `bounds` para descartar pulsaciones fuera de la abertura. `targetX/Y` y `gx/gy` separan objetivo y mirada efectiva. El puntero temporal del tercer clic es un dibujo dentro del Canvas; no mueve el cursor del sistema.

No hay bundler, servidor, cuentas ni credenciales. `.nojekyll` configura una publicación estática en GitHub Pages. El manifiesto del proveedor de la vista previa no participa en la ejecución y no se distribuye. No hay un `dist/` separado porque no existe una compilación.
