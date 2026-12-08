CREATE DATABASE IF NOT EXISTS ti3062_03 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ti3062_03;
CREATE TABLE IF NOT EXISTS usuarios (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 nombre VARCHAR(100) NOT NULL UNIQUE,
 creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS incidentes (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 usuario_id INT UNSIGNED NOT NULL,
 titulo VARCHAR(150) NOT NULL,
 descripcion TEXT NOT NULL,
 categoria ENUM('Acceso','Red','Equipo','Software','Seguridad','Otro') NOT NULL,
 prioridad ENUM('Baja','Media','Alta','Crítica') NOT NULL,
 estado ENUM('Abierto','En revisión','Resuelto') NOT NULL DEFAULT 'Abierto',
 creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_incidentes_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
) ENGINE=InnoDB;
