// Conexión a MySQL y creación de las tablas la primera vez.
const mysql = require('mysql2/promise');

const TABLAS = [
  `CREATE TABLE IF NOT EXISTS cuentas (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(190) NOT NULL UNIQUE,
    clave VARCHAR(255) NOT NULL,
    creada TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS sesiones (
    ficha CHAR(64) PRIMARY KEY,
    cuenta_id INT UNSIGNED NOT NULL,
    caduca BIGINT NOT NULL,
    INDEX (caduca),
    FOREIGN KEY (cuenta_id) REFERENCES cuentas(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS recuperaciones (
    ficha CHAR(64) PRIMARY KEY,
    cuenta_id INT UNSIGNED NOT NULL,
    caduca BIGINT NOT NULL,
    FOREIGN KEY (cuenta_id) REFERENCES cuentas(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS apps (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    cuenta_id INT UNSIGNED NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    color CHAR(7) NOT NULL,
    slug VARCHAR(80) UNIQUE,
    publicada TINYINT NOT NULL DEFAULT 0,
    datos LONGTEXT NOT NULL,
    cambiada TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX (cuenta_id),
    FOREIGN KEY (cuenta_id) REFERENCES cuentas(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS solicitudes (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    app_id INT UNSIGNED NOT NULL,
    tipo VARCHAR(10) NOT NULL,
    dia CHAR(10),
    hora CHAR(5),
    nombre VARCHAR(80) NOT NULL,
    telefono VARCHAR(30) NOT NULL,
    detalle TEXT NOT NULL,
    estado VARCHAR(10) NOT NULL DEFAULT 'nueva',
    creada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX (app_id, dia, hora),
    FOREIGN KEY (app_id) REFERENCES apps(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS pagos (
    app_id INT UNSIGNED PRIMARY KEY,
    cliente VARCHAR(80),
    suscripcion VARCHAR(80),
    sesion VARCHAR(220),
    estado VARCHAR(20) NOT NULL DEFAULT '',
    fin TINYINT NOT NULL DEFAULT 0,
    FOREIGN KEY (app_id) REFERENCES apps(id) ON DELETE CASCADE
  )`,
];

async function conectar(env) {
  const pool = mysql.createPool({
    // En Hostinger «localhost» puede ir por IPv6, donde el usuario no tiene permiso.
    host: !env.DB_HOST || env.DB_HOST === 'localhost' ? '127.0.0.1' : env.DB_HOST, port: +env.DB_PORT || 3306,
    database: env.DB_NAME, user: env.DB_USER, password: env.DB_PASSWORD,
    connectionLimit: 8, charset: 'utf8mb4',
  });
  for (const t of TABLAS) await pool.query(t + ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
  return pool;
}
module.exports = { conectar };
