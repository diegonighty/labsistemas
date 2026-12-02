USE [$(DatabaseName)];
GO
IF SCHEMA_ID(N'api') IS NULL EXEC(N'CREATE SCHEMA api AUTHORIZATION dbo;');
IF SCHEMA_ID(N'reportes') IS NULL EXEC(N'CREATE SCHEMA reportes AUTHORIZATION dbo;');
IF OBJECT_ID(N'dbo.SchemaVersion', N'U') IS NULL
    CREATE TABLE dbo.SchemaVersion (
        version int NOT NULL CONSTRAINT PK_SchemaVersion PRIMARY KEY,
        producto nvarchar(40) NOT NULL CONSTRAINT DF_SchemaVersion_Producto DEFAULT N'SGLC_ITPN',
        instalado_en datetime2(3) NOT NULL CONSTRAINT DF_SchemaVersion_Fecha DEFAULT SYSUTCDATETIME(),
        CONSTRAINT CK_SchemaVersion_Producto CHECK (producto=N'SGLC_ITPN')
    );
IF EXISTS (SELECT 1 FROM dbo.SchemaVersion WHERE version<>1)
    THROW 51000, N'Versión de esquema no soportada; aplique una migración explícita.', 1;
GO
IF OBJECT_ID(N'dbo.Rol', N'U') IS NULL
CREATE TABLE dbo.Rol (
    id_rol tinyint NOT NULL CONSTRAINT PK_Rol PRIMARY KEY,
    nombre nvarchar(40) NOT NULL CONSTRAINT UQ_Rol_Nombre UNIQUE,
    descripcion nvarchar(150) NOT NULL,
    CONSTRAINT CK_Rol_Dominio CHECK (
        (id_rol=1 AND nombre=N'Responsable') OR (id_rol=2 AND nombre=N'Coordinación') OR
        (id_rol=3 AND nombre=N'Docente') OR (id_rol=4 AND nombre=N'Alumno'))
);
IF OBJECT_ID(N'dbo.UsuarioSistema', N'U') IS NULL
CREATE TABLE dbo.UsuarioSistema (
    id_usuario uniqueidentifier NOT NULL CONSTRAINT DF_Usuario_Id DEFAULT NEWSEQUENTIALID() CONSTRAINT PK_Usuario PRIMARY KEY,
    id_rol tinyint NOT NULL,
    nombre_completo nvarchar(120) NOT NULL,
    correo nvarchar(100) NOT NULL CONSTRAINT UQ_Usuario_Correo UNIQUE,
    matricula_clave nvarchar(20) NOT NULL CONSTRAINT UQ_Usuario_Matricula UNIQUE,
    departamento nvarchar(80) NOT NULL,
    password_hash varchar(512) NOT NULL,
    activo bit NOT NULL CONSTRAINT DF_Usuario_Activo DEFAULT 0,
    creado_en datetime2(3) NOT NULL CONSTRAINT DF_Usuario_Creado DEFAULT SYSUTCDATETIME(),
    version rowversion NOT NULL,
    CONSTRAINT FK_Usuario_Rol FOREIGN KEY(id_rol) REFERENCES dbo.Rol(id_rol),
    CONSTRAINT CK_Usuario_Textos CHECK (LEN(LTRIM(RTRIM(nombre_completo)))>0 AND LEN(LTRIM(RTRIM(matricula_clave)))>0 AND LEN(LTRIM(RTRIM(departamento)))>0),
    CONSTRAINT CK_Usuario_Correo CHECK (correo LIKE N'%_@_%._%' AND correo NOT LIKE N'% %' AND CHARINDEX(NCHAR(10),correo)=0 AND CHARINDEX(NCHAR(13),correo)=0),
    CONSTRAINT CK_Usuario_Hash CHECK (password_hash LIKE '$scrypt$131072$8$1$%' AND LEN(password_hash)>100)
);
IF OBJECT_ID(N'dbo.Sesion', N'U') IS NULL
CREATE TABLE dbo.Sesion (
    id_sesion uniqueidentifier NOT NULL CONSTRAINT DF_Sesion_Id DEFAULT NEWSEQUENTIALID() CONSTRAINT PK_Sesion PRIMARY KEY,
    id_usuario uniqueidentifier NOT NULL,
    token_hash binary(32) NOT NULL CONSTRAINT UQ_Sesion_Token UNIQUE,
    creada_en datetime2(3) NOT NULL CONSTRAINT DF_Sesion_Creada DEFAULT SYSUTCDATETIME(),
    expira_en datetime2(3) NOT NULL,
    revocada_en datetime2(3) NULL,
    CONSTRAINT FK_Sesion_Usuario FOREIGN KEY(id_usuario) REFERENCES dbo.UsuarioSistema(id_usuario),
    CONSTRAINT CK_Sesion_Fechas CHECK (expira_en>creada_en AND (revocada_en IS NULL OR revocada_en>=creada_en))
);
IF OBJECT_ID(N'dbo.Laboratorio', N'U') IS NULL
CREATE TABLE dbo.Laboratorio (
    id_laboratorio uniqueidentifier NOT NULL CONSTRAINT DF_Laboratorio_Id DEFAULT NEWSEQUENTIALID() CONSTRAINT PK_Laboratorio PRIMARY KEY,
    nombre nvarchar(60) NOT NULL CONSTRAINT UQ_Laboratorio_Nombre UNIQUE,
    edificio nvarchar(50) NOT NULL,
    capacidad int NOT NULL,
    estado nvarchar(20) NOT NULL CONSTRAINT DF_Laboratorio_Estado DEFAULT N'Operativo',
    version rowversion NOT NULL,
    CONSTRAINT CK_Laboratorio_Textos CHECK (LEN(LTRIM(RTRIM(nombre)))>0 AND LEN(LTRIM(RTRIM(edificio)))>0),
    CONSTRAINT CK_Laboratorio_Capacidad CHECK (capacidad BETWEEN 1 AND 1000),
    CONSTRAINT CK_Laboratorio_Estado CHECK (estado IN (N'Operativo',N'Mantenimiento',N'Cerrado'))
);
IF OBJECT_ID(N'dbo.CategoriaEquipo', N'U') IS NULL
CREATE TABLE dbo.CategoriaEquipo (
    id_categoria uniqueidentifier NOT NULL CONSTRAINT DF_Categoria_Id DEFAULT NEWSEQUENTIALID() CONSTRAINT PK_Categoria PRIMARY KEY,
    nombre nvarchar(50) NOT NULL CONSTRAINT UQ_Categoria_Nombre UNIQUE,
    descripcion nvarchar(150) NOT NULL CONSTRAINT DF_Categoria_Descripcion DEFAULT N'',
    version rowversion NOT NULL,
    CONSTRAINT CK_Categoria_Nombre CHECK (LEN(LTRIM(RTRIM(nombre)))>0)
);
IF OBJECT_ID(N'dbo.Equipo', N'U') IS NULL
CREATE TABLE dbo.Equipo (
    id_equipo uniqueidentifier NOT NULL CONSTRAINT DF_Equipo_Id DEFAULT NEWSEQUENTIALID() CONSTRAINT PK_Equipo PRIMARY KEY,
    id_laboratorio uniqueidentifier NOT NULL,
    id_categoria uniqueidentifier NOT NULL,
    codigo_inventario nvarchar(30) NOT NULL CONSTRAINT UQ_Equipo_Codigo UNIQUE,
    numero_serie nvarchar(50) NOT NULL CONSTRAINT UQ_Equipo_Serie UNIQUE,
    marca nvarchar(50) NOT NULL,
    modelo nvarchar(50) NOT NULL,
    estado nvarchar(24) NOT NULL CONSTRAINT DF_Equipo_Estado DEFAULT N'Disponible',
    fecha_alta datetime2(3) NOT NULL CONSTRAINT DF_Equipo_Alta DEFAULT SYSUTCDATETIME(),
    version rowversion NOT NULL,
    CONSTRAINT FK_Equipo_Laboratorio FOREIGN KEY(id_laboratorio) REFERENCES dbo.Laboratorio(id_laboratorio),
    CONSTRAINT FK_Equipo_Categoria FOREIGN KEY(id_categoria) REFERENCES dbo.CategoriaEquipo(id_categoria),
    CONSTRAINT CK_Equipo_Textos CHECK (LEN(LTRIM(RTRIM(codigo_inventario)))>0 AND LEN(LTRIM(RTRIM(numero_serie)))>0 AND LEN(LTRIM(RTRIM(marca)))>0 AND LEN(LTRIM(RTRIM(modelo)))>0),
    CONSTRAINT CK_Equipo_Estado CHECK (estado IN (N'Disponible',N'En mantenimiento',N'Fuera de servicio'))
);
IF OBJECT_ID(N'dbo.Incidencia', N'U') IS NULL
CREATE TABLE dbo.Incidencia (
    id_incidencia uniqueidentifier NOT NULL CONSTRAINT DF_Incidencia_Id DEFAULT NEWSEQUENTIALID() CONSTRAINT PK_Incidencia PRIMARY KEY,
    numero bigint IDENTITY(1,1) NOT NULL CONSTRAINT UQ_Incidencia_Numero UNIQUE,
    folio AS (CONVERT(nvarchar(25),N'INC-'+CONVERT(nvarchar(20),numero))) PERSISTED,
    id_equipo uniqueidentifier NOT NULL,
    id_reporta uniqueidentifier NOT NULL,
    descripcion nvarchar(2000) NOT NULL,
    prioridad nvarchar(8) NOT NULL CONSTRAINT DF_Incidencia_Prioridad DEFAULT N'Media',
    estado nvarchar(20) NOT NULL CONSTRAINT DF_Incidencia_Estado DEFAULT N'Abierta',
    fecha_reporte datetime2(3) NOT NULL CONSTRAINT DF_Incidencia_Fecha DEFAULT SYSUTCDATETIME(),
    fecha_cierre datetime2(3) NULL,
    version rowversion NOT NULL,
    CONSTRAINT UQ_Incidencia_Equipo UNIQUE(id_incidencia,id_equipo),
    CONSTRAINT FK_Incidencia_Equipo FOREIGN KEY(id_equipo) REFERENCES dbo.Equipo(id_equipo),
    CONSTRAINT FK_Incidencia_Reporta FOREIGN KEY(id_reporta) REFERENCES dbo.UsuarioSistema(id_usuario),
    CONSTRAINT CK_Incidencia_Descripcion CHECK (LEN(LTRIM(RTRIM(descripcion)))>0),
    CONSTRAINT CK_Incidencia_Prioridad CHECK (prioridad IN (N'Baja',N'Media',N'Alta')),
    CONSTRAINT CK_Incidencia_EstadoFechas CHECK (
        (estado IN (N'Abierta',N'En revisión') AND fecha_cierre IS NULL) OR
        (estado IN (N'Resuelta',N'Baja definitiva') AND fecha_cierre IS NOT NULL AND fecha_cierre>=fecha_reporte))
);
IF OBJECT_ID(N'dbo.Mantenimiento', N'U') IS NULL
CREATE TABLE dbo.Mantenimiento (
    id_mantenimiento uniqueidentifier NOT NULL CONSTRAINT DF_Mantenimiento_Id DEFAULT NEWSEQUENTIALID() CONSTRAINT PK_Mantenimiento PRIMARY KEY,
    id_equipo uniqueidentifier NOT NULL,
    id_incidencia uniqueidentifier NULL,
    id_encargado uniqueidentifier NOT NULL,
    tipo nvarchar(12) NOT NULL,
    diagnostico nvarchar(2000) NOT NULL,
    acciones nvarchar(4000) NOT NULL,
    fecha_inicio datetime2(3) NOT NULL CONSTRAINT DF_Mantenimiento_Inicio DEFAULT SYSUTCDATETIME(),
    fecha_fin datetime2(3) NULL,
    estado_final nvarchar(24) NULL,
    version rowversion NOT NULL,
    CONSTRAINT FK_Mantenimiento_Equipo FOREIGN KEY(id_equipo) REFERENCES dbo.Equipo(id_equipo),
    CONSTRAINT FK_Mantenimiento_IncidenciaEquipo FOREIGN KEY(id_incidencia,id_equipo) REFERENCES dbo.Incidencia(id_incidencia,id_equipo),
    CONSTRAINT FK_Mantenimiento_Encargado FOREIGN KEY(id_encargado) REFERENCES dbo.UsuarioSistema(id_usuario),
    CONSTRAINT CK_Mantenimiento_Tipo CHECK (tipo IN (N'Preventivo',N'Correctivo')),
    CONSTRAINT CK_Mantenimiento_Textos CHECK (LEN(LTRIM(RTRIM(diagnostico)))>0 AND LEN(LTRIM(RTRIM(acciones)))>0),
    CONSTRAINT CK_Mantenimiento_Cierre CHECK (
        (fecha_fin IS NULL AND estado_final IS NULL) OR
        (fecha_fin IS NOT NULL AND estado_final IS NOT NULL AND fecha_fin>=fecha_inicio AND estado_final IN (N'Disponible',N'Fuera de servicio')))
);
IF OBJECT_ID(N'dbo.BitacoraAuditoria', N'U') IS NULL
CREATE TABLE dbo.BitacoraAuditoria (
    id_bitacora bigint IDENTITY(1,1) NOT NULL CONSTRAINT PK_Bitacora PRIMARY KEY,
    id_actor uniqueidentifier NULL,
    login_sql nvarchar(128) NOT NULL CONSTRAINT DF_Bitacora_Login DEFAULT ORIGINAL_LOGIN(),
    operacion varchar(6) NOT NULL,
    accion nvarchar(80) NOT NULL,
    entidad nvarchar(32) NOT NULL,
    id_registro uniqueidentifier NOT NULL,
    detalle nvarchar(4000) NOT NULL,
    anterior nvarchar(max) NULL,
    nuevo nvarchar(max) NULL,
    fecha_hora datetime2(3) NOT NULL CONSTRAINT DF_Bitacora_Fecha DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Bitacora_Actor FOREIGN KEY(id_actor) REFERENCES dbo.UsuarioSistema(id_usuario),
    CONSTRAINT CK_Bitacora_Operacion CHECK (operacion IN ('INSERT','UPDATE','DELETE')),
    CONSTRAINT CK_Bitacora_JSON CHECK ((anterior IS NULL OR ISJSON(anterior)=1) AND (nuevo IS NULL OR ISJSON(nuevo)=1))
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.Incidencia') AND name=N'UX_Incidencia_AbiertaEquipo')
    CREATE UNIQUE INDEX UX_Incidencia_AbiertaEquipo ON dbo.Incidencia(id_equipo) WHERE fecha_cierre IS NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.Mantenimiento') AND name=N'UX_Mantenimiento_ActivoEquipo')
    CREATE UNIQUE INDEX UX_Mantenimiento_ActivoEquipo ON dbo.Mantenimiento(id_equipo) WHERE fecha_fin IS NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.Mantenimiento') AND name=N'UX_Mantenimiento_Incidencia')
    CREATE UNIQUE INDEX UX_Mantenimiento_Incidencia ON dbo.Mantenimiento(id_incidencia) WHERE id_incidencia IS NOT NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.Equipo') AND name=N'IX_Equipo_LaboratorioEstado')
    CREATE INDEX IX_Equipo_LaboratorioEstado ON dbo.Equipo(id_laboratorio,estado) INCLUDE(codigo_inventario,id_categoria);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.Incidencia') AND name=N'IX_Incidencia_Fecha')
    CREATE INDEX IX_Incidencia_Fecha ON dbo.Incidencia(fecha_reporte,id_equipo) INCLUDE(estado,prioridad,id_reporta);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.BitacoraAuditoria') AND name=N'IX_Bitacora_EntidadFecha')
    CREATE INDEX IX_Bitacora_EntidadFecha ON dbo.BitacoraAuditoria(entidad,id_registro,fecha_hora DESC);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.Sesion') AND name=N'IX_Sesion_UsuarioVigencia')
    CREATE INDEX IX_Sesion_UsuarioVigencia ON dbo.Sesion(id_usuario,expira_en) INCLUDE(revocada_en);
GO
