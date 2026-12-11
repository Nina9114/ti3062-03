# TI3062-03 | Proyecto Integrador de Seguridad en Infraestructura Cloud y Redes

Evaluación 4 — Gestión de Seguridad de la Información, INACAP.

**Autora:** Magdalena Gloria Armstrong Ibáñez  
**Profesor:** Daniel Alejandro Ruz Moreno  
**Sección:** TI3062/D-IEI-N6-P2-C2/D · **Lista:** 03  
**Sistema de gestión:** https://ti3062-03.pages.dev  
**Repositorio:** https://github.com/Nina9114/ti3062-03

## Descripción

El proyecto integra dos aplicaciones independientes: ProjectHub, para planificar, registrar evidencias y generar informes técnicos desde datos editables, e IncidentTrack, para registrar y consultar incidentes informáticos en una infraestructura AWS segmentada.

ProjectHub utiliza React, TypeScript, Vite e IndexedDB (Dexie). Permite exportar e importar proyectos en JSON y generar informes PDF en modalidad ejecutiva, técnica compacta o técnica detallada. Los datos se conservan en el navegador; no se sincronizan automáticamente entre equipos. IncidentTrack utiliza Apache, PHP y MariaDB, con tablas relacionadas de usuarios e incidentes.

## Uso del sistema de gestión

1. Abrir https://ti3062-03.pages.dev.
2. Descargar el archivo de datos `data/proyecto-03.json` del repositorio cuando esté publicado.
3. En ProjectHub, ingresar al generador PDF y seleccionar **Importar JSON**. La importación crea un proyecto independiente.
4. Abrir el proyecto importado para consultar la planificación, requisitos, controles NIST, arquitectura, bitácora, evidencias, pruebas y riesgos.
5. En Generador PDF, seleccionar la modalidad **Técnico compacto** y generar el documento. Los cambios en los registros se reflejan al regenerarlo.
6. Exportar una copia JSON tras efectuar cambios. Revisar su contenido antes de compartirla.

## Ejecución local de ProjectHub

Requisitos: Node.js, npm y Git.

```powershell
git clone https://github.com/Nina9114/ti3062-03.git
cd ti3062-03/gestion
npm.cmd ci
npm.cmd run dev
```

Abrir la URL local indicada por Vite. Si se utiliza una terminal distinta de PowerShell, puede usarse `npm` en lugar de `npm.cmd`. Para compilar producción: `npm.cmd run build`. Cloudflare Pages utiliza `gestion` como directorio raíz y `dist` como salida de compilación.

## Arquitectura de IncidentTrack

| Componente | Configuración |
| --- | --- |
| VPC-03 | 10.3.0.0/16 |
| Subred pública | 10.3.1.0/24, ruta a Internet Gateway |
| Subred privada | 10.3.2.0/24, ruta local exclusivamente |
| web-03 | Ubuntu, Apache/PHP, IP privada 10.3.1.10 |
| bd-03 | Ubuntu, MariaDB, IP privada 10.3.2.10, sin IP pública |
| Acceso a BD | TCP 3306 desde servidor web; cuenta de aplicación restringida |
| Administración | SSH con ED25519, MFA TOTP administrativo y acceso a BD mediante ProxyJump |
| Controles de host | UFW, grupos funcionales, sudoers y auditd |
| Respaldo | LUKS2 en /respaldos, cron diario, restauración SQL probada y snapshots EBS |

El código de IncidentTrack se encuentra en `aplicacion-incidentes/`. Su README explica la configuración de la aplicación y el esquema SQL. Las credenciales reales no deben incorporarse al repositorio. La IP pública del servidor web puede cambiar al reiniciar el laboratorio.

## Alcance y limitaciones

El entorno es académico y utiliza datos ficticios. El acceso HTTP de demostración se autorizó temporalmente desde una IP administrativa. HTTP y la sesión SQL verificada no cuentan con TLS; LUKS protege los volúmenes de respaldo, no la base activa ni los discos raíz. El respaldo programado requiere instancias encendidas y el volumen cifrado montado. Se comprobó restauración SQL, no restauración de snapshots. P2 se complementó el 11-12-2026 con Nmap desde Windows hacia la IP privada (puertos filtrados) y evidencias de aislamiento de AWS; ese intento no identifica inequívocamente la instancia. P8, complementaria, tiene validación parcial. Tras reiniciar, se comprobó la operación de ambos servidores y se recuperó el volumen de respaldos BD. El volumen adicional WEB no pudo desbloquearse, sin causa confirmada; no fue reformateado. La cuenta original ubuntu permanece con contraseña bloqueada y fuera de los grupos SSH autorizados; se documenta la desviación del máximo literal de tres cuentas.

La infraestructura de AWS Academy puede detenerse al finalizar una sesión; ProjectHub publicado es independiente de las instancias EC2. No publicar contraseñas, secretos TOTP, llaves privadas, archivos de configuración reales ni capturas con información sensible.
