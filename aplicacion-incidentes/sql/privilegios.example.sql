-- Plantilla: sustituir IP si se modifica el diseño y generar una contraseña real fuera de Git.
-- Ejecutar como administrador de MariaDB. NO ejecutar con el marcador de ejemplo.
CREATE USER 'app03'@'10.3.1.10' IDENTIFIED BY 'REEMPLAZAR_CON_SECRETO_GENERADO';
GRANT SELECT, INSERT ON ti3062_03.usuarios TO 'app03'@'10.3.1.10';
GRANT SELECT, INSERT ON ti3062_03.incidentes TO 'app03'@'10.3.1.10';
GRANT UPDATE (estado) ON ti3062_03.incidentes TO 'app03'@'10.3.1.10';
SHOW GRANTS FOR 'app03'@'10.3.1.10';
