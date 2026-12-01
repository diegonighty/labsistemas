# Contrato propuesto para la API REST

El adaptador está implementado en `src/data/gateway.ts`; el servidor aún no existe. Este contrato es una propuesta de integración del frontend, no una API implementada ni una especificación aprobada del backend. Las estructuras TypeScript de `src/domain/types.ts` son la referencia ejecutable para los DTO.

```mermaid
flowchart LR
  V[Vistas React] --> Q[TanStack Query]
  Q --> G[Contrato Gateway]
  G --> M[Adaptador mock]
  M --> L[Almacenamiento local de prueba]
  G --> R[Adaptador REST]
  R -. integración futura .-> A[API institucional]
```

## Configuración de transporte

- Base configurable, por ejemplo `https://api.institucion/api/v1`.
- JSON UTF-8. Los identificadores son strings y las fechas instantes ISO 8601. `createdAt`, `startedAt` y `finishedAt` deben contener zona u offset.
- `credentials: include` en todas las solicitudes. Utilizar una cookie de sesión HttpOnly, Secure y una política SameSite apropiada. No devolver tokens para almacenarlos en localStorage.
- Las solicitudes se cancelan tras 15 segundos; una cancelación de red no garantiza que el servidor haya cancelado una escritura. La API debe definir claves de idempotencia antes de soportar reintentos automáticos de comandos. El cliente actual no reintenta mutaciones automáticamente.
- Validar Origin/CSRF y CORS del lado servidor; para orígenes distintos, permitir exclusivamente el dominio del frontend y las credenciales.

## Endpoints utilizados

| Método | Ruta | Solicitud | Respuesta |
| --- | --- | --- | --- |
| GET | `/auth/me` | Cookie de sesión | `User`; 401 si no hay sesión |
| POST | `/auth/login` | `{email,password}`; email puede ser matrícula/clave | `User` y cookie de sesión |
| POST | `/auth/logout` | Sin cuerpo | 204; invalida la sesión |
| POST | `/auth/register` | `Registration` | 204; cuenta pendiente de revisión |
| POST | `/auth/recovery` | `{email}` | 204; respuesta neutra ante cuentas existentes o inexistentes |
| GET | `/users` | Cookie de sesión | `User[]`, limitado por permisos |
| GET | `/labs` | Cookie de sesión | `Lab[]` |
| GET | `/categories` | Cookie de sesión | `Category[]` |
| GET | `/equipment` | Cookie de sesión | `Equipment[]` |
| GET | `/incidents` | Cookie de sesión | `Incident[]`, filtrado por actor |
| GET | `/maintenance` | Cookie de sesión | `Maintenance[]`, limitado por permisos |
| GET | `/audit` | Cookie de sesión | `Audit[]`, limitado por permisos |
| POST / PATCH | `/labs`, `/categories`, `/equipment`, `/users` | DTO de alta o edición; PATCH incluye `/:id` en la ruta | 204 |
| POST | `/incidents` | Datos de reporte | 204 |
| PATCH | `/incidents/:id` | `{state: "En revisión"}` | 204 |
| POST | `/maintenance` | Datos de inicio | 204 |
| PATCH | `/maintenance/:id` | `{actions}` | 204 |
| POST | `/maintenance/:id/finish` | `{actions,result}` | 204 |
| PATCH | `/auth/me` | `{name,department}` | 204 |
| PUT | `/auth/password` | `{current,next}` | 204 |

Las siete colecciones se consultan en paralelo. Para Docente/Alumno, `/users` devuelve solo la cuenta propia, `/incidents` solo sus reportes y `/maintenance` y `/audit` devuelven `[]`. Las otras colecciones permiten consultar disponibilidad. Responsable y Coordinación reciben las vistas generales, pero solo Responsable puede ejecutar comandos de administración. El servidor deberá filtrar las respuestas antes de enviarlas.

No existe paginación de red en este contrato inicial: las tablas filtran, ordenan y paginan en cliente. Para volúmenes grandes será necesario extender Gateway con filtros y paginación del lado servidor. Tampoco se garantiza una fotografía transaccional entre las siete consultas; si es necesaria, reemplazar `workspace()` con un endpoint de snapshot versionado.

## Comandos

La UI utiliza la unión discriminada `Command`. El adaptador traduce cada comando a los recursos REST anteriores: envía los datos sin el discriminador `type`, usa POST para altas y PATCH para editar por identificador. Los identificadores se codifican en la ruta. La siguiente tabla describe la interfaz interna del frontend.

| `type` | Datos | Permiso |
| --- | --- | --- |
| `saveLab` | `data: {id?,name,building,capacity,state}` | Responsable |
| `saveCategory` | `data: {id?,name,description}` | Responsable |
| `saveEquipment` | `data: {id?,code,serial,brand,model,labId,categoryId,state}` | Responsable |
| `saveUser` | `data: {id?,name,email,identifier,department,role,active,password?}` | Responsable |
| `reportIncident` | `data: {equipmentId,description,priority}` | Responsable, Docente o Alumno |
| `reviewIncident` | `id` | Responsable |
| `startMaintenance` | `data: {equipmentId,incidentId,type,diagnosis,actions}` | Responsable |
| `updateMaintenance` | `id,actions` | Responsable |
| `finishMaintenance` | `id,actions,result` | Responsable |
| `updateProfile` | `name,department` | Cuenta propia |
| `changePassword` | `current,next` | Cuenta propia |

Con `saveEquipment`, la API conserva la fecha de alta al editar. En creación, el servidor asigna identificador y fecha. El servidor deriva también actor, folios, fechas de reporte, inicio, cierre y eventos de auditoría; no debe confiar en valores de identidad enviados por el navegador.

Ejemplo de cuerpo para `POST /incidents`:

```json
{"equipmentId":"e1","description":"El equipo no enciende.","priority":"Alta"}
```

Ejemplo de cuerpo para `POST /maintenance/m1/finish`:

```json
{"actions":"Se sustituyó el cable y se verificó el funcionamiento.","result":"Disponible"}
```

La capa de componentes no conoce estas rutas HTTP. Si la API definitiva utiliza otros nombres, basta con ajustar el mapeo de `RestGateway.execute()`.

## Valores admitidos

| Campo | Valores |
| --- | --- |
| `User.role` | Responsable, Coordinación, Docente, Alumno |
| `Lab.state` | Operativo, Mantenimiento, Cerrado |
| `Equipment.state` | Disponible, En mantenimiento, Fuera de servicio |
| `Incident.state` | Abierta, En revisión, Resuelta, Baja definitiva |
| `Incident.priority` | Baja, Media, Alta |
| `Maintenance.type` | Preventivo, Correctivo |
| `Maintenance.result` | Disponible, Fuera de servicio, null |

El proceso de mantenimiento está en curso si `finishedAt` es null. `result` no es su estado de proceso. No existe el estado Asignado ni un módulo de préstamos en esta entrega.

## Errores

```json
{"message":"El código de inventario ya existe.","field":"code"}
```

`field` es opcional y debe coincidir con el nombre del campo del formulario. El cliente muestra el mensaje bajo ese campo, conserva lo capturado y mueve el foco al error. Errores sin campo se muestran en el estado del formulario.

| Código | Uso |
| --- | --- |
| 400 / 422 | Entrada inválida o transición no permitida |
| 401 | Sin sesión o credenciales inválidas |
| 403 | Rol insuficiente o cuenta inactiva |
| 404 | Registro no encontrado |
| 409 | Código/serie duplicados o conflicto de estado concurrente |
| 429 | Límite de intentos o solicitudes |
| 500 / 503 | Error interno o servicio no disponible |

Una respuesta correcta sin cuerpo utiliza 204. Los GET y el login deben devolver JSON con el DTO directamente, sin envoltura `{data:...}`. Nunca incluir hashes ni contraseñas en `User`.

## Consistencia que deberá garantizar el backend

La incidencia y el bloqueo del equipo deben confirmarse juntos. El inicio de mantenimiento debe impedir intervenciones simultáneas. El cierre debe actualizar intervención, equipo, incidencias relacionadas y auditoría dentro de una transacción con control de concurrencia. Los índices únicos, relaciones y validaciones del mock deben convertirse en restricciones y controles reales.

La auditoría será de solo lectura para el cliente, con actor y fecha generados por el servidor. El cambio de contraseña requiere comprobar la actual; la recuperación real necesita un token de un solo uso y caducidad o un procedimiento administrativo auditado. Usar un hash de contraseñas apropiado para servidor, no el SHA-256 demostrativo del mock.
