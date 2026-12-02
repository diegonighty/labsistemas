# Alcance y trazabilidad del frontend

Fuente: documento «Lab computo SGLC_ITPN_Formato_Oficial (1).docx» proporcionado por el solicitante. Se revisaron el texto, los casos de uso y los diagramas incrustados. Las notas académicas que piden autorización a la docente se tratan como contenido del documento, no como instrucciones para el desarrollo de esta aplicación.

El solicitante retiró expresamente los préstamos de equipos durante el trabajo. Por ello se excluyen solicitudes, entregas, devoluciones, comprobantes, estados de asignación y tablas de préstamos, incluso donde aparecen en los diagramas originales.

## Correspondencia

| Área del documento                           | Implementación                                                                                                                                                                     |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RF01-RF02 · Acceso y roles                   | Login, logout, registro, recuperación y permisos en interfaz/adaptador mock.                                                                                                       |
| RF03/RF09 · Laboratorios e inventario        | Laboratorios con capacidad y estados; recursos con código, serie, marca, modelo, categoría, ubicación y alta.                                                                      |
| RF04-RF06/RD01-RD03 en contexto de préstamos | Excluidos por la modificación de alcance del solicitante. Las reglas de integridad aplicables a inventario y mantenimiento se conservan.                                           |
| RF07 · Incidencias                           | Alta de ticket, prioridad, revisión, relación con equipo y bloqueo.                                                                                                                |
| RF08/RF10/RF12/RF14 · Consultas e historial  | Inventario filtrable, ficha, eventos técnicos, disponibilidad y fallas recurrentes.                                                                                                |
| RF11 · Mantenimiento                         | Registro preventivo/correctivo, diagnóstico, acciones, fecha de inicio/fin y resultado.                                                                                            |
| RF13 · Usuarios                              | Alta, rol, activación y desactivación; acceso de consulta para Coordinación.                                                                                                       |
| Bitácora de auditoría                        | Nuevos eventos por mutación sin edición ni borrado desde la UI.                                                                                                                    |
| Diagrama de componentes y despliegue         | Separación de vistas, Gateway y adaptador REST/mock; esquema SQL Server y API Express integrados, con un único arranque local en Windows y autenticación de Windows para el motor. |
| Diagrama de estados de laboratorio           | Operativo, Mantenimiento y Cerrado; edición controlada por responsable.                                                                                                            |
| Diagrama de estados de equipo                | Disponible, En mantenimiento y Fuera de servicio. Asignado se elimina al retirar préstamos.                                                                                        |
| Diagrama de incidencia                       | Abierta → En revisión → Resuelta o Baja definitiva, con cierre mediante intervención.                                                                                              |
| Diagrama de mantenimiento                    | Inicio y seguimiento con fecha de fin; finalizado al registrar resultado.                                                                                                          |

Los textos RF01-RF08 no están todos desarrollados de forma individual en el archivo. La correspondencia toma las referencias cruzadas y casos de uso que sí contiene; no atribuye al documento detalles ausentes.

## Decisiones de implementación que necesitan validación institucional

El frontend propone cuentas públicas de Alumno/Docente pendientes de activación; unicidad de correo; prioridad Baja/Media/Alta; una sola incidencia abierta por equipo; capacidad contabilizada sobre todos los recursos registrados; cierre de incidencias abiertas al finalizar la intervención. Son decisiones para que la demostración sea operable, no requisitos confirmados por la institución.

El bloqueo de tres intentos durante 30 segundos es una simulación de interfaz basada en el diagrama de acceso. El límite real, su duración y su almacenamiento deberán establecerse del lado servidor. No se ofrece disponibilidad 24/7, respaldo ni seguridad institucional desde un frontend estático.

El modelo del documento señala que Usuario no tiene una columna activo/inactivo, pero los casos de uso y RF13 requieren desactivar cuentas. Se añadió `active` al DTO para cubrir ese flujo. También se añadieron correo, matrícula/clave y departamento para registro y acceso; la primera fase SQL consolida Usuario y Solicitante en `UsuarioSistema` tras eliminar préstamos.

El apartado SQL se identifica como PostgreSQL 16, pero contiene sintaxis de MySQL/InnoDB y una coma final inválida en solicitante. Ese SQL no se ejecutó. Posteriormente el solicitante eligió Microsoft SQL Server y Docker para desarrollo: `database/` contiene un esquema T-SQL nuevo, adaptado al alcance actual, y sus herramientas de instalación. No se realiza migración automática del script original; las verificaciones ejecutadas y pendientes se detallan en [database/docs/VERIFICACION.md](../database/docs/VERIFICACION.md).

## Diseño y adaptación de las skills

Tipo software. Paleta adaptada al escudo del ITPN por solicitud del usuario: azul marino de fondo (`#0a1020`), superficies azules discretas (`#121c30`) y amarillo cálido (`#e6c84f`) en acciones principales, foco y selección de navegación. El escudo original aparece en la marca del panel, el acceso y el favicon. Los colores de estado conservan su significado operativo. Tipografía sorteada Mona Sans, empaquetada localmente. Voz técnica y directa en español; nombres de módulos y verbos operativos, sin afirmaciones comerciales.

Se priorizó la petición de dashboard simple/minimalista sobre las recetas de landing de design-taste-frontend: no se agregaron héroes comerciales de una pantalla, secciones a altura fija, momentos de scroll, shaders, escenas, fotografías ni pie promocional. Las vistas muestran el producto real con datos simulados. Se conserva la capa original de microinteracciones de la skill sin editar sus archivos; se respeta movimiento reducido y navegación por teclado.

No se acuñó una marca nueva: se utiliza SGLC-ITPN, del documento. No se inventaron testimonios, contactos, cifras institucionales ni fotografías. Los conteos de la demostración se calculan desde los registros ficticios. No se necesita dominio canónico para ejecutar en local; deberá configurarse cuando se conozca el dominio de despliegue definitivo.
