# Integración SQL con Express

El backend implementado está en `server/`; la [guía de arranque](../../server/README.md) explica la instalación nativa de Windows, autenticación integrada, conexión SQL opcional y endpoints. El [contrato HTTP](../../docs/API_REST.md) mantiene los DTO de React.

```mermaid
flowchart LR
  Navegador[React y TanStack] -->|Cookie y /api/v1| Express[Express y validación Zod]
  Express --> Sesion[Resolver sesión y permisos]
  Sesion --> Repositorio[SQL parametrizado]
  Repositorio --> SP[Procedimientos api.usp_*]
  SP --> SQL[(SQL Server local)]
```

| Operación                                          | Procedimiento                                                                                  |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Credencial privada / resolver sesión               | `usp_ObtenerCredencial` / `usp_ResolverSesion`                                                 |
| Inicio / cierre de sesión                          | `usp_CrearSesion` / `usp_RevocarSesion`                                                        |
| Registro pendiente                                 | `usp_RegistrarCuenta`                                                                          |
| Perfil / contraseña                                | `usp_ActualizarPerfil` / `usp_CambiarHash`                                                     |
| Snapshot de siete colecciones                      | `usp_ObtenerWorkspace`                                                                         |
| Guardar laboratorio / categoría / equipo / usuario | `usp_GuardarLaboratorio` / `usp_GuardarCategoria` / `usp_GuardarEquipo` / `usp_GuardarUsuario` |
| Reportar / revisar incidencia                      | `usp_ReportarIncidencia` / `usp_RevisarIncidencia`                                             |
| Iniciar / actualizar / finalizar mantenimiento     | `usp_IniciarMantenimiento` / `usp_ActualizarMantenimiento` / `usp_FinalizarMantenimiento`      |

La recuperación no envía correo: un Responsable restablece la contraseña mediante GuardarUsuario. DepurarSesiones y las consultas parametrizadas de inventario permanecen disponibles como procedimientos administrativos, sin rutas públicas adicionales.

`server/db.ts` selecciona mssql/msnodesqlv8 para Windows o mssql/Tedious para usuario SQL. Las opciones SET, limpieza del contexto de auditoría, codificación UTC y lista de procedimientos están centralizadas. El pool se descarta tras errores de transporte/timeout. El cliente no recibe hashes, tokens de sesión ni credenciales del motor.

La API mapea errores SQL esperados a 401/403/404/409/422/503 y oculta detalles inesperados. Los parámetros binarios de sesión y rowversion se enlazan como buffers; GUID, Unicode y contraseñas hasheadas se enlazan con tipos explícitos. No se crean transacciones externas a los procedimientos.

Las pruebas reales de SQL y el flujo HTTP/SQL se ejecutaron correctamente contra localhost\MSSQLSERVER01. Las pruebas unitarias HTTP y del adaptador usan repositorios/drivers de prueba; ambos niveles se detallan por separado en [server/VERIFICACION.md](../../server/VERIFICACION.md).
