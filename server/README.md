# Backend Express y demostración local en Windows

Express 5 + TypeScript sirve la API REST y el frontend React/Vite desde un único proceso y puerto. SQL Server conserva los datos; se accede mediante los procedimientos de `database/sql/04_procedures.sql`. La aplicación escucha únicamente en loopback. Esta entrega está preparada para demostración local en el mismo equipo y no necesita Docker.

Para un equipo nuevo, seguir primero [Instalar en otra PC con Windows](../docs/INSTALACION_OTRA_PC.md), que incluye requisitos, descarga del repositorio y configuración de una instancia distinta.

## Preparar el equipo

1. Instalar Node.js **22.19 o posterior**, de 64 bits.
2. Instalar el **motor SQL Server 2022 o posterior** (Express o Developer para desarrollo) y mantener su servicio iniciado. Instalar SSMS para administrarlo: SSMS por sí solo no instala el motor.
3. Instalar [Microsoft ODBC Driver 18 para SQL Server](https://learn.microsoft.com/en-us/sql/connect/odbc/download-odbc-driver-for-sql-server). La dependencia `msnodesqlv8` permite usar la identidad de Windows del proceso Node.
4. Asegurarse de que esa identidad Windows tiene permisos para crear la base y los logins durante la instalación.

La conexión de la API debe alcanzar la instancia por TCP. Si no está habilitado, abrir SQL Server Configuration Manager → SQL Server Network Configuration → Protocols for la instancia → habilitar TCP/IP y reiniciar su servicio. Para una instancia nombrada, iniciar SQL Server Browser o usar un puerto TCP fijo. No es necesario publicar SQL Server en internet. [Instrucciones de Microsoft](https://learn.microsoft.com/en-us/sql/database-engine/configure-windows/enable-or-disable-a-server-network-protocol).

## Instalar y configurar el proyecto

Desde la raíz del repositorio:

```powershell
npm ci
Copy-Item server/.env.example server/.env
```

La plantilla ya indica la instancia proporcionada por el usuario, `localhost\MSSQLSERVER01`. El paso de copia se hace solo si `server/.env` todavía no existe. También se crea automáticamente en el primer arranque. Editarlo según el nombre de servidor que se usaría en SSMS:

```dotenv
# Instancia predeterminada:
DB_AUTH=windows
DB_SERVER=localhost
DB_PORT=
DB_NAME=SGLC_ITPN
```

Para SQL Server Express con instancia nombrada:

```dotenv
DB_AUTH=windows
DB_SERVER=localhost\SQLEXPRESS
DB_PORT=
DB_NAME=SGLC_ITPN
```

Para una instancia que escucha en un puerto fijo, usar `DB_SERVER=localhost` y `DB_PORT=1433` (o su puerto real), sin sufijo de instancia. No configurar a la vez una instancia nombrada y un puerto. Con autenticación de Windows, `DB_USER` y `DB_PASSWORD` no se usan: la identidad es la de quien arranca Node.

La instalación normal incluye `msnodesqlv8` como dependencia opcional. Si npm no pudo instalarlo, ejecutar `npm run db:driver-windows` tras instalar el controlador ODBC. Con npm 11, `allowScripts` del proyecto permite únicamente los scripts de instalación declarados para esbuild y msnodesqlv8.

Preparar la base y comprobar acceso:

```powershell
npm run db:setup-local
npm run db:seed-local     # Opcional: registros ficticios para mostrar el panel
npm run db:check-local
```

`db:setup-local` ejecuta los mismos SQL `00` a `06` mediante Windows PowerShell y .NET SqlClient con autenticación integrada; no requiere sqlcmd ni módulos PowerShell adicionales. No instala SQL Server, no cambia sus protocolos, no habilita modo mixto y no modifica cuentas Windows. Necesita permisos de DBA de la instancia. Genera `database/.env` con las contraseñas iniciales si no existe; no imprime esas claves ni sobrescribe las existentes. La política de ejecución se aplica solo al proceso PowerShell que ejecuta el script local.

## Abrir la aplicación

Para desarrollar, un solo comando inicia Express y Vite con recarga:

```powershell
npm run dev
```

Para presentar la aplicación compilada:

```powershell
npm run build
npm start
```

Abrir **http://localhost:3000**. El puerto se cambia con `APP_PORT` en `server/.env`; frontend y API comparten ese puerto y origen. `iniciar.cmd` instala dependencias si faltan, compila y arranca. `configurar-db.cmd` ejecuta la instalación y comprobación de base; configurar antes `server/.env`.

Express incorpora `/runtime-config.js` antes de cargar React para seleccionar REST y `/api/v1`, tanto en desarrollo como compilado. No es necesario editar variables `VITE_` para arrancar la versión real. El servidor puede abrir el formulario aunque SQL no esté disponible, pero las operaciones mostrarán un error y **no cambiarán silenciosamente al mock**. La comprobación de conectividad está en `GET /api/v1/health` y `npm run db:check-local`.

Para usar la antigua demostración independiente del navegador, ejecutar `npm run dev:mock` con `VITE_DATA_MODE=mock`. Sus datos y contraseñas son distintos de los de SQL Server.

## Credenciales de la aplicación

La cuenta inicial Responsable usa `SGLC_ADMIN_EMAIL` y `SGLC_ADMIN_PASSWORD` de **`database/.env`**. Se introduce en el formulario web. Su contraseña se almacena como scrypt en SQL Server. Cambiar este archivo posteriormente no cambia la contraseña de una cuenta ya instalada: usar Cuentas o Configuración.

La semilla opcional crea `coordinacion@sglc.example`, `docente@sglc.example` y `alumno@sglc.example` con contraseña **`PruebaSGLC2026!`**, un laboratorio, ocho computadoras, una incidencia y un mantenimiento en curso. Son cuentas de demostración, no identidades institucionales. No se incluyen préstamos.

Los usuarios web no son logins del motor. Los tres logins SQL preparados para la rúbrica siguen existiendo, con sus usuarios/roles y permisos. Para esta demostración en modo Windows, la API hereda los permisos SQL de tu identidad: las rutas y los procedimientos siguen comprobando los roles de aplicación. No se reducen los privilegios de una cuenta Windows que ya sea DBA.

También se admite conexión con el login SQL limitado creado por los scripts, si la instancia tiene autenticación mixta habilitada:

```dotenv
DB_AUTH=sql
DB_SERVER=localhost
DB_PORT=1433
DB_USER=sglc_itpn_api
DB_PASSWORD=valor de SGLC_API_PASSWORD de database/.env
```

En este modo se usa Tedious, sin controlador nativo ODBC. Los instaladores `db:setup-local`, `db:seed-local` y `db:test-local` siguen utilizando Windows como administrador. Si se elige el modo SQL, comprobar también que las contraseñas de `.env` y los logins de la instancia coinciden. El instalador no rota claves existentes.

## API implementada

Prefijo `/api/v1`. Las respuestas y cuerpos coinciden con [el contrato del frontend](../docs/API_REST.md).

| Rutas                                                                                      | Función                                                                                                                   |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `GET /health`                                                                              | Conexión al motor y presencia del esquema.                                                                                |
| `POST /auth/login`, `GET /auth/me`, `POST /auth/logout`                                    | Sesión mediante cookie y revocación.                                                                                      |
| `POST /auth/register`                                                                      | Cuenta Docente/Alumno inactiva, pendiente de activación.                                                                  |
| `POST /auth/recovery`                                                                      | Validación y respuesta neutra; la recuperación la realiza un Responsable desde Cuentas. No se envía ni se promete correo. |
| `PATCH /auth/me`, `PUT /auth/password`                                                     | Perfil propio y cambio de contraseña. El cambio invalida todas las sesiones y requiere volver a entrar.                   |
| `GET /workspace`                                                                           | Siete colecciones en una sola instantánea SQL, filtradas por rol. Es la ruta que usa React.                               |
| `GET /users`, `/labs`, `/categories`, `/equipment`, `/incidents`, `/maintenance`, `/audit` | Colecciones del contrato original; cada llamada consulta su propio workspace.                                             |
| `POST /labs`, `/categories`, `/equipment`, `/users`                                        | Alta por Responsable.                                                                                                     |
| `PATCH /labs/:id`, `/categories/:id`, `/equipment/:id`, `/users/:id`                       | Edición completa por Responsable.                                                                                         |
| `POST /incidents`, `PATCH /incidents/:id`                                                  | Reporte por actor habilitado; revisión por Responsable.                                                                   |
| `POST /maintenance`, `PATCH /maintenance/:id`, `POST /maintenance/:id/finish`              | Inicio, seguimiento y cierre por Responsable.                                                                             |

El backend deriva el actor de la sesión. Los cuerpos estrictos rechazan campos inesperados como `ActorId`. Las rutas de edición reciben el DTO completo que envía el panel, no un patch parcial de columnas arbitrarias. Los identificadores se validan como GUID de SQL Server, incluidos los generados por NEWSEQUENTIALID y los tipos, estados y longitudes se validan antes de SQL. El registro público no recibe `active` ni privilegios administrativos.

Las ediciones y cierre/seguimiento de mantenimiento aceptan `If-Match: "0x0000000000000001"` con ocho bytes de rowversion. Se valida y se envía a `@VersionEsperada`; la UI actual todavía no lo manda, por lo que no evita sobrescrituras de una edición antigua. Fechas UTC se serializan con `Z`, bigint como string y el vínculo de incidencia NULL como `''` para el DTO actual.

## Seguridad y operación local

Las contraseñas usan scrypt (`N=131072`, `r=8`, `p=1`, sal aleatoria de 16 bytes). Se acotan a dos cálculos simultáneos para no agotar memoria. Las sesiones usan tokens aleatorios de 32 bytes y solo su SHA-256 llega a SQL. La cookie es HttpOnly, SameSite=Strict, limitada a `/api/v1`, con ocho horas por defecto. `SESSION_HOURS` permite entre 1 y 168 horas; el servidor comprueba la vigencia en cada petición.

El servidor escucha en loopback y solo admite Host `localhost`/`127.0.0.1`; las escrituras exigen Origin local con el puerto configurado. No usa CORS abierto ni confía en cabeceras de proxy. La cookie no lleva Secure porque la demo utiliza HTTP local. Helmet aplica cabeceras; CSP se relaja exclusivamente para Vite en desarrollo. No se publica `.env`, código de servidor ni credenciales como archivos estáticos.

Hay un límite de 10 intentos de login por IP cada 10 minutos, 5 registros/recuperaciones por hora y 600 solicitudes API cada 15 minutos. Se guardan en memoria del proceso y se reinician al detenerlo. En una demo local todas las cuentas del mismo navegador/equipo comparten la IP. Los cuerpos JSON se limitan a 32 KiB. Los errores del motor se traducen a respuestas neutras sin hashes ni sentencias.

Los valores se enlazan como parámetros tipados y los procedimientos pertenecen a una lista fija. Cada llamada prepara las opciones SET requeridas por índices filtrados y limpia `SESSION_CONTEXT` antes, después y en CATCH, en el mismo batch/conexión. Las transacciones pertenecen a los procedimientos, sin una transacción externa del driver. Un timeout o fallo de transporte descarta el pool; no se reintentan escrituras automáticamente, porque todavía no se almacenan claves de idempotencia.

El pool admite hasta cinco conexiones. Al salir se cierra el servidor y el pool. Los volúmenes de datos, cuentas y contraseñas no se eliminan al detener Node.

## Pruebas y diagnóstico

```powershell
npm run test:server       # Pruebas HTTP con repositorio de prueba; no requieren motor
npm test                 # Frontend
npm run db:check          # Herramientas de instalación y hashes
npm run db:test-local     # Integridad, permisos, rollback, triggers y concurrencia en SQL real
npm run test:sql          # Flujo HTTP completo contra SGLC_ITPN_Pruebas ya instalada
```

Las dos últimas requieren SQL Server. `test:sql` siempre fuerza la base aislada, usa las credenciales iniciales de `database/.env`, agrega fixtures con nombres nuevos y no vacía la base principal. Ambas se ejecutaron correctamente contra `localhost\MSSQLSERVER01`. Ver [resultados reales de esta entrega](VERIFICACION.md).

| Síntoma                            | Revisión                                                                                                                                  |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Driver nativo no disponible        | Instalar ODBC Driver 18 y ejecutar `npm run db:driver-windows`.                                                                           |
| No se encuentra servidor/instancia | Servicio SQL iniciado, `DB_SERVER` correcto, TCP habilitado y puerto/Browser configurado.                                                 |
| Usuario Windows sin acceso         | Conceder acceso a esa identidad desde SSMS; la instalación necesita permisos de DBA.                                                      |
| Falta la base o esquema            | Ejecutar `npm run db:setup-local` contra la instancia correcta.                                                                           |
| Acceso web rechazado               | Usar la cuenta SQL web de `database/.env`, no la contraseña de Windows ni las del mock.                                                   |
| Error 429 en login                 | Esperar la ventana de diez minutos; el límite lo impone Express.                                                                          |
| Error 403 de origen                | Abrir el frontend desde el mismo puerto de Express; clientes HTTP manuales deben enviar `Origin: http://localhost:3000` o el puerto real. |

Referencias: [Express](https://expressjs.com/en/5x/api/), [node-mssql y autenticación Windows](https://tediousjs.github.io/node-mssql/).
