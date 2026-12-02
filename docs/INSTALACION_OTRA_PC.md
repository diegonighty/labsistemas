# Instalar SGLC ITPN en otra PC con Windows

Esta guía prepara el proyecto completo para una demostración local: React, Express y SQL Server en el mismo equipo. El navegador usa `http://localhost:3000`; Express sirve el panel y `/api/v1`. Los préstamos de equipos están excluidos.

La instalación crea una **base nueva con su esquema y, opcionalmente, datos ficticios**. Clonar el repositorio no traslada los registros de la PC original ni sus contraseñas privadas.

## 1. Instalar los requisitos

Usar Windows de 64 bits y estos instaladores oficiales:

| Componente | Qué instalar                                                                                                   | Enlace                                                                                                             |
| ---------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Node.js    | Rama 22 de 64 bits, versión 22.19 o posterior; es la rama utilizada para verificar este proyecto. Incluye npm. | [Descargar Node.js](https://nodejs.org/en/download)                                                                |
| SQL Server | Motor 2022 o posterior. Express o Developer sirven para esta demostración.                                     | [Descargar SQL Server](https://www.microsoft.com/en-us/sql-server/sql-server-downloads)                            |
| SSMS       | SQL Server Management Studio para conectarse y administrar la instancia.                                       | [Instalar SSMS](https://learn.microsoft.com/en-us/ssms/install/install)                                            |
| ODBC       | Microsoft ODBC Driver 18 for SQL Server, x64.                                                                  | [Descargar ODBC Driver 18](https://learn.microsoft.com/en-us/sql/connect/odbc/download-odbc-driver-for-sql-server) |
| Git        | Necesario si se elige clonar; con el ZIP es opcional.                                                          | [Git para Windows](https://git-scm.com/download/win)                                                               |

SSMS y el motor son instalaciones distintas: tener SSMS no significa que haya un servicio SQL Server ejecutándose. No se necesitan Docker, Vercel, Visual Studio ni sqlcmd para el procedimiento de esta guía. Si el instalador ODBC solicita un componente adicional, seguir sus indicaciones oficiales.

Cerrar y abrir de nuevo PowerShell después de instalar Node/Git. Comprobar:

```powershell
node --version
npm.cmd --version
git --version
```

Los comandos usan `npm.cmd` para funcionar en Windows incluso cuando PowerShell restringe `npm.ps1`. En CMD o en una consola que ya admita `npm`, ambas formas equivalen.

## 2. Preparar SQL Server y anotar la instancia

Al instalar el motor, elegir autenticación de Windows y agregar el usuario Windows que hará la instalación como administrador de SQL Server. La creación de la base y los logins requiere permisos de DBA en **SQL Server**; abrir PowerShell como administrador de Windows por sí solo no concede esos permisos.

Abrir SSMS, seleccionar autenticación de Windows y comprobar que se puede conectar. Usar exactamente el nombre de esa instancia en la configuración del proyecto:

| Instalación del motor                       | Nombre de ejemplo         |
| ------------------------------------------- | ------------------------- |
| Instancia predeterminada                    | `localhost`               |
| SQL Server Express con instancia SQLEXPRESS | `localhost\SQLEXPRESS`    |
| Instancia nombrada como la PC original      | `localhost\MSSQLSERVER01` |

El nombre de la PC original **no tiene que coincidir** con el de la nueva. La plantilla del proyecto contiene `localhost\MSSQLSERVER01`; cambiarlo si se eligió otra instancia.

Si la API no puede conectar, revisar SQL Server Configuration Manager → SQL Server Network Configuration → Protocols for la instancia → TCP/IP. Habilitarlo si es necesario y reiniciar el servicio SQL Server de esa instancia. Para resolver una instancia nombrada, usar SQL Server Browser o configurar un puerto TCP fijo. [Instrucciones de Microsoft](https://learn.microsoft.com/en-us/sql/database-engine/configure-windows/enable-or-disable-a-server-network-protocol).

No crear manualmente `SGLC_ITPN` antes de continuar: el instalador prepara su intercalación, aislamiento, tablas y procedimientos. Se puede estar conectado a `master` en SSMS mientras se instala.

## 3. Descargar el proyecto

Con Git, por ejemplo en `C:\Proyectos`:

```powershell
New-Item -ItemType Directory -Force C:\Proyectos | Out-Null
Set-Location C:\Proyectos
git clone https://github.com/diegonighty/labsistemas.git
Set-Location labsistemas
```

Alternativamente, abrir [el repositorio](https://github.com/diegonighty/labsistemas), elegir **Code → Download ZIP**, extraerlo por completo y abrir PowerShell dentro de la carpeta que contiene `package.json`. No ejecutar desde el interior del ZIP.

## 4. Instalar dependencias y configurar la conexión

Desde la carpeta del proyecto:

```powershell
npm.cmd ci
if (-not (Test-Path -LiteralPath server/.env)) {
    Copy-Item server/.env.example server/.env
}
notepad server/.env
```

La primera instalación requiere internet. `npm ci` instala las versiones fijadas por `package-lock.json`, incluido el controlador opcional `msnodesqlv8` para autenticación Windows.

En `server/.env`, ajustar estos valores y guardar:

```dotenv
APP_HOST=127.0.0.1
APP_PORT=3000
DB_AUTH=windows
DB_SERVER=localhost\SQLEXPRESS
DB_PORT=
DB_NAME=SGLC_ITPN
DB_ENCRYPT=true
DB_TRUST_CERTIFICATE=true
DB_ODBC_DRIVER=ODBC Driver 18 for SQL Server
SESSION_HOURS=8
```

El ejemplo usa SQLEXPRESS: reemplazar únicamente `DB_SERVER` por la instancia comprobada en SSMS. Con una instancia nombrada, dejar `DB_PORT` vacío. Si se usa un puerto fijo, configurar `DB_SERVER=localhost` y `DB_PORT=1433` (o el real), sin `\INSTANCIA` en el nombre. No combinar ambos métodos.

En modo Windows no se introduce la contraseña de Windows en el archivo: Node utiliza la identidad de quien lo ejecuta. `DB_USER` y `DB_PASSWORD` se ignoran en este modo. La opción de confiar en el certificado corresponde a esta conexión de demostración local.

## 5. Instalar la base de datos

Con el servicio SQL iniciado y la misma identidad Windows autorizada en SSMS:

```powershell
npm.cmd run db:setup-local
npm.cmd run db:check-local
```

El primer comando ejecuta los scripts y crea `SGLC_ITPN`, sus tablas, vistas, procedimientos, triggers, roles, tres logins SQL y una cuenta web Responsable. El segundo comprueba la conexión real del controlador que utiliza Express y la presencia del esquema.

La instalación genera **`database/.env`** con cinco contraseñas aleatorias independientes. Para entrar al panel como Responsable, consultar en ese archivo:

```text
SGLC_ADMIN_EMAIL
SGLC_ADMIN_PASSWORD
```

Se usan sus valores, sin las comillas delimitadoras del archivo. No confundir estas credenciales de la aplicación con el usuario Windows, el login SQL ni las cuentas del mock.

`server/.env` y `database/.env` son archivos locales excluidos de Git. En una instalación nueva se generan credenciales nuevas. Conservarlos si se quiere seguir usando esa base: borrar el archivo y reinstalar **no restablece** la contraseña de una cuenta existente. Las claves se cambian desde Configuración/Cuentas o mediante el procedimiento de administración que corresponda.

La instalación no vacía bases existentes. Reaplicar scripts no es una migración de columnas ni una operación para restablecer contraseñas. Si existe otra base con el mismo nombre y un esquema distinto, el instalador se detiene en lugar de sobrescribirla.

## 6. Cargar la demostración opcional

```powershell
npm.cmd run db:seed-local
```

Agrega un laboratorio, ocho computadoras, una incidencia y una intervención activa, además de estas cuentas ficticias:

| Rol          | Correo                      | Contraseña de prueba |
| ------------ | --------------------------- | -------------------- |
| Coordinación | `coordinacion@sglc.example` | `PruebaSGLC2026!`    |
| Docente      | `docente@sglc.example`      | `PruebaSGLC2026!`    |
| Alumno       | `alumno@sglc.example`       | `PruebaSGLC2026!`    |

El Responsable conserva la contraseña privada generada en `database/.env`. Repetir la semilla no reemplaza cuentas existentes ni reabre mantenimientos finalizados.

## 7. Compilar y presentar

```powershell
npm.cmd run build
npm.cmd start
```

Dejar esa consola abierta y entrar a **http://localhost:3000**. Para comprobar la API en otra consola:

```powershell
Invoke-RestMethod http://localhost:3000/api/v1/health
```

La respuesta correcta indica `status: ok` y `database: connected`. Entrar al panel con el Responsable o las cuentas de prueba; el encabezado muestra **API conectada**. Frontend y backend usan el mismo puerto. No abrir `dist/index.html` por doble clic ni usar `npm run preview` como servidor de la demostración SQL: el comando que entrega la API es `npm start`.

Después de configurar la base, también se puede abrir **`iniciar.cmd`** con doble clic: instala dependencias si faltan, compila y arranca. **`configurar-db.cmd`** instala/comprueba la base usando el `server/.env` ya ajustado.

Para detener, presionar **Ctrl+C** en la consola. Los datos siguen guardados en SQL Server. Para volver a abrir, usar `npm.cmd start`; tras cambiar código, ejecutar primero `npm.cmd run build`. El servicio SQL debe continuar iniciado.

## 8. Desarrollo y pruebas

Para modificar el código con recarga automática de Express y Vite:

```powershell
npm.cmd run dev
```

Para verificar la instalación:

```powershell
npm.cmd test
npm.cmd run test:server
npm.cmd run db:check
npm.cmd run db:test-local
npm.cmd run test:sql
```

`db:test-local` prepara **`SGLC_ITPN_Pruebas`** y verifica integridad, permisos, rollback, triggers y concurrencia. `test:sql` usa esa misma base para recorrer HTTP + SQL real. Conservan fixtures de prueba y no vacían `SGLC_ITPN`. Los resultados de la PC original están en [server/VERIFICACION.md](../server/VERIFICACION.md); repetir las pruebas confirma la nueva PC.

`npm.cmd run dev:mock` abre la demostración independiente del navegador. Tiene otras cuentas y almacenamiento; no sirve para comprobar que SQL Server funciona.

## 9. Problemas frecuentes

| Problema                                    | Qué comprobar                                                                                                                             |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `node`/`npm` no se reconoce                 | Reabrir la consola después de instalar Node y verificar que su carpeta está en PATH.                                                      |
| PowerShell bloquea `npm.ps1`                | Usar `npm.cmd`, como en esta guía; no hace falta cambiar la política global.                                                              |
| No se pudo cargar el controlador Windows    | Instalar ODBC Driver 18 x64 y ejecutar `npm.cmd run db:driver-windows`. Revisar la salida de instalación del controlador opcional.        |
| SSMS conecta, pero la API no                | Revisar instancia, TCP, puerto fijo o SQL Browser y ejecutar `npm.cmd run db:check-local`.                                                |
| Error de permisos al crear base/logins      | Autorizar la identidad Windows como DBA de SQL Server para la instalación.                                                                |
| La base ya existe con otra configuración    | Revisar el diagnóstico; no borrar una base con datos para forzar la instalación.                                                          |
| Login web rechazado                         | Leer `SGLC_ADMIN_EMAIL/PASSWORD` del archivo generado en esta PC. Las claves del mock y Windows no son las de la aplicación.              |
| Error 429                                   | El login admite 10 intentos por IP en 10 minutos; esperar esa ventana.                                                                    |
| Puerto 3000 ocupado                         | Detener la otra instancia de la aplicación o elegir otro `APP_PORT` en `server/.env` y reiniciar. Abrir ese mismo puerto en el navegador. |
| No puede entrar otra computadora por la red | Esta versión escucha solo en loopback para una demostración en la misma PC. En cada equipo se abre su propio localhost.                   |

## Actualizar después

Detener la aplicación y, si se clonó con Git, ejecutar:

```powershell
git pull --ff-only
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Conservar los `.env` privados. Revisar las notas de nuevas versiones antes de aplicar cambios de esquema: `db:setup-local` no sustituye migraciones versionadas. El repositorio contiene código, scripts y semilla; una migración de los **datos actuales** a otro equipo requiere un respaldo/restauración de SQL Server y revisión de cuentas/permisos aparte de esta instalación nueva.

Más detalles: [guía de Express](../server/README.md), [modelo SQL](../database/docs/MODELO.md) y [rúbrica](../database/docs/RUBRICA.md).
