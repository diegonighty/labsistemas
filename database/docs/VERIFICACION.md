# Verificación SQL Server

Fecha: 1 de diciembre de 2026. La instalación y pruebas reales se completaron en `localhost\MSSQLSERVER01` con autenticación Windows. Ver el [informe completo de Express y SQL](../../server/VERIFICACION.md).

| Comprobación                                  | Resultado                                                                                                         |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Microsoft ScriptDom 180.154.0 / TSql160Parser | 14 archivos SQL sin errores de sintaxis.                                                                          |
| Herramientas de instalación y scrypt          | 9 pruebas correctas.                                                                                              |
| Instalación `00` a `06`                       | Correcta en SGLC_ITPN y SGLC_ITPN_Pruebas.                                                                        |
| Restricciones                                 | PK, FK, UNIQUE, CHECK con IN/LIKE y DEFAULT verificados con errores esperados.                                    |
| Reglas                                        | Capacidad, registro pendiente, roles, estados de incidencia/intervención y rowversion comprobados.                |
| Rollback                                      | Un error controlado al cerrar mantenimiento revierte los cambios de intervención, incidencia, equipo y auditoría. |
| Triggers                                      | INSERT, UPDATE y DELETE procesan varias filas con efectos y auditoría correctos.                                  |
| Usuarios SQL                                  | EXECUTE AS confirma lecturas/ejecuciones autorizadas y error 229 al intentar accesos denegados.                   |
| Concurrencia                                  | Dos conexiones: una intervención activa y un rechazo 51006; sin estado parcial.                                   |
| API + SQL                                     | Flujo HTTP real de acceso, activación, inventario, incidencias, mantenimiento y filtros correcto.                 |

Los resultados funcionales provienen de ejecutar `npm run db:test-local` y `npm run test:sql`, no solo del analizador sintáctico. Los archivos de evidencia son `tests/01_functional.sql`, `02_permissions.sql`, `03_concurrency_fixture.sql` y `04_rubric.sql`. La base aislada conserva los fixtures con sufijos distintos en cada ejecución. No se ejecuta DROP DATABASE ni se vacía SGLC_ITPN.

El entorno Docker permanece preparado como alternativa, pero no se ejecutó aquí. No se probaron backups/restauración ni conexiones con contraseña de los logins técnicos; sus roles y permisos sí se probaron con suplantación de usuario en la base. No se afirma prueba de carga ni disponibilidad institucional.

Referencia: [TSql160Parser, Microsoft](https://learn.microsoft.com/en-us/dotnet/api/microsoft.sqlserver.transactsql.scriptdom.tsql160parser?view=sql-transactsql-161).
