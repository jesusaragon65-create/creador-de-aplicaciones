# Creador de apps

Cualquier autónomo crea la aplicación de su negocio sin programar, la publica con un enlace y un código QR, y recibe reservas y pedidos.

- `index.html`: el creador. Abierto directamente en el navegador funciona como demo, sin cuentas ni publicación.
- `server/`: el servidor (Node.js y MySQL): cuentas, apps guardadas, app pública en `/a/<nombre>`, reservas, pedidos y avisos por correo.
- `tests/`: pruebas del creador y del servidor.

## Ponerlo en marcha

1. Crea una base de datos MySQL vacía. Las tablas se crean solas al arrancar.
2. Copia `.env.example` como `.env` y rellénalo, o pon esas variables en el panel del alojamiento.
3. `npm install` y `npm start`.

Sin los datos de correo (`SMTP_...`) todo funciona, pero no se envían avisos de reservas ni se puede recuperar la contraseña.

## Pruebas

Necesitan Playwright. Las del servidor borran y crean tablas, así que exigen una base de datos cuyo nombre acabe en `_test`.

- `node tests/errores.test.js`
- `DB_PORT=3306 DB_NAME=creador_test DB_USER=... DB_PASSWORD=... node tests/servidor.test.js`

## Pendiente

- Cobro mensual por publicar.
- Aviso legal, condiciones y política de privacidad del servicio.
- En las apps avanzadas: roles, cobro online y avisos al cliente final.
- Duración por servicio, festivos y horario distinto según el día.
