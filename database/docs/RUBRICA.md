# Correspondencia con la rúbrica

Se prepararon evidencias para los cinco criterios del nivel Excelente de la imagen proporcionada: 20 puntos por criterio, 100 posibles. La calificación corresponde al docente. El análisis de sintaxis no sustituye demostrar los resultados en SQL Server.

| Criterio                            | Implementación                                                                                                                                                                      | Evidencia ejecutable                                                                                                                                 |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Diagrama de BD SQL Server           | Diez tablas; tipos Unicode, UUID, bigint, fechas UTC, bit, binarios y rowversion; PK, FK, UNIQUE, CHECK con IN/LIKE y DEFAULT.                                                      | [Diagrama y diccionario](MODELO.md), `sql/01_schema.sql`, restricciones negativas en `tests/01_functional.sql` y metadatos en `tests/04_rubric.sql`. |
| SELECT compuesto                    | JOIN y LEFT JOIN, GROUP BY, ORDER BY, LIKE, COUNT(), AS, BETWEEN, IN y diez VIEW. Consultas de inventario, disponibilidad, recurrencia, auditoría e intervenciones.                 | `sql/02_views.sql` y `sql/08_queries.sql`.                                                                                                           |
| Inicios de sesión, usuarios y roles | Tres logins SQL, tres usuarios mapeados y tres roles propios; permisos explícitos GRANT y DENY. Separados de los cuatro roles de usuario de la aplicación.                          | `sql/05_security.sql`, conexiones reales a los tres logins durante instalación y `tests/02_permissions.sql`.                                         |
| Procedimientos almacenados          | Veintidós procedimientos, veinte públicos y dos utilidades internas; quince escrituras transaccionales parametrizadas; SERIALIZABLE, SNAPSHOT para lectura, XACT_ABORT y TRY/CATCH. | `sql/04_procedures.sql`; rollback real en `tests/01_functional.sql` y carrera entre dos conexiones en `tools/db.mjs`.                                |
| Disparadores en eventos distintos   | Tres triggers permanentes: INSERT de incidencia, UPDATE de equipo y DELETE de sesión. Procesan conjuntos, no solo una fila.                                                         | `sql/03_triggers.sql`; pruebas con dos filas por sentencia en `tests/01_functional.sql`; eventos visibles en metadatos.                              |

## Tres ejemplos para exponer procedimientos y aislamiento

1. `api.usp_GuardarEquipo`: valida actor, claves, laboratorio operativo y ocupación antes de insertar o mover. Transacción SERIALIZABLE, applock y bloqueos de actualización impiden que dos altas excedan la capacidad mediante los procedimientos.
2. `api.usp_IniciarMantenimiento`: comprueba que el recurso existe, no tiene otra intervención y el ticket corresponde al mismo equipo; registra la intervención, pasa la incidencia a revisión y cambia el equipo a En mantenimiento en la misma transacción.
3. `api.usp_FinalizarMantenimiento`: registra acciones, fecha y resultado, cierra incidencias abiertas y sincroniza el equipo. Si falla una sentencia, se revierte toda la operación, incluida su auditoría.

Todos reciben argumentos; los identificadores nuevos se entregan mediante parámetros OUTPUT. Los SELECT de resultado se emiten después de confirmar. Los procedimientos rechazan transacciones externas para no confirmar o revertir trabajo ajeno accidentalmente. Las dos utilidades internas exigen actor y adquieren el bloqueo; no tienen EXECUTE directo para las cuentas técnicas.

## Disparadores que se deben mostrar

| Trigger                | Evento       | Efecto                                                                                                                                                       |
| ---------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `dbo.tr_Incidencia_AI` | AFTER INSERT | Verifica reportante habilitado y estado inicial; bloquea equipos y agrega auditoría de cada incidencia.                                                      |
| `dbo.tr_Equipo_AU`     | AFTER UPDATE | Rechaza estados incompatibles con incidencias/intervenciones activas y registra los valores antes/después de cada equipo modificado.                         |
| `dbo.tr_Sesion_AD`     | AFTER DELETE | Conserva usuario y fechas de cada sesión eliminada sin guardar tokens ni sus hashes en auditoría. La depuración autorizada solo elimina expiradas/revocadas. |

La prueba de rollback crea temporalmente un trigger adicional en **la base de pruebas**, dirigido a un mantenimiento de su fixture; provoca el error 51998 después de intentar finalizarlo y comprueba la reversión. Lo elimina tanto al terminar como en su bloque CATCH. No se instala ese trigger en la base de la aplicación ni se añade un parámetro de «simular error» a los procedimientos públicos.

## Obtener evidencias

Con Docker Desktop iniciado, desde la raíz:

```powershell
npm run db:setup
npm run db:seed
npm run db:test
npm run db:rubric
```

`seed` es opcional; permite mostrar consultas con registros ficticios. `test` instala `SGLC_ITPN_Pruebas`, crea fixtures con identificadores distintos en cada ejecución y conserva sus resultados para inspección. La base `SGLC_ITPN` no se vacía. Los logins pertenecen al servidor y se comparten entre ambas bases; cada base tiene sus propios usuarios y membresías.

En SSMS, conectado como administrador local, seleccionar `SGLC_ITPN` y ejecutar las consultas de `08_queries.sql` y `tests/04_rubric.sql` con el nombre de base resuelto. Capturar:

1. Modelo de este documento junto con tablas, tipos, nulabilidad y restricciones devueltas por metadatos. Si se requiere el diseñador nativo de SSMS, el DBA puede crear su soporte de diagramas y acomodar las mismas relaciones; el instalador no crea `sysdiagrams` automáticamente.
2. Resultados de las consultas compuestas y definiciones de vistas, incluidas agrupaciones, intervalo BETWEEN y filtro IN/LIKE.
3. Logins, usuarios, membresías y filas GRANT/DENY; resultados de las pruebas de permisos con EXECUTE AS y conexiones técnicas.
4. Definiciones y ejecución de los tres procedimientos del ejemplo, el rollback controlado y el mensaje de la prueba concurrente: una intervención activa y una solicitud rechazada con 51006.
5. Los tres eventos INSERT, UPDATE, DELETE habilitados y sus registros de auditoría tras las operaciones de prueba.

No incluir `database/.env`, contraseñas, hashes de contraseña ni hashes de sesión en capturas. `04_rubric.sql` muestra definiciones y permisos, sin consultar las credenciales de las cuentas.

Referencias: [sp_getapplock](https://learn.microsoft.com/en-us/sql/relational-databases/system-stored-procedures/sp-getapplock-transact-sql?view=sql-server-ver17), [XACT_ABORT](https://learn.microsoft.com/en-us/sql/t-sql/statements/set-xact-abort-transact-sql?view=sql-server-ver17) y [triggers para varias filas](https://learn.microsoft.com/en-us/sql/relational-databases/triggers/create-dml-triggers-to-handle-multiple-rows-of-data?view=sql-server-ver17), Microsoft.
