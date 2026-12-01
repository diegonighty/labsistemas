# SGLC ITPN

Panel web para el Sistema de Gestión de Laboratorios de Cómputo del Instituto Tecnológico de Piedras Negras. Implementado con React, TypeScript, TanStack Router, TanStack Query, TanStack Table y Vite. Interfaz en español, adaptable a escritorio, tableta y móvil. Branding azul marino y amarillo cálido inspirado en el escudo original del ITPN.

Esta entrega es un frontend funcional con un simulador de datos en el navegador. No incluye servidor, base de datos, correo saliente ni autenticación real. Los préstamos y todos sus procesos se excluyeron por indicación del solicitante.

La adaptación institucional y sus contrastes se describen en [docs/BRANDING.md](docs/BRANDING.md).

## Ejecutar en local

Requiere Node.js 22.19 o posterior y npm 11 o posterior. La primera instalación necesita internet.

```bash
npm ci
npm run dev
```

Abre la dirección que indique Vite, normalmente http://127.0.0.1:5173. También puedes ejecutar `iniciar.cmd` en Windows. La aplicación utiliza el mock por defecto; no necesitas configurar un backend.

Para revisar el resultado compilado:

```bash
npm run build
npm run preview
```

No abras `dist/index.html` con doble clic: la navegación y los módulos JavaScript requieren un servidor HTTP.

## Cuentas de demostración

Todas utilizan la contraseña `Laboratorio2026!`.

| Rol | Correo |
| --- | --- |
| Responsable | responsable@sglc.example |
| Coordinación | coordinacion@sglc.example |
| Docente | docente@sglc.example |
| Alumno | alumno@sglc.example |

El formulario de acceso incluye un selector que completa las credenciales de cada rol. La ruta `/demo` abre directamente la demostración con el responsable; está deshabilitada en modo REST. Si se modifican las credenciales o se desactiva esa cuenta, inicia sesión manualmente con otra cuenta responsable.

El conjunto inicial contiene 3 laboratorios, 24 equipos, 5 categorías, 4 incidencias y 2 mantenimientos. Todos los nombres de espacios, series, cuentas y registros operativos son ficticios; las fechas se generan al iniciar por primera vez el conjunto. El escudo se extrajo del documento proporcionado.

## Módulos incluidos

| Pantalla | Funciones |
| --- | --- |
| Acceso | Inicio y cierre de sesión, contraseña visible opcional, validación y bloqueo temporal simulado tras 3 intentos incorrectos. |
| Registro | Solicitud de cuenta de alumno o docente; requiere activación por el responsable. |
| Recuperación | Flujo de ayuda y solicitud; en el mock la recuperación la realiza un responsable desde cuentas. No se envían correos. |
| Vista general | Indicadores calculados, disponibilidad por laboratorio, reportes prioritarios y actividad reciente. |
| Inventario | Búsqueda, filtros, orden, paginación, alta, edición, categorías y exportación CSV. |
| Ficha de equipo | Datos, ubicación, historial técnico, QR descargable e impresión de etiqueta. |
| Laboratorios | Alta y edición, capacidad, ubicación y estados Operativo, Mantenimiento y Cerrado. |
| Incidencias | Reporte con prioridad, consulta de detalle y revisión. Bloqueo del equipo con una falla abierta. |
| Mantenimiento | Inicio preventivo o correctivo, diagnóstico, seguimiento de acciones, cierre y resultado del equipo. |
| Cuentas y roles | Alta, edición, activación, desactivación, permisos y restablecimiento de contraseña por el responsable. |
| Reportes | Disponibilidad, incidencias, fallas recurrentes y mantenimiento; filtros por laboratorio y fecha, CSV e impresión. |
| Auditoría | Registro acumulativo de operaciones, búsqueda, filtro por usuario y exportación. |
| Configuración | Actualización del perfil, cambio de contraseña y restauración de la demo. |
| Ayuda | Guía breve integrada de las operaciones y permisos. |

## Permisos

| Operación | Responsable | Coordinación | Docente | Alumno |
| --- | --- | --- | --- | --- |
| Consultar inventario y laboratorios | Sí | Sí | Sí | Sí |
| Administrar equipos, categorías y laboratorios | Sí | No | No | No |
| Registrar incidencias | Sí | No | Sí | Sí |
| Consultar todas las incidencias | Sí | Sí | Solo propias | Solo propias |
| Revisar incidencias y mantener equipos | Sí | Solo consulta | No | No |
| Consultar historial técnico completo | Sí | Sí | No | No |
| Administrar cuentas | Sí | Solo consulta | No | No |
| Consultar reportes y auditoría | Sí | Sí | No | No |
| Cambiar perfil y contraseña propios | Sí | Sí | Sí | Sí |

Las restricciones se aplican en las vistas y en el motor de simulación. En modo REST, la API deberá aplicar de forma independiente todos los permisos y filtros; los controles de un frontend no ofrecen seguridad del lado servidor.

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

## Integrar una API REST

1. Implementar el contrato descrito en [docs/API_REST.md](docs/API_REST.md).
2. Crear `.env.local` a partir de `.env.example`.
3. Configurar `VITE_DATA_MODE=rest` y `VITE_API_BASE_URL=https://tu-api/api/v1`.
4. Reiniciar Vite o volver a compilar en Vercel.

Los componentes llaman a `Gateway`; no acceden directamente al almacenamiento. El adaptador REST usa `fetch`, sesión por cookie, tiempo límite de 15 segundos y consultas paralelas deduplicadas mediante TanStack Query. Los archivos clave son `src/domain/types.ts`, `src/data/gateway.ts` y `src/data/engine.ts`.

Nunca pongas secretos en variables `VITE_`: se incluyen en el código público del navegador. La API deberá validar sesión, permisos, entradas, consistencia, aislamiento, límites de solicitudes y protección CSRF. Deberá definir las migraciones y resolver las inconsistencias del SQL del documento antes de implementar persistencia.

## Publicación en Vercel

1. Sube esta carpeta como raíz de un repositorio Git.
2. Importa el repositorio en Vercel con el preset **Vite**.
3. Usa `npm run build` y el directorio de salida `dist`. Selecciona Node.js 22 o 24 y npm 11.
4. Configura `VITE_DATA_MODE=mock` para publicar la demostración o `rest` cuando exista la API.
5. Añade `VITE_API_BASE_URL` si usas REST y despliega.

`vercel.json` configura el build, cabeceras y el fallback SPA para que las rutas directas funcionen al recargar. Las variables se aplican al compilar: un cambio exige un nuevo despliegue. No se ha publicado en una cuenta Vercel ni creado infraestructura externa en esta entrega. Un deploy en modo mock es una demostración pública con datos locales, no un sistema institucional listo para datos reales.

Si frontend y API tienen dominios distintos, configura CORS con el origen exacto del frontend y credenciales permitidas. El despliegue frontend no aloja la API ni sustituye sus controles de seguridad.

## Comprobaciones

```bash
npm test
npm run build
npm audit
```

Las pruebas incluyen reglas de permisos, activación de cuentas, unicidad, capacidad, recuperación del almacenamiento, estados enlazados de incidencias/mantenimiento y conservación del historial; también formularios, búsqueda, orden y paginación. Ver [docs/VERIFICACION.md](docs/VERIFICACION.md) para los resultados de esta entrega y sus límites.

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
public/         Escudo, icono y capa de interacción
vercel.json     Configuración del despliegue estático
```

Las vistas se cargan de forma diferida. La generación QR solo se descarga al abrir una etiqueta. La tipografía está alojada en el propio build, sin peticiones a Google Fonts. Las animaciones son discretas y respetan la preferencia de movimiento reducido.

Fuentes técnicas: [TanStack Router](https://tanstack.com/router/latest/docs/installation/manual), [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/guides/queries), [Vite](https://vite.dev/guide/build) y [Vite en Vercel](https://vercel.com/docs/frameworks/frontend/vite).
