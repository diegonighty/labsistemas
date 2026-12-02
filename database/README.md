# Base de datos SQL Server · SGLC ITPN

Esquema, integridad, consultas, seguridad SQL, procedimientos y auditoría para la API Express implementada en `server/`. Los préstamos de equipos están excluidos.

**Uso habitual en Windows:** seguir [server/README.md](../server/README.md), configurar `server/.env` y ejecutar `npm run db:setup-local`, `npm run db:seed-local` (opcional) y `npm run db:check-local`. La instalación usa la identidad Windows actual y los mismos SQL, sin Docker ni sqlcmd. Para probar el motor: `npm run db:test-local`; para probar API y SQL juntos: `npm run test:sql`.

La instancia de esta entrega es `localhost\MSSQLSERVER01`; la base principal es `SGLC_ITPN`. El resto de esta guía describe el entorno Docker alternativo.

## Instalación local

Requisitos: Node.js 22.19 o posterior, Docker Desktop con contenedores Linux y Docker Compose v2 con soporte de `up --wait`. En Windows, habilitar WSL 2 según el instalador de Docker. Usar un equipo x64 y asignar al motor al menos 4 GB de RAM; el contenedor tiene un límite de 3 GB. La primera ejecución descarga la imagen oficial de SQL Server 2022 Developer y necesita internet. Esta edición se configura para desarrollo y pruebas.

Desde la raíz del repositorio:

```powershell
npm run db:setup
```

Este comando genera `database/.env` con cinco contraseñas aleatorias independientes, levanta el contenedor, espera su comprobación de salud, instala `SGLC_ITPN` y comprueba el acceso de los tres usuarios técnicos. No necesita `npm ci` para ejecutar las herramientas de base de datos; utilizan módulos incorporados de Node.js. Para trabajar con el frontend sí se necesita instalar sus dependencias.

La instalación inicial crea cuatro roles de aplicación, cinco categorías y una cuenta Responsable activa. No agrega equipos ni laboratorios ficticios. Las claves no se imprimen: se consultan únicamente en el archivo local `database/.env`, excluido de Git y de los paquetes de entrega.

Para personalizar puerto, correo o claves antes de instalar:

```powershell
npm run db:env
# Editar database/.env localmente; no compartir su contenido.
npm run db:setup
```

Conservar las contraseñas generadas es la opción recomendada. Las personalizadas deben tener entre 16 y 128 caracteres, sin saltos de línea, y cumplir la política de SQL Server. El generador no sobrescribe archivos existentes. `.env.example` sirve como referencia de nombres, no contiene claves utilizables. Los comandos suministrados leen y validan `.env`; usarlos en lugar de invocar Compose manualmente evita diferencias de interpretación de caracteres especiales.

Si solo se recibió esta carpeta `database`, se puede ejecutar `node tools/db.mjs setup` desde ella. Todos los comandos del instalador admiten esta forma directa, sin npm.

## Conexión desde SSMS

| Opción                       | Valor                                                                               |
| ---------------------------- | ----------------------------------------------------------------------------------- |
| Servidor                     | `127.0.0.1,14333` (o el puerto configurado)                                         |
| Autenticación                | Autenticación de SQL Server                                                         |
| Base de la aplicación        | `SGLC_ITPN`                                                                         |
| Administrador de instalación | `sa`; clave `MSSQL_SA_PASSWORD` de `.env`                                           |
| Certificado local            | Activar «Confiar en el certificado del servidor» para este contenedor de desarrollo |

El puerto se publica exclusivamente en la interfaz local. El contenedor contiene `sqlcmd`; no es necesario instalarlo en Windows. Los archivos usan UTF-8 y comandos SQLCMD (`:r`, variables). El instalador resuelve las variables por entorno y codifica los valores como hexadecimal UTF-16; no se deben pegar contraseñas dentro de los SQL. Para consultar evidencias en SSMS, ejecutar las consultas de `08_queries.sql` y `tests/04_rubric.sql` sustituyendo únicamente `$(DatabaseName)` por `SGLC_ITPN`.

## Comandos

| Comando en la raíz                | Acción                                                                                                   |
| --------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `npm run db:env`                  | Crear credenciales locales si todavía no existen.                                                        |
| `npm run db:setup`                | Preparación completa: entorno, contenedor e instalación.                                                 |
| `npm run db:up`                   | Iniciar SQL Server, sin instalar el esquema.                                                             |
| `npm run db:install`              | Instalar/reaplicar la versión 1 sobre el contenedor iniciado.                                            |
| `npm run db:seed`                 | Agregar la demostración opcional, sin vaciar tablas.                                                     |
| `npm run db:test`                 | Ejecutar pruebas reales en `SGLC_ITPN_Pruebas`, incluida concurrencia.                                   |
| `npm run db:check`                | Nueve pruebas de herramientas Node, sin Docker.                                                          |
| `npm run db:syntax`               | Descargar ScriptDom oficial y verificar sintaxis T-SQL; requiere PowerShell 7 e internet la primera vez. |
| `npm run db:rubric`               | Mostrar consultas y metadatos de la rúbrica, sin contraseñas.                                            |
| `npm run db:status`               | Consultar estado del contenedor.                                                                         |
| `node database/tools/db.mjs logs` | Últimas 80 líneas del servidor.                                                                          |
| `npm run db:backup`               | Crear `.bak` con CHECKSUM y ejecutar RESTORE VERIFYONLY.                                                 |
| `npm run db:down`                 | Detener el contenedor y conservar los volúmenes.                                                         |

Los datos permanecen en `sglc-itpn-db_sql_data`. El respaldo se crea en `/var/opt/mssql/data` dentro del mismo volumen, se verifica y se copia a `database/backups/` en Windows (carpeta ignorada por Git). `down` no usa `-v`. Conservar también una copia fuera del equipo para poder recuperar ante una pérdida del disco. `RESTORE VERIFYONLY` comprueba el archivo; no sustituye una restauración de ensayo. No se ejecutan restauraciones automáticas ni comandos `DROP DATABASE`.

La reinstalación conserva datos y contraseñas existentes. Actualiza vistas, procedimientos y triggers mediante `CREATE OR ALTER`, y solo crea tablas/índices ausentes. **No es un motor de migraciones de columnas**: cualquier cambio posterior del esquema necesita una migración versionada. Una instalación fallida se puede corregir y repetir; los archivos DDL no forman una única transacción global. La semilla inicial sí es transaccional.

No borrar `.env` para cambiar una contraseña: los volúmenes conservan los logins anteriores. Editar el archivo no rota claves SQL ni cambia el hash del administrador ya creado. Una rotación posterior debe coordinarse con `ALTER LOGIN` y el flujo de cuentas del backend. La instalación verifica las credenciales técnicas para detectar archivos y volúmenes desincronizados.

## Cuentas y permisos

Los tres logins SQL son identidades de conexión al motor, distintas de las cuentas que iniciarán sesión en la aplicación:

| Login SQL / usuario de base | Rol SQL             | Acceso previsto                                                                                                                                       |
| --------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sglc_itpn_api`             | `sglc_api_role`     | Ejecutar los 20 procedimientos públicos. Sin DML directo a tablas. Uso del servidor REST.                                                             |
| `sglc_itpn_reportes`        | `sglc_report_role`  | Consultar vistas de reportes, usuarios públicos y auditoría. Sin escritura ni lectura de hashes.                                                      |
| `sglc_itpn_soporte`         | `sglc_support_role` | Consultar reportes y ejecutar inicio, seguimiento y cierre de mantenimiento, acreditando un Responsable de aplicación. Sin administración de cuentas. |

`05_security.sql` contiene `CREATE LOGIN`, `CREATE USER`, `CREATE ROLE`, `GRANT`, `DENY` y membresías. La cadena de propiedad entre módulos y tablas con propietario `dbo` permite los procedimientos autorizados sin conceder acceso directo a las tablas. Se rechazan nombres reservados con otro tipo/SID, usuarios en roles fijos de base y logins con membresías de servidor; no se modifican privilegios globales existentes. Un DBA debe revisar permisos adicionales heredados si instala sobre una instancia compartida.

Los roles de aplicación están en `dbo.Rol`: 1 Responsable, 2 Coordinación, 3 Docente y 4 Alumno. Los usuarios finales no reciben logins SQL. El registro público solo crea Docente/Alumno inactivos. La activación y administración corresponden al Responsable. Los procedimientos comprueban actor y rol; Express obtiene ese actor de la sesión autenticada, nunca del cuerpo HTTP.

## Demostración opcional

```powershell
npm run db:seed
```

Agrega un laboratorio, ocho computadoras, una incidencia y un mantenimiento en curso, más cuentas ficticias de Coordinación, Docente y Alumno con correos `coordinacion@sglc.example`, `docente@sglc.example` y `alumno@sglc.example`. Su contraseña de prueba es `PruebaSGLC2026!`. La cuenta Responsable conserva la clave privada generada en `SGLC_ADMIN_PASSWORD`.

Estas cuentas permiten entrar al frontend servido por Express en modo REST. La demostración independiente `dev:mock` conserva sus propias cuentas. No se reutilizan contraseñas del administrador en la semilla. Repetirla no restablece cuentas existentes ni reabre intervenciones ya atendidas. Sus pasos se confirman por procedimiento; no constituye una sola operación atómica.

## Organización y siguientes pasos

- [Modelo, relaciones y diccionario](docs/MODELO.md).
- [Correspondencia con la rúbrica y evidencias](docs/RUBRICA.md).
- [Integración de Express y el frontend](docs/INTEGRACION_EXPRESS.md).
- [Resultados y límites de verificación](docs/VERIFICACION.md).

`sql/install.sql` coordina los archivos `00` a `06`. `07_demo.sql` es opcional; `08_queries.sql` contiene consultas para la evaluación. `tests/` contiene pruebas de integridad, permisos, concurrencia y metadatos. `tools/` contiene el instalador sin dependencias y la validación de sintaxis.

Del script «ACTIVIDAD 5.2 · gestion_equipos» proporcionado por el usuario se aprovecharon las consultas relacionadas, validación de existencia/longitudes, parámetros OUTPUT, validación de capacidad, manejo de errores de unicidad y transacciones con `XACT_ABORT`, `TRY/CATCH`, bloqueos y rollback verificable. Se adaptaron al modelo actual: UUID, cuentas consolidadas y mantenimiento por equipo. La capacidad cuenta todos los recursos registrados, según el frontend existente. No se importa ni se sobrescribe la antigua base `gestion_equipos`, y no se añade mantenimiento por laboratorio ni préstamos.

La imagen `2022-latest` recibe actualizaciones. Para repetir exactamente un entorno se puede fijar `MSSQL_IMAGE` a un digest oficial `mcr.microsoft.com/mssql/server@sha256:…`. SQL Server Developer en Docker es el entorno de desarrollo; esta entrega se ejecuta localmente con Express y la instancia Windows. Vercel continúa alojando únicamente el frontend: ninguna variable SQL debe llevar prefijo `VITE_`.

Referencias: [SQL Server en Docker, Microsoft](https://learn.microsoft.com/en-us/sql/linux/quickstart-install-connect-docker), [creación de logins](https://learn.microsoft.com/en-us/sql/t-sql/statements/create-login-transact-sql?view=sql-server-ver17) y [variables de SQLCMD](https://learn.microsoft.com/en-us/sql/tools/sqlcmd/sqlcmd-use-scripting-variables?view=sql-server-ver17).
