# Creador de apps

Prototipo para que cualquier autónomo cree la aplicación de su negocio sin programar.

- `index.html`: el prototipo completo. Se abre directamente en el navegador.
- `tests/errores.test.js`: comprueba en un navegador, a tamaño móvil, los errores ya corregidos. Necesita Node.js y Playwright: `node tests/errores.test.js`.

Las cuentas, la publicación y las solicitudes necesitan un servidor (`/api`) que todavía no está en este repositorio. Sin él, todo se guarda solo en el navegador.
