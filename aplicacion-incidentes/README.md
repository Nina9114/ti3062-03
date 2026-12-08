# IncidentTrack · 03
Aplicación académica de registro de incidentes. Separada de ProjectHub.

- `public/`: único directorio que debe publicarse en Apache.
- `sql/schema.sql`: esquema de MariaDB, sin registros ficticios precargados.
- `sql/privilegios.example.sql`: plantilla de permisos restringidos; sustituir el marcador de contraseña en el servidor, nunca guardar la versión real en Git.
- `database.example.php`: plantilla de conexión. Instalar la configuración real en `/etc/incidenttrack/database.php` con propietario root, grupo www-data, modo 0640; directorio root:www-data modo 0750.

Requiere Apache, PHP con PDO MySQL y MariaDB. IP privadas propuestas: web 10.3.1.10, BD 10.3.2.10. La base debe aceptar conexiones de la aplicación únicamente desde web-03. No publicar el directorio raíz ni los archivos SQL. No utilizar datos reales: esta versión es una demostración sin autenticación de usuarios web; los nombres de reportantes no representan cuentas autenticadas. La aplicación tiene consultas preparadas, escape de salida y tokens CSRF; la autenticación, HTTPS y otras medidas de infraestructura se validan en el despliegue. No almacenar contraseñas ni evidencias sensibles en el repositorio.
