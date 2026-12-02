# SGLC ITPN

Panel web para el Sistema de Gestión de Laboratorios de Cómputo del Instituto Tecnológico de Piedras Negras. Implementado con React, TypeScript, TanStack Router, TanStack Query, TanStack Table y Vite. Interfaz en español, adaptable a escritorio, tableta y móvil. Branding azul marino y amarillo cálido inspirado en el escudo original del ITPN.

La aplicación incluye frontend React, API REST Express con TypeScript y persistencia SQL Server. Frontend y API arrancan juntos en un único puerto local, con autenticación integrada de Windows disponible. Los préstamos y todos sus procesos se excluyeron por indicación del solicitante. La recuperación de acceso la administra un Responsable; no se envían correos.

La adaptación institucional y sus contrastes se describen en [docs/BRANDING.md](docs/BRANDING.md).

Para instalar todo desde cero en otro equipo, seguir la [guía de instalación en otra PC con Windows](docs/INSTALACION_OTRA_PC.md): requisitos, descarga, instancia SQL, credenciales, datos demo y arranque.

## Ejecutar en Windows con SQL Server

Requiere Node.js 22.19 o posterior, SQL Server 2022 o posterior iniciado y Microsoft ODBC Driver 18. SSMS sirve para administrar el motor; instalar únicamente SSMS no crea una instancia SQL Server. Esta copia está configurada para `localhost\MSSQLSERVER01` con autenticación Windows y base `SGLC_ITPN`.

```powershell
npm ci
# Si server/.env todavía no existe:
Copy-Item server/.env.example server/.env
# Revisar DB_SERVER en server/.env antes de instalar.
npm run db:setup-local
npm run db:seed-local  # Datos ficticios opcionales
npm run db:check-local
npm run dev
```

Abrir **http://localhost:3000**. Express y Vite se ejecutan juntos, con recarga durante desarrollo. La API usa la identidad Windows que arranca Node y llama a los procedimientos SQL; los usuarios web tienen sus propias cuentas y roles.

Para presentar el resultado compilado:

```powershell
npm run build
npm start
```

También se puede usar `iniciar.cmd`: instala dependencias si faltan, compila y arranca el servidor local. `configurar-db.cmd` ejecuta la preparación de base. La [guía del backend](server/README.md) detalla instalación, configuración, contraseñas iniciales, conexión con usuario SQL, errores y pruebas. No abrir `dist/index.html` por doble clic: el servidor proporciona la API, la configuración REST y las rutas de navegación.

La demostración anterior independiente del navegador sigue disponible con `npm run dev:mock` y `VITE_DATA_MODE=mock`; no necesita SQL y usa los datos indicados a continuación.

## Cuentas de demostración del mock

Estas cuentas pertenecen exclusivamente al mock y utilizan la contraseña `Laboratorio2026!`. En Express/SQL, la cuenta Responsable inicial usa `SGLC_ADMIN_EMAIL` y `SGLC_ADMIN_PASSWORD` de `database/.env`. La semilla SQL opcional crea Coordinación, Docente y Alumno con contraseña `PruebaSGLC2026!`. Los dos conjuntos no se sincronizan.

| Rol          | Correo                    |
| ------------ | ------------------------- |
| Responsable  | responsable@sglc.example  |
| Coordinación | coordinacion@sglc.example |
| Docente      | docente@sglc.example      |
| Alumno       | alumno@sglc.example       |

El formulario de acceso incluye un selector que completa las credenciales de cada rol. La ruta `/demo` abre directamente la demostración con el responsable; está deshabilitada en modo REST. Si se modifican las credenciales o se desactiva esa cuenta, inicia sesión manualmente con otra cuenta responsable.

El conjunto inicial contiene 3 laboratorios, 24 equipos, 5 categorías, 4 incidencias y 2 mantenimientos. Todos los nombres de espacios, series, cuentas y registros operativos son ficticios; las fechas se generan al iniciar por primera vez el conjunto. El escudo se extrajo del documento proporcionado.

## Módulos incluidos

| Pantalla        | Funciones                                                                                                                   |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Acceso          | Inicio y cierre de sesión, contraseña visible opcional, validación y bloqueo temporal simulado tras 3 intentos incorrectos. |
| Registro        | Solicitud de cuenta de alumno o docente; requiere activación por el responsable.                                            |
| Recuperación    | Flujo de ayuda y solicitud; en el mock la recuperación la realiza un responsable desde cuentas. No se envían correos.       |
| Vista general   | Indicadores calculados, disponibilidad por laboratorio, reportes prioritarios y actividad reciente.                         |
| Inventario      | Búsqueda, filtros, orden, paginación, alta, edición, categorías y exportación CSV.                                          |
| Ficha de equipo | Datos, ubicación, historial técnico, QR descargable e impresión de etiqueta.                                                |
| Laboratorios    | Alta y edición, capacidad, ubicación y estados Operativo, Mantenimiento y Cerrado.                                          |
| Incidencias     | Reporte con prioridad, consulta de detalle y revisión. Bloqueo del equipo con una falla abierta.                            |
| Mantenimiento   | Inicio preventivo o correctivo, diagnóstico, seguimiento de acciones, cierre y resultado del equipo.                        |
| Cuentas y roles | Alta, edición, activación, desactivación, permisos y restablecimiento de contraseña por el responsable.                     |
| Reportes        | Disponibilidad, incidencias, fallas recurrentes y mantenimiento; filtros por laboratorio y fecha, CSV e impresión.          |
| Auditoría       | Registro acumulativo de operaciones, búsqueda, filtro por usuario y exportación.                                            |
| Configuración   | Actualización del perfil, cambio de contraseña y restauración de la demo.                                                   |
| Ayuda           | Guía breve integrada de las operaciones y permisos.                                                                         |

## Permisos

| Operación                                      | Responsable | Coordinación  | Docente      | Alumno       |
| ---------------------------------------------- | ----------- | ------------- | ------------ | ------------ |
| Consultar inventario y laboratorios            | Sí          | Sí            | Sí           | Sí           |
| Administrar equipos, categorías y laboratorios | Sí          | No            | No           | No           |
| Registrar incidencias                          | Sí          | No            | Sí           | Sí           |
| Consultar todas las incidencias                | Sí          | Sí            | Solo propias | Solo propias |
| Revisar incidencias y mantener equipos         | Sí          | Solo consulta | No           | No           |
| Consultar historial técnico completo           | Sí          | Sí            | No           | No           |
| Administrar cuentas                            | Sí          | Solo consulta | No           | No           |
| Consultar reportes y auditoría                 | Sí          | Sí            | No           | No           |
| Cambiar perfil y contraseña propios            | Sí          | Sí            | Sí           | Sí           |

Las restricciones se aplican tanto en el mock como en las rutas Express y los procedimientos SQL. La API obtiene el actor de la sesión, verifica permisos y filtra las colecciones mediante el workspace SQL. Los controles del navegador no sustituyen estos permisos del servidor.

## Reglas operativas

- Código de inventario, serie, nombre de laboratorio, matrícula y correo únicos.
- La capacidad de un laboratorio no puede ser menor que los equipos existentes. No recibe más equipos que su capacidad ni nuevas incorporaciones si está cerrado o en mantenimiento.
- Reportar una falla coloca el equipo fuera de servicio, salvo que ya esté en mantenimiento. No se duplica una incidencia abierta sobre el mismo equipo.
- Un equipo solo tiene una intervención activa. Una incidencia vinculada debe pertenecer al mismo recurso.
- Un mantenimiento activo conserva el estado En mantenimiento. Su cierre confirma Disponible o Fuera de servicio y resuelve o da de baja las incidencias abiertas correspondientes.
- Los mantenimientos cerrados y los eventos de auditoría permanecen consultables. No se ofrecen borrados de historial.
- El responsable conserva su propia cuenta activa y su rol; las cuentas nuevas del registro público nunca reciben privilegios administrativos.

## Datos de prueba

Se almacenan en `localStorage` bajo `sglc:workspace:v1`; la sesión usa `sessionStorage` bajo `sglc:session:v1`. Los cambios sobreviven a una recarga y los registros son propios de cada navegador. Al cerrar la pestaña termina su sesión. Configuración permite restaurar la demostración, con confirmación escrita y cierre de sesión.

El mock utiliza SHA-256 con un prefijo fijo para evitar contraseñas nuevas en texto claro. **Ese mecanismo y la sesión local son únicamente de demostración**. No uses información personal ni contraseñas reales. El mock no es un servicio multiusuario, no sincroniza otras pestañas y no implementa transacciones ni respaldos de base de datos. Los errores de almacenamiento se muestran sin confirmar una escritura fallida.

## API REST incluida

El [contrato HTTP](docs/API_REST.md) está implementado en `server/app.ts`. Login, sesiones, registro pendiente, perfil, contraseña, cuentas, laboratorios, categorías, equipos, incidencias y mantenimiento usan SQL Server. `GET /api/v1/workspace` obtiene las siete colecciones de una sola instantánea SQL, con filtros por rol.

Express sirve `/runtime-config.js` para seleccionar REST al abrir la aplicación, sin recompilar variables privadas. Nunca poner claves SQL en variables `VITE_`: son públicas. `server/.env` y `database/.env` están excluidos de Git y de los paquetes de entrega. Las cookies locales son HttpOnly y SameSite=Strict; los tokens se guardan como SHA-256 y las contraseñas como scrypt.

El adaptador `Gateway` conserva la separación entre vistas y transporte. La edición con `If-Match` está soportada en la API; el frontend actual todavía no envía rowversion. No hay correo automático ni almacenamiento de claves de idempotencia.

## SQL Server local

`database/` incluye diez tablas, diez vistas, veintidós procedimientos, tres triggers de eventos distintos y tres logins SQL con roles, GRANT y DENY. La [guía SQL](database/README.md), el [modelo relacional](database/docs/MODELO.md), la [rúbrica](database/docs/RUBRICA.md) y el [mapa Express/SQL](database/docs/INTEGRACION_EXPRESS.md) documentan su uso. Docker se conserva como alternativa de desarrollo; el flujo habitual en Windows es `db:setup-local`.

## Demostración compilada

`npm run build` compila React y TypeScript del servidor. `npm start` entrega el panel y `/api/v1` en el puerto definido en `server/.env` (3000 por defecto), con escucha local. No se necesita alojamiento externo para presentar esta versión.

La configuración `vercel.json` de la entrega anterior se conserva para el frontend estático/mock; no publica este servidor local ni su base de datos.

## Comprobaciones

```bash
npm test
npm run test:server
npm run db:check
npm run db:test-local
npm run test:sql
npm run build
npm audit
```

Las pruebas incluyen reglas de permisos, activación de cuentas, unicidad, capacidad, recuperación del almacenamiento, estados enlazados de incidencias/mantenimiento y conservación del historial; también formularios, búsqueda, orden y paginación. Ver [server/VERIFICACION.md](server/VERIFICACION.md) para las comprobaciones del backend y SQL real; [docs/VERIFICACION.md](docs/VERIFICACION.md) conserva la validación visual del frontend.

## Estructura

```text
src/
  domain/       Tipos, permisos y datos iniciales
  data/         Contrato de acceso, adaptadores y motor mock
  pages/        Vistas cargadas por ruta
  ui/           Componentes compartidos, formularios y tablas
  main.tsx      Proveedores, caché y árbol TanStack Router
  styles.css    Sistema visual y adaptación responsive
docs/           Guías de integración, uso y trazabilidad
database/       SQL Server, instalación Windows/Docker y pruebas
server/         Express, sesiones, validación, adaptador SQL y arranque conjunto
public/         Escudo, icono y capa de interacción
vercel.json     Configuración del despliegue estático
```

Las vistas se cargan de forma diferida. La generación QR solo se descarga al abrir una etiqueta. La tipografía está alojada en el propio build, sin peticiones a Google Fonts. Las animaciones son discretas y respetan la preferencia de movimiento reducido.

Fuentes técnicas: [TanStack Router](https://tanstack.com/router/latest/docs/installation/manual), [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/guides/queries), [Vite](https://vite.dev/guide/build) y [Vite en Vercel](https://vercel.com/docs/frameworks/frontend/vite).
