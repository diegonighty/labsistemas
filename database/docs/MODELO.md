# Modelo relacional y diccionario

SQL Server 2022, compatibilidad 160, intercalación `Latin1_General_100_CI_AI_SC`. El esquema usa nombres SQL en español y vistas con alias compatibles con los DTO actuales. La intercalación compara texto sin distinguir mayúsculas ni acentos; las restricciones UNIQUE siguen esa misma regla. Las comparaciones de hashes de contraseña usan explícitamente BIN2.

## Diagrama entidad-relación

```mermaid
erDiagram
    Rol ||--o{ UsuarioSistema : clasifica
    UsuarioSistema ||--o{ Sesion : inicia
    UsuarioSistema ||--o{ Incidencia : reporta
    UsuarioSistema ||--o{ Mantenimiento : atiende
    UsuarioSistema o|--o{ BitacoraAuditoria : actua
    Laboratorio ||--o{ Equipo : contiene
    CategoriaEquipo ||--o{ Equipo : clasifica
    Equipo ||--o{ Incidencia : presenta
    Equipo ||--o{ Mantenimiento : recibe
    Incidencia o|--o| Mantenimiento : vincula
    Rol {
        tinyint id_rol PK
        nvarchar_40 nombre UK
        nvarchar_150 descripcion
    }
    UsuarioSistema {
        uniqueidentifier id_usuario PK
        tinyint id_rol FK
        nvarchar_120 nombre_completo
        nvarchar_100 correo UK
        nvarchar_20 matricula_clave UK
        nvarchar_80 departamento
        varchar_512 password_hash
        bit activo
        datetime2_3 creado_en
        rowversion version
    }
    Sesion {
        uniqueidentifier id_sesion PK
        uniqueidentifier id_usuario FK
        binary_32 token_hash UK
        datetime2_3 creada_en
        datetime2_3 expira_en
        datetime2_3 revocada_en
    }
    Laboratorio {
        uniqueidentifier id_laboratorio PK
        nvarchar_60 nombre UK
        nvarchar_50 edificio
        int capacidad
        nvarchar_20 estado
        rowversion version
    }
    CategoriaEquipo {
        uniqueidentifier id_categoria PK
        nvarchar_50 nombre UK
        nvarchar_150 descripcion
        rowversion version
    }
    Equipo {
        uniqueidentifier id_equipo PK
        uniqueidentifier id_laboratorio FK
        uniqueidentifier id_categoria FK
        nvarchar_30 codigo_inventario UK
        nvarchar_50 numero_serie UK
        nvarchar_50 marca
        nvarchar_50 modelo
        nvarchar_24 estado
        datetime2_3 fecha_alta
        rowversion version
    }
    Incidencia {
        uniqueidentifier id_incidencia PK
        bigint numero UK
        nvarchar_25 folio
        uniqueidentifier id_equipo FK
        uniqueidentifier id_reporta FK
        nvarchar_2000 descripcion
        nvarchar_8 prioridad
        nvarchar_20 estado
        datetime2_3 fecha_reporte
        datetime2_3 fecha_cierre
        rowversion version
    }
    Mantenimiento {
        uniqueidentifier id_mantenimiento PK
        uniqueidentifier id_equipo FK
        uniqueidentifier id_incidencia FK
        uniqueidentifier id_encargado FK
        nvarchar_12 tipo
        nvarchar_2000 diagnostico
        nvarchar_4000 acciones
        datetime2_3 fecha_inicio
        datetime2_3 fecha_fin
        nvarchar_24 estado_final
        rowversion version
    }
    BitacoraAuditoria {
        bigint id_bitacora PK
        uniqueidentifier id_actor FK
        nvarchar_128 login_sql
        varchar_6 operacion
        nvarchar_80 accion
        nvarchar_32 entidad
        uniqueidentifier id_registro
        nvarchar_4000 detalle
        nvarchar_max anterior
        nvarchar_max nuevo
        datetime2_3 fecha_hora
    }
    SchemaVersion {
        int version PK
        nvarchar_40 producto
        datetime2_3 instalado_en
    }
```

Los sufijos `_40`, `_3`, etc. representan longitud o precisión: por ejemplo, `nvarchar_40` equivale a `nvarchar(40)` y `datetime2_3` a `datetime2(3)`. El SQL de `01_schema.sql` es la definición ejecutable. `SchemaVersion` es una tabla técnica sin FK. `BitacoraAuditoria.id_registro` es una referencia polimórfica al recurso indicado por `entidad`, por lo que no tiene una FK única a una tabla.

La FK compuesta de mantenimiento `(id_incidencia,id_equipo)` exige que la incidencia vinculada corresponda al mismo equipo. Su índice único filtrado limita cada incidencia a una intervención vinculada. Un mantenimiento preventivo puede carecer de incidencia.

## Diccionario: claves y propósito

| Tabla               | Clave y finalidad                                                                                                                                   |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Rol`               | PK `id_rol`; catálogo fijo de cuatro perfiles, nombre único y pareja ID/nombre comprobada.                                                          |
| `UsuarioSistema`    | PK UUID; consolida usuario y solicitante tras retirar préstamos. Correo y matrícula/clave únicos; password_hash nunca se expone en vistas públicas. |
| `Sesion`            | PK UUID; FK a usuario; token_hash binario SHA-256 único de un token aleatorio. No almacena el token original.                                       |
| `Laboratorio`       | PK UUID; nombre único; edificio, capacidad total de recursos y estado operativo.                                                                    |
| `CategoriaEquipo`   | PK UUID; nombre único y descripción de hasta 150 unidades UTF-16.                                                                                   |
| `Equipo`            | PK UUID; FK a laboratorio y categoría; código y serie únicos; marca/modelo, estado y fecha de alta.                                                 |
| `Incidencia`        | PK UUID; número bigint IDENTITY único; folio calculado persistido `INC-` + número; FK al equipo y al reportante.                                    |
| `Mantenimiento`     | PK UUID; FK al equipo, encargado y, opcionalmente, incidencia del mismo equipo. Conserva diagnóstico, acciones y resultado.                         |
| `BitacoraAuditoria` | PK bigint IDENTITY; actor de aplicación opcional y login SQL; evento, recurso, detalle y JSON antes/después.                                        |
| `SchemaVersion`     | PK int; versión instalada, producto comprobado `SGLC_ITPN` y fecha de instalación. La entrega instala versión 1.                                    |

Las columnas almacenadas del diagrama se declaran NOT NULL salvo estas excepciones (el folio es una expresión calculada):

| Tabla               | Columnas que admiten NULL                    | Significado                                                    |
| ------------------- | -------------------------------------------- | -------------------------------------------------------------- |
| `Sesion`            | `revocada_en`                                | Sesión no revocada.                                            |
| `Incidencia`        | `fecha_cierre`                               | Reporte todavía abierto o en revisión.                         |
| `Mantenimiento`     | `id_incidencia`, `fecha_fin`, `estado_final` | Vínculo opcional; intervención sin finalizar.                  |
| `BitacoraAuditoria` | `id_actor`, `anterior`, `nuevo`              | Acción SQL sin actor de aplicación o instantánea no aplicable. |

`folio` se calcula, no se captura. No se debe depender de continuidad numérica de IDENTITY: un rollback puede dejar huecos. Los UUID se generan con DEFAULT `NEWSEQUENTIALID()`; el navegador recibe su representación string. Las PK bigint de auditoría también se representan como strings en JSON para evitar pérdida de precisión.

## DEFAULT y restricciones de dominio

| Objeto                                           | Restricción / valor inicial                                                                                                                                                            |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fechas de creación/alta/reporte/inicio/auditoría | `SYSUTCDATETIME()`, almacenadas como `datetime2(3)` UTC.                                                                                                                               |
| Cuenta                                           | `activo=0`; textos obligatorios no vacíos; correo con LIKE mínimo y sin espacios/CR/LF; hash con formato scrypt esperado.                                                              |
| Sesión                                           | Expiración posterior a creación; revocación NULL o posterior/igual a creación.                                                                                                         |
| Laboratorio                                      | Capacidad entre 1 y 1000; estado inicial Operativo; dominio Operativo/Mantenimiento/Cerrado.                                                                                           |
| Categoría                                        | Descripción inicial vacía; nombre no vacío.                                                                                                                                            |
| Equipo                                           | Estado inicial Disponible; dominio Disponible/En mantenimiento/Fuera de servicio.                                                                                                      |
| Incidencia                                       | Prioridad inicial Media, dominio Baja/Media/Alta; estado inicial Abierta. Abierta/En revisión requieren cierre NULL; Resuelta/Baja definitiva requieren cierre no anterior al reporte. |
| Mantenimiento                                    | Tipo Preventivo/Correctivo. Fecha fin y resultado deben estar ambos ausentes o ambos presentes; fecha fin no anterior al inicio; resultado Disponible/Fuera de servicio.               |
| Auditoría                                        | Operación INSERT/UPDATE/DELETE; JSON anterior/nuevo válido si está presente; login SQL inicial `ORIGINAL_LOGIN()`.                                                                     |
| Textos operativos                                | CHECK de longitud mínima tras LTRIM/RTRIM; las longitudes máximas físicas se declaran en columnas y se validan antes de escribir en procedimientos.                                    |

Las validaciones SQL de correo y hash son comprobaciones estructurales mínimas. El backend deberá validar el correo completo y producir/verificar hashes; el CHECK no demuestra que una contraseña haya sido calculada correctamente.

## Índices y concurrencia

| Índice                          | Regla / consulta que soporta                                                             |
| ------------------------------- | ---------------------------------------------------------------------------------------- |
| `UX_Incidencia_AbiertaEquipo`   | UNIQUE por equipo cuando `fecha_cierre IS NULL`: una incidencia abierta por equipo.      |
| `UX_Mantenimiento_ActivoEquipo` | UNIQUE por equipo cuando `fecha_fin IS NULL`: una intervención activa por equipo.        |
| `UX_Mantenimiento_Incidencia`   | UNIQUE cuando `id_incidencia IS NOT NULL`: no reutilizar un ticket en otra intervención. |
| `IX_Equipo_LaboratorioEstado`   | Conteo de ocupación y disponibilidad por laboratorio/estado.                             |
| `IX_Incidencia_Fecha`           | Consultas por fecha, equipo, estado, prioridad y reportante.                             |
| `IX_Bitacora_EntidadFecha`      | Historial por tipo de recurso, identificador y fecha descendente.                        |
| `IX_Sesion_UsuarioVigencia`     | Revocación y consulta de vigencia de sesiones por usuario.                               |

Los procedimientos de escritura usan una transacción SERIALIZABLE y un `sp_getapplock` exclusivo por base para serializar las operaciones de esta primera versión. También se usan `UPDLOCK/HOLDLOCK` en lecturas que preceden cambios. El bloqueo global simplifica las reglas entre tablas en un sistema pequeño, a costa de limitar escrituras simultáneas; podrá sustituirse por bloqueos por recurso tras medir carga y ampliar las pruebas. El timeout del applock es de cinco segundos.

`usp_ObtenerWorkspace` usa SNAPSHOT para sus siete conjuntos de resultados. La base habilita READ_COMMITTED_SNAPSHOT y ALLOW_SNAPSHOT_ISOLATION desde su creación. Si una base existente carece de estas opciones o tiene otra intercalación, el instalador se detiene para revisión, sin desconectar usuarios a la fuerza.

Laboratorios, categorías, equipos, incidencias, mantenimientos y usuarios tienen `rowversion` de 8 bytes. No es una fecha. Los procedimientos de edición que lo admiten rechazan una `@VersionEsperada` antigua con 51008. El parámetro es opcional para permitir la integración inicial; omitirlo no evita sobrescrituras de ediciones antiguas.

La capacidad, autorización, conservación del último Responsable y sincronización entre tablas dependen de usar los procedimientos. Los roles técnicos carecen de DML directo; un DBA privilegiado puede omitir esas reglas y debe respetarlas al mantener datos. No hay borrado en cascada ni procedimientos para eliminar inventario, cuentas o historial. La auditoría se protege frente a usuarios técnicos; no pretende ser inmutable frente a un administrador del motor.

Referencia: [índices filtrados, Microsoft](https://learn.microsoft.com/en-us/sql/relational-databases/indexes/create-filtered-indexes?view=sql-server-ver17).
