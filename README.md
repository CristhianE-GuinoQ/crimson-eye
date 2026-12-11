
# CRIMSON EYE

![Demostración animada de Crimson Eye: introducción, seguimiento del cursor, tres clics y recuperación](assets/preview/crimson-eye-preview.gif)

Experiencia web interactiva en ASCII. **Creado por CristhianG.** El GIF es una grabación de la ejecución real, no es interactivo. El sitio sí responde al cursor y al tacto.

**Visualizar:** [Abrir Crimson Eye](https://cristhiane-guinoq.github.io/crimson-eye/)

## Abrir en Windows

1. Extrae el ZIP completo.
2. Abre `START-WINDOWS.bat` para iniciar en Chrome o Edge si está instalado en una ubicación habitual. Si no, el lanzador intenta usar la aplicación predeterminada para HTML. También puedes abrir `index.html` directamente con Chrome o Edge.
3. Espera la introducción, mueve el puntero sobre el ojo y haz clic tres veces dentro del ojo. Para apreciar los efectos, deja que se desarrolle cada etapa antes del siguiente clic.

No se necesita servidor, Internet, Node.js, Python, FFmpeg ni permisos de administrador. Mantén juntos `index.html`, `styles.css` y `eye.js`. Si Windows restringe los archivos por lotes, abre el HTML directamente; no necesitas cambiar la seguridad del sistema.

## Editar

Los tres archivos de raíz son el **código fuente editable y la versión ejecutable**, copiados byte por byte de la versión estable. No hay compilación, paquetes, framework ni dependencias descargables.

- Edita `eye.js` para ajustar la animación.
- Edita `styles.css` para modificar la presentación.
- Edita `index.html` para cambiar la estructura y los metadatos.

Guarda y recarga para probar tus cambios.

## Documentación

- [Arquitectura](docs/ARCHITECTURE.md)
- [Cómo funcionan los efectos](docs/HOW-IT-WORKS.md)
- [Guía de modificación](docs/MODIFICATION-GUIDE.md)
- [Cambios y verificación](CHANGELOG.md)
- [Autoría, procedencia y publicación](LICENSE-NOTICE.md)

## GitHub y GitHub Pages

1. Revisa primero el [aviso de derechos](LICENSE-NOTICE.md).
2. Sube el contenido de `CRIMSON-EYE/` a la raíz de la rama `main`, no la carpeta contenedora. Conserva `assets/`, `docs/` y el archivo oculto `.nojekyll`.
3. En **Settings → Pages → Build and deployment**, elige **Deploy from a branch**.
4. Selecciona `main` y `/(root)`, y guarda.
5. Abre la URL que GitHub muestra en la sección Pages.

El README muestra el GIF; GitHub Pages ejecuta el ojo interactivo. Las rutas de CSS, JavaScript e imagen son relativas y funcionan bajo el subdirectorio del repositorio.

Consulta la [guía oficial de publicación de GitHub Pages](https://docs.github.com/es/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
