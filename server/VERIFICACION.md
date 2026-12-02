# Verificación de Express y SQL Server local

Fecha: 1 de diciembre de 2026. Instancia: `localhost\MSSQLSERVER01`, autenticación Windows. Base principal: `SGLC_ITPN`; base aislada: `SGLC_ITPN_Pruebas`.

## Resultados ejecutados

| Comprobación                              | Resultado                                                                                                                                                             |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compilación React + Express TypeScript    | Correcta con `npm run build`.                                                                                                                                         |
| Pruebas frontend                          | 43 correctas en cuatro archivos.                                                                                                                                      |
| Pruebas HTTP y adaptador SQL              | 22 correctas en dos archivos; utilizan repositorio/driver de prueba.                                                                                                  |
| Herramientas de base y hashes             | 9 pruebas Node correctas.                                                                                                                                             |
| T-SQL con Microsoft ScriptDom             | 14 archivos sin errores sintácticos con TSql160Parser.                                                                                                                |
| Sintaxis del instalador PowerShell        | Correcta.                                                                                                                                                             |
| Instalación nativa real                   | SQL `00` a `06` ejecutados correctamente en `SGLC_ITPN`.                                                                                                              |
| Acceso del controlador Windows de Express | `db:check-local` conecta y encuentra el esquema.                                                                                                                      |
| SQL real en base aislada                  | Integridad, permisos con EXECUTE AS, rollback controlado, triggers de varias filas y metadatos correctos.                                                             |
| Concurrencia real                         | Dos conexiones intentan intervenir el mismo equipo: una confirma, otra se rechaza con 51006; queda una intervención activa y estado coherente.                        |
| Integración HTTP + SQL real               | Login, registro pendiente, activación, permisos, inventario, reporte de incidencia, mantenimiento/cierre, filtros de Alumno y logout correctos.                       |
| Semilla real de demostración              | Un laboratorio, ocho computadoras, tres cuentas ficticias además del Responsable, una incidencia y un mantenimiento activo.                                           |
| Arranque conjunto                         | Comprobado un único puerto para Express + frontend compilado y para Express + Vite en desarrollo; rutas SPA, configuración REST, archivos estáticos y 401 sin sesión. |

También se comprobó el navegador real: acceso con Coordinación, indicador «API conectada» y panel con ocho equipos, siete disponibles y una intervención en curso.

Las pruebas de arranque se realizaron inicialmente sin motor, comprobando también la respuesta 503. Posteriormente el usuario proporcionó la instancia y se completaron instalación, pruebas SQL y el flujo HTTP/SQL real. No se utiliza un fallo simulado del motor como evidencia de conexión exitosa.

## Casos cubiertos por las pruebas del backend

Sesión obligatoria, cookie HttpOnly/SameSite, tokens almacenados solo como hash, credenciales y cuentas inactivas con respuesta neutra, revocación al salir/cambiar contraseña, restricciones de roles, actor derivado de sesión, rechazo de campos inesperados, registro sin privilegios, Host/Origin locales, tipos y longitudes, traducción de todas las mutaciones a procedimientos constantes, error SQL sin detalles privados, límite de acceso y validación de If-Match.

El adaptador se prueba con parámetros separados del batch, opciones SET para índices filtrados, limpieza de contexto, configuración ODBC y descarte del pool tras timeout. Se añadieron casos para GUID secuenciales de SQL Server y parámetros binarios NULL después de comprobar el comportamiento real de msnodesqlv8. No se copian valores introducidos por el usuario dentro del SQL; el valor NULL se emite como constante cuando corresponde para evitar que el driver lo convierta en un buffer vacío.

## Límites

La integración real usa la identidad Windows actual. Los permisos de las tres cuentas técnicas se verificaron mediante EXECUTE AS en SQL; no se afirma una conexión con usuario/contraseña SQL ni que esté habilitado el modo mixto. El flujo local funciona con autenticación Windows.

No se hicieron pruebas de carga prolongada, recuperación de respaldos, despliegue de producción ni envío de correo. La recuperación de contraseña es administrada desde Cuentas. Los límites por IP se almacenan en memoria. El frontend todavía no envía rowversion al editar y no hay claves de idempotencia para reintentar escrituras inciertas.

Las pruebas reales dejan fixtures identificados en la base aislada y no vacían la aplicación. Las credenciales privadas, archivos de respaldo, node_modules y código compilado de servidor no se publican en Git ni se incluyen en el ZIP de código fuente.

Para repetir:

```powershell
npm run test:server
npm test
npm run db:check
npm run db:test-local
npm run test:sql
npm run build
```
