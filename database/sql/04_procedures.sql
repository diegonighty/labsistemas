USE [$(DatabaseName)];
GO
/* Utilidades internas: no se concede EXECUTE directo a los usuarios técnicos. */
CREATE OR ALTER PROCEDURE api.usp_ExigirActor
    @ActorId uniqueidentifier, @SoloResponsable bit=0
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS(SELECT 1 FROM dbo.UsuarioSistema WHERE id_usuario=@ActorId AND activo=1)
        THROW 51001,N'Usuario inexistente o inactivo.',1;
    IF @SoloResponsable=1 AND NOT EXISTS(SELECT 1 FROM dbo.UsuarioSistema WHERE id_usuario=@ActorId AND id_rol=1)
        THROW 51002,N'La operación necesita un responsable.',1;
END;
GO
CREATE OR ALTER PROCEDURE api.usp_BloquearOperacion AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT=0 THROW 51000,N'El bloqueo necesita una transacción.',1;
    DECLARE @resultado int;
    EXEC @resultado=sys.sp_getapplock @Resource=N'SGLC:operaciones',@LockMode='Exclusive',
         @LockOwner='Transaction',@LockTimeout=5000;
    IF @resultado<0 THROW 51010,N'No se obtuvo el bloqueo de operación. Reintente la solicitud completa.',1;
END;
GO

/* Cada escritura posee su transacción; no acepta una transacción externa del llamador.
   SERIALIZABLE + applock común evitan carreras de capacidad, estados y último responsable.
   El índice único filtrado sigue siendo la protección declarativa para procesos activos. */
CREATE OR ALTER PROCEDURE api.usp_GuardarLaboratorio
    @ActorId uniqueidentifier, @Nombre nvarchar(max), @Edificio nvarchar(max),
    @Capacidad int, @Estado nvarchar(max)=N'Operativo',
    @IdLaboratorio uniqueidentifier=NULL OUTPUT, @VersionEsperada binary(8)=NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT<>0 THROW 51000,N'Ejecute el procedimiento sin transacción externa.',1;
    SET XACT_ABORT ON;
    SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC api.usp_BloquearOperacion;
        EXEC api.usp_ExigirActor @ActorId,@SoloResponsable=1;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=@ActorId;
        SET @Nombre=LTRIM(RTRIM(@Nombre));
        IF @Nombre IS NULL OR LEN(@Nombre)=0 OR DATALENGTH(@Nombre)>120
            THROW 51007,N'Nombre: texto inválido o demasiado largo (máximo 60).',1;
        SET @Edificio=LTRIM(RTRIM(@Edificio));
        IF @Edificio IS NULL OR LEN(@Edificio)=0 OR DATALENGTH(@Edificio)>100
            THROW 51007,N'Edificio: texto inválido o demasiado largo (máximo 50).',1;
        IF @Capacidad IS NULL OR @Capacidad NOT BETWEEN 1 AND 1000 OR @Estado IS NULL OR @Estado NOT IN(N'Operativo',N'Mantenimiento',N'Cerrado')
            THROW 51007,N'Capacidad o estado de laboratorio no válido.',1;
        DECLARE @operacion varchar(6)=CASE WHEN @IdLaboratorio IS NULL THEN 'INSERT' ELSE 'UPDATE' END;
        IF @IdLaboratorio IS NULL
        BEGIN
            DECLARE @alta TABLE(id uniqueidentifier);
            INSERT dbo.Laboratorio(nombre,edificio,capacidad,estado)
            OUTPUT inserted.id_laboratorio INTO @alta VALUES(@Nombre,@Edificio,@Capacidad,@Estado);
            SELECT @IdLaboratorio=id FROM @alta;
        END
        ELSE
        BEGIN
            IF NOT EXISTS(SELECT 1 FROM dbo.Laboratorio WITH(UPDLOCK,HOLDLOCK) WHERE id_laboratorio=@IdLaboratorio)
                THROW 51005,N'Laboratorio no encontrado.',1;
            IF @VersionEsperada IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.Laboratorio WHERE id_laboratorio=@IdLaboratorio AND version=@VersionEsperada)
                THROW 51008,N'El laboratorio cambió desde su consulta; vuelva a cargarlo.',1;
            IF (SELECT COUNT(*) FROM dbo.Equipo WHERE id_laboratorio=@IdLaboratorio)>@Capacidad
                THROW 51004,N'La capacidad no puede ser inferior a los equipos existentes.',1;
            UPDATE dbo.Laboratorio SET nombre=@Nombre,edificio=@Edificio,capacidad=@Capacidad,estado=@Estado WHERE id_laboratorio=@IdLaboratorio;
        END;
        INSERT dbo.BitacoraAuditoria(id_actor,operacion,accion,entidad,id_registro,detalle)
        VALUES(@ActorId,@operacion,N'Guardar laboratorio',N'lab',@IdLaboratorio,@Nombre);
        COMMIT TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        SELECT * FROM api.vw_Laboratorios WHERE id=@IdLaboratorio;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        IF ERROR_NUMBER() IN (2601,2627) THROW 51003,N'Conflicto: ya existe un valor que debe ser único.',1;
        THROW;
    END CATCH;
END;
GO

/* Cada escritura posee su transacción; no acepta una transacción externa del llamador.
   SERIALIZABLE + applock común evitan carreras de capacidad, estados y último responsable.
   El índice único filtrado sigue siendo la protección declarativa para procesos activos. */
CREATE OR ALTER PROCEDURE api.usp_GuardarCategoria
    @ActorId uniqueidentifier,@Nombre nvarchar(max),@Descripcion nvarchar(max)=N'',
    @IdCategoria uniqueidentifier=NULL OUTPUT,@VersionEsperada binary(8)=NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT<>0 THROW 51000,N'Ejecute el procedimiento sin transacción externa.',1;
    SET XACT_ABORT ON;
    SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC api.usp_BloquearOperacion;
        EXEC api.usp_ExigirActor @ActorId,@SoloResponsable=1;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=@ActorId;
        SET @Nombre=LTRIM(RTRIM(@Nombre));
        IF @Nombre IS NULL OR LEN(@Nombre)=0 OR DATALENGTH(@Nombre)>100
            THROW 51007,N'Nombre: texto inválido o demasiado largo (máximo 50).',1;
        SET @Descripcion=LTRIM(RTRIM(@Descripcion));
        IF @Descripcion IS NULL OR DATALENGTH(@Descripcion)>300
            THROW 51007,N'Descripción: texto inválido o demasiado largo (máximo 150).',1;
        DECLARE @operacion varchar(6)=CASE WHEN @IdCategoria IS NULL THEN 'INSERT' ELSE 'UPDATE' END;
        IF @IdCategoria IS NULL
        BEGIN
            DECLARE @alta TABLE(id uniqueidentifier);
            INSERT dbo.CategoriaEquipo(nombre,descripcion) OUTPUT inserted.id_categoria INTO @alta VALUES(@Nombre,@Descripcion);
            SELECT @IdCategoria=id FROM @alta;
        END
        ELSE
        BEGIN
            IF NOT EXISTS(SELECT 1 FROM dbo.CategoriaEquipo WHERE id_categoria=@IdCategoria) THROW 51005,N'Categoría inexistente.',1;
            IF @VersionEsperada IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.CategoriaEquipo WHERE id_categoria=@IdCategoria AND version=@VersionEsperada)
                THROW 51008,N'La categoría cambió; vuelva a cargarla.',1;
            UPDATE dbo.CategoriaEquipo SET nombre=@Nombre,descripcion=@Descripcion WHERE id_categoria=@IdCategoria;
        END;
        INSERT dbo.BitacoraAuditoria(id_actor,operacion,accion,entidad,id_registro,detalle)
        VALUES(@ActorId,@operacion,N'Guardar categoría',N'category',@IdCategoria,@Nombre);
        COMMIT TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        SELECT * FROM api.vw_Categorias WHERE id=@IdCategoria;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        IF ERROR_NUMBER() IN (2601,2627) THROW 51003,N'Conflicto: ya existe un valor que debe ser único.',1;
        THROW;
    END CATCH;
END;
GO

/* Cada escritura posee su transacción; no acepta una transacción externa del llamador.
   SERIALIZABLE + applock común evitan carreras de capacidad, estados y último responsable.
   El índice único filtrado sigue siendo la protección declarativa para procesos activos. */
CREATE OR ALTER PROCEDURE api.usp_GuardarEquipo
    @ActorId uniqueidentifier,@IdLaboratorio uniqueidentifier,@IdCategoria uniqueidentifier,
    @Codigo nvarchar(max),@Serie nvarchar(max),@Marca nvarchar(max),@Modelo nvarchar(max),
    @Estado nvarchar(max)=N'Disponible',@IdEquipo uniqueidentifier=NULL OUTPUT,@VersionEsperada binary(8)=NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT<>0 THROW 51000,N'Ejecute el procedimiento sin transacción externa.',1;
    SET XACT_ABORT ON;
    SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC api.usp_BloquearOperacion;
        EXEC api.usp_ExigirActor @ActorId,@SoloResponsable=1;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=@ActorId;
        SET @Codigo=LTRIM(RTRIM(@Codigo));
        IF @Codigo IS NULL OR LEN(@Codigo)=0 OR DATALENGTH(@Codigo)>60
            THROW 51007,N'Código: texto inválido o demasiado largo (máximo 30).',1;
        SET @Serie=LTRIM(RTRIM(@Serie));
        IF @Serie IS NULL OR LEN(@Serie)=0 OR DATALENGTH(@Serie)>100
            THROW 51007,N'Serie: texto inválido o demasiado largo (máximo 50).',1;
        SET @Marca=LTRIM(RTRIM(@Marca));
        IF @Marca IS NULL OR LEN(@Marca)=0 OR DATALENGTH(@Marca)>100
            THROW 51007,N'Marca: texto inválido o demasiado largo (máximo 50).',1;
        SET @Modelo=LTRIM(RTRIM(@Modelo));
        IF @Modelo IS NULL OR LEN(@Modelo)=0 OR DATALENGTH(@Modelo)>100
            THROW 51007,N'Modelo: texto inválido o demasiado largo (máximo 50).',1;
        SET @Codigo=UPPER(@Codigo);
        IF @Estado IS NULL OR @Estado NOT IN(N'Disponible',N'En mantenimiento',N'Fuera de servicio') THROW 51007,N'Estado de equipo no válido.',1;
        DECLARE @capacidad int,@estadoLab nvarchar(20),@labAnterior uniqueidentifier;
        SELECT @capacidad=capacidad,@estadoLab=estado FROM dbo.Laboratorio WITH(UPDLOCK,HOLDLOCK) WHERE id_laboratorio=@IdLaboratorio;
        IF @capacidad IS NULL THROW 51005,N'Laboratorio no encontrado.',1;
        IF NOT EXISTS(SELECT 1 FROM dbo.CategoriaEquipo WHERE id_categoria=@IdCategoria) THROW 51005,N'Categoría inexistente.',1;
        IF @IdEquipo IS NOT NULL
        BEGIN
            SELECT @labAnterior=id_laboratorio FROM dbo.Equipo WITH(UPDLOCK,HOLDLOCK) WHERE id_equipo=@IdEquipo;
            IF @labAnterior IS NULL THROW 51005,N'Equipo no encontrado.',1;
            IF @VersionEsperada IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.Equipo WHERE id_equipo=@IdEquipo AND version=@VersionEsperada)
                THROW 51008,N'El equipo cambió desde su consulta; vuelva a cargarlo.',1;
        END;
        IF (@IdEquipo IS NULL OR @labAnterior<>@IdLaboratorio) AND @estadoLab<>N'Operativo'
            THROW 51004,N'El laboratorio debe estar operativo para recibir equipos.',1;
        IF (SELECT COUNT(*) FROM dbo.Equipo WHERE id_laboratorio=@IdLaboratorio AND (@IdEquipo IS NULL OR id_equipo<>@IdEquipo))>=@capacidad
            THROW 51004,N'El laboratorio alcanzó su capacidad.',1;
        IF @IdEquipo IS NULL
        BEGIN
            IF @Estado=N'En mantenimiento' THROW 51006,N'Inicie una intervención para registrar ese estado.',1;
            DECLARE @alta TABLE(id uniqueidentifier);
            INSERT dbo.Equipo(id_laboratorio,id_categoria,codigo_inventario,numero_serie,marca,modelo,estado)
            OUTPUT inserted.id_equipo INTO @alta VALUES(@IdLaboratorio,@IdCategoria,@Codigo,@Serie,@Marca,@Modelo,@Estado);
            SELECT @IdEquipo=id FROM @alta;
            INSERT dbo.BitacoraAuditoria(id_actor,operacion,accion,entidad,id_registro,detalle)
            VALUES(@ActorId,'INSERT',N'Alta de equipo',N'equipment',@IdEquipo,@Codigo);
        END
        ELSE UPDATE dbo.Equipo SET id_laboratorio=@IdLaboratorio,id_categoria=@IdCategoria,codigo_inventario=@Codigo,
             numero_serie=@Serie,marca=@Marca,modelo=@Modelo,estado=@Estado WHERE id_equipo=@IdEquipo;
        COMMIT TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        SELECT * FROM api.vw_Equipos WHERE id=@IdEquipo;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        IF ERROR_NUMBER() IN (2601,2627) THROW 51003,N'Conflicto: ya existe un valor que debe ser único.',1;
        THROW;
    END CATCH;
END;
GO

/* Cada escritura posee su transacción; no acepta una transacción externa del llamador.
   SERIALIZABLE + applock común evitan carreras de capacidad, estados y último responsable.
   El índice único filtrado sigue siendo la protección declarativa para procesos activos. */
CREATE OR ALTER PROCEDURE api.usp_ReportarIncidencia
    @ActorId uniqueidentifier,@IdEquipo uniqueidentifier,@Descripcion nvarchar(max),
    @Prioridad nvarchar(max)=N'Media',@IdIncidencia uniqueidentifier=NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT<>0 THROW 51000,N'Ejecute el procedimiento sin transacción externa.',1;
    SET XACT_ABORT ON;
    SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC api.usp_BloquearOperacion;
        EXEC api.usp_ExigirActor @ActorId,@SoloResponsable=0;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=@ActorId;
        SET @Descripcion=LTRIM(RTRIM(@Descripcion));
        IF @Descripcion IS NULL OR LEN(@Descripcion)=0 OR DATALENGTH(@Descripcion)>4000
            THROW 51007,N'Descripción: texto inválido o demasiado largo (máximo 2000).',1;
        IF EXISTS(SELECT 1 FROM dbo.UsuarioSistema WHERE id_usuario=@ActorId AND id_rol=2) THROW 51002,N'Coordinación tiene acceso de consulta.',1;
        IF @Prioridad IS NULL OR @Prioridad NOT IN(N'Baja',N'Media',N'Alta') THROW 51007,N'Prioridad no válida.',1;
        IF NOT EXISTS(SELECT 1 FROM dbo.Equipo WITH(UPDLOCK,HOLDLOCK) WHERE id_equipo=@IdEquipo) THROW 51005,N'Equipo no encontrado.',1;
        IF EXISTS(SELECT 1 FROM dbo.Incidencia WHERE id_equipo=@IdEquipo AND fecha_cierre IS NULL) THROW 51006,N'El equipo ya tiene una incidencia abierta.',1;
        DECLARE @alta TABLE(id uniqueidentifier);
        INSERT dbo.Incidencia(id_equipo,id_reporta,descripcion,prioridad)
        OUTPUT inserted.id_incidencia INTO @alta VALUES(@IdEquipo,@ActorId,@Descripcion,@Prioridad);
        SELECT @IdIncidencia=id FROM @alta;
        /* tr_Incidencia_AI bloquea el equipo e inserta auditoría en ESTA transacción. */
        COMMIT TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        SELECT * FROM api.vw_Incidencias WHERE id=@IdIncidencia;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        IF ERROR_NUMBER() IN (2601,2627) THROW 51003,N'Conflicto: ya existe un valor que debe ser único.',1;
        THROW;
    END CATCH;
END;
GO

/* Cada escritura posee su transacción; no acepta una transacción externa del llamador.
   SERIALIZABLE + applock común evitan carreras de capacidad, estados y último responsable.
   El índice único filtrado sigue siendo la protección declarativa para procesos activos. */
CREATE OR ALTER PROCEDURE api.usp_RevisarIncidencia
    @ActorId uniqueidentifier,@IdIncidencia uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT<>0 THROW 51000,N'Ejecute el procedimiento sin transacción externa.',1;
    SET XACT_ABORT ON;
    SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC api.usp_BloquearOperacion;
        EXEC api.usp_ExigirActor @ActorId,@SoloResponsable=1;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=@ActorId;

        DECLARE @equipo uniqueidentifier,@folio nvarchar(25);
        SELECT @equipo=id_equipo,@folio=folio FROM dbo.Incidencia WITH(UPDLOCK,HOLDLOCK) WHERE id_incidencia=@IdIncidencia AND estado=N'Abierta';
        IF @equipo IS NULL THROW 51006,N'Solo puede revisar una incidencia abierta existente.',1;
        UPDATE dbo.Incidencia SET estado=N'En revisión' WHERE id_incidencia=@IdIncidencia;
        INSERT dbo.BitacoraAuditoria(id_actor,operacion,accion,entidad,id_registro,detalle)
        VALUES(@ActorId,'UPDATE',N'Revisión de incidencia',N'equipment',@equipo,@folio);
        COMMIT TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        SELECT * FROM api.vw_Incidencias WHERE id=@IdIncidencia;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        IF ERROR_NUMBER() IN (2601,2627) THROW 51003,N'Conflicto: ya existe un valor que debe ser único.',1;
        THROW;
    END CATCH;
END;
GO

/* Cada escritura posee su transacción; no acepta una transacción externa del llamador.
   SERIALIZABLE + applock común evitan carreras de capacidad, estados y último responsable.
   El índice único filtrado sigue siendo la protección declarativa para procesos activos. */
CREATE OR ALTER PROCEDURE api.usp_IniciarMantenimiento
    @ActorId uniqueidentifier,@IdEquipo uniqueidentifier,@Tipo nvarchar(max),
    @Diagnostico nvarchar(max),@Acciones nvarchar(max),@IdIncidencia uniqueidentifier=NULL,
    @IdMantenimiento uniqueidentifier=NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT<>0 THROW 51000,N'Ejecute el procedimiento sin transacción externa.',1;
    SET XACT_ABORT ON;
    SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC api.usp_BloquearOperacion;
        EXEC api.usp_ExigirActor @ActorId,@SoloResponsable=1;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=@ActorId;
        SET @Diagnostico=LTRIM(RTRIM(@Diagnostico));
        IF @Diagnostico IS NULL OR LEN(@Diagnostico)=0 OR DATALENGTH(@Diagnostico)>4000
            THROW 51007,N'Diagnóstico: texto inválido o demasiado largo (máximo 2000).',1;
        SET @Acciones=LTRIM(RTRIM(@Acciones));
        IF @Acciones IS NULL OR LEN(@Acciones)=0 OR DATALENGTH(@Acciones)>8000
            THROW 51007,N'Acciones: texto inválido o demasiado largo (máximo 4000).',1;
        IF @Tipo IS NULL OR @Tipo NOT IN(N'Preventivo',N'Correctivo') THROW 51007,N'Tipo de mantenimiento no válido.',1;
        IF NOT EXISTS(SELECT 1 FROM dbo.Equipo WITH(UPDLOCK,HOLDLOCK) WHERE id_equipo=@IdEquipo) THROW 51005,N'Equipo no encontrado.',1;
        IF EXISTS(SELECT 1 FROM dbo.Mantenimiento WHERE id_equipo=@IdEquipo AND fecha_fin IS NULL) THROW 51006,N'El equipo ya tiene un mantenimiento activo.',1;
        IF @IdIncidencia IS NULL SELECT @IdIncidencia=id_incidencia FROM dbo.Incidencia WHERE id_equipo=@IdEquipo AND fecha_cierre IS NULL;
        IF @IdIncidencia IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.Incidencia WHERE id_incidencia=@IdIncidencia AND id_equipo=@IdEquipo AND fecha_cierre IS NULL)
            THROW 51006,N'La incidencia debe estar abierta y pertenecer al mismo equipo.',1;
        DECLARE @alta TABLE(id uniqueidentifier);
        INSERT dbo.Mantenimiento(id_equipo,id_incidencia,id_encargado,tipo,diagnostico,acciones)
        OUTPUT inserted.id_mantenimiento INTO @alta VALUES(@IdEquipo,@IdIncidencia,@ActorId,@Tipo,@Diagnostico,@Acciones);
        SELECT @IdMantenimiento=id FROM @alta;
        UPDATE dbo.Incidencia SET estado=N'En revisión' WHERE id_incidencia=@IdIncidencia;
        UPDATE dbo.Equipo SET estado=N'En mantenimiento' WHERE id_equipo=@IdEquipo;
        INSERT dbo.BitacoraAuditoria(id_actor,operacion,accion,entidad,id_registro,detalle)
        VALUES(@ActorId,'INSERT',N'Inicio de mantenimiento',N'equipment',@IdEquipo,@Diagnostico);
        COMMIT TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        SELECT * FROM api.vw_Mantenimientos WHERE id=@IdMantenimiento;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        IF ERROR_NUMBER() IN (2601,2627) THROW 51003,N'Conflicto: ya existe un valor que debe ser único.',1;
        THROW;
    END CATCH;
END;
GO

/* Cada escritura posee su transacción; no acepta una transacción externa del llamador.
   SERIALIZABLE + applock común evitan carreras de capacidad, estados y último responsable.
   El índice único filtrado sigue siendo la protección declarativa para procesos activos. */
CREATE OR ALTER PROCEDURE api.usp_ActualizarMantenimiento
    @ActorId uniqueidentifier,@IdMantenimiento uniqueidentifier,@Acciones nvarchar(max),@VersionEsperada binary(8)=NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT<>0 THROW 51000,N'Ejecute el procedimiento sin transacción externa.',1;
    SET XACT_ABORT ON;
    SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC api.usp_BloquearOperacion;
        EXEC api.usp_ExigirActor @ActorId,@SoloResponsable=1;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=@ActorId;
        SET @Acciones=LTRIM(RTRIM(@Acciones));
        IF @Acciones IS NULL OR LEN(@Acciones)=0 OR DATALENGTH(@Acciones)>8000
            THROW 51007,N'Acciones: texto inválido o demasiado largo (máximo 4000).',1;
        DECLARE @equipo uniqueidentifier;
        SELECT @equipo=id_equipo FROM dbo.Mantenimiento WITH(UPDLOCK,HOLDLOCK) WHERE id_mantenimiento=@IdMantenimiento AND fecha_fin IS NULL;
        IF @equipo IS NULL THROW 51006,N'El mantenimiento está cerrado o no existe.',1;
        IF @VersionEsperada IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.Mantenimiento WHERE id_mantenimiento=@IdMantenimiento AND version=@VersionEsperada)
            THROW 51008,N'La intervención cambió; vuelva a cargarla.',1;
        UPDATE dbo.Mantenimiento SET acciones=@Acciones WHERE id_mantenimiento=@IdMantenimiento;
        INSERT dbo.BitacoraAuditoria(id_actor,operacion,accion,entidad,id_registro,detalle)
        VALUES(@ActorId,'UPDATE',N'Seguimiento de mantenimiento',N'equipment',@equipo,@Acciones);
        COMMIT TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        SELECT * FROM api.vw_Mantenimientos WHERE id=@IdMantenimiento;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        IF ERROR_NUMBER() IN (2601,2627) THROW 51003,N'Conflicto: ya existe un valor que debe ser único.',1;
        THROW;
    END CATCH;
END;
GO

/* Cada escritura posee su transacción; no acepta una transacción externa del llamador.
   SERIALIZABLE + applock común evitan carreras de capacidad, estados y último responsable.
   El índice único filtrado sigue siendo la protección declarativa para procesos activos. */
CREATE OR ALTER PROCEDURE api.usp_FinalizarMantenimiento
    @ActorId uniqueidentifier,@IdMantenimiento uniqueidentifier,@Acciones nvarchar(max),
    @Resultado nvarchar(max),@VersionEsperada binary(8)=NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT<>0 THROW 51000,N'Ejecute el procedimiento sin transacción externa.',1;
    SET XACT_ABORT ON;
    SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC api.usp_BloquearOperacion;
        EXEC api.usp_ExigirActor @ActorId,@SoloResponsable=1;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=@ActorId;
        SET @Acciones=LTRIM(RTRIM(@Acciones));
        IF @Acciones IS NULL OR LEN(@Acciones)=0 OR DATALENGTH(@Acciones)>8000
            THROW 51007,N'Acciones: texto inválido o demasiado largo (máximo 4000).',1;
        IF @Resultado IS NULL OR @Resultado NOT IN(N'Disponible',N'Fuera de servicio') THROW 51007,N'Resultado no válido.',1;
        DECLARE @equipo uniqueidentifier,@fecha datetime2(3)=SYSUTCDATETIME();
        SELECT @equipo=id_equipo FROM dbo.Mantenimiento WITH(UPDLOCK,HOLDLOCK) WHERE id_mantenimiento=@IdMantenimiento AND fecha_fin IS NULL;
        IF @equipo IS NULL THROW 51006,N'El mantenimiento está cerrado o no existe.',1;
        IF @VersionEsperada IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.Mantenimiento WHERE id_mantenimiento=@IdMantenimiento AND version=@VersionEsperada)
            THROW 51008,N'La intervención cambió; vuelva a cargarla.',1;
        UPDATE dbo.Mantenimiento SET acciones=@Acciones,fecha_fin=@fecha,estado_final=@Resultado WHERE id_mantenimiento=@IdMantenimiento;
        UPDATE dbo.Incidencia SET estado=CASE WHEN @Resultado=N'Disponible' THEN N'Resuelta' ELSE N'Baja definitiva' END,fecha_cierre=@fecha
        WHERE id_equipo=@equipo AND fecha_cierre IS NULL;
        UPDATE dbo.Equipo SET estado=@Resultado WHERE id_equipo=@equipo;
        INSERT dbo.BitacoraAuditoria(id_actor,operacion,accion,entidad,id_registro,detalle)
        VALUES(@ActorId,'UPDATE',N'Cierre de mantenimiento',N'equipment',@equipo,LEFT(CONCAT(@Resultado,N' · ',@Acciones),4000));
        COMMIT TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        SELECT * FROM api.vw_Mantenimientos WHERE id=@IdMantenimiento;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        IF ERROR_NUMBER() IN (2601,2627) THROW 51003,N'Conflicto: ya existe un valor que debe ser único.',1;
        THROW;
    END CATCH;
END;
GO

/* Cada escritura posee su transacción; no acepta una transacción externa del llamador.
   SERIALIZABLE + applock común evitan carreras de capacidad, estados y último responsable.
   El índice único filtrado sigue siendo la protección declarativa para procesos activos. */
CREATE OR ALTER PROCEDURE api.usp_GuardarUsuario
    @ActorId uniqueidentifier,@Nombre nvarchar(max),@Correo nvarchar(max),@Matricula nvarchar(max),
    @Departamento nvarchar(max),@IdRol tinyint,@Activo bit,
    @PasswordHash varchar(max)=NULL,@IdUsuario uniqueidentifier=NULL OUTPUT,@VersionEsperada binary(8)=NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT<>0 THROW 51000,N'Ejecute el procedimiento sin transacción externa.',1;
    SET XACT_ABORT ON;
    SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC api.usp_BloquearOperacion;
        EXEC api.usp_ExigirActor @ActorId,@SoloResponsable=1;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=@ActorId;
        SET @Nombre=LTRIM(RTRIM(@Nombre));
        IF @Nombre IS NULL OR LEN(@Nombre)=0 OR DATALENGTH(@Nombre)>240
            THROW 51007,N'Nombre: texto inválido o demasiado largo (máximo 120).',1;
        SET @Correo=LTRIM(RTRIM(@Correo));
        IF @Correo IS NULL OR LEN(@Correo)=0 OR DATALENGTH(@Correo)>200
            THROW 51007,N'Correo: texto inválido o demasiado largo (máximo 100).',1;
        SET @Matricula=LTRIM(RTRIM(@Matricula));
        IF @Matricula IS NULL OR LEN(@Matricula)=0 OR DATALENGTH(@Matricula)>40
            THROW 51007,N'Matrícula: texto inválido o demasiado largo (máximo 20).',1;
        SET @Departamento=LTRIM(RTRIM(@Departamento));
        IF @Departamento IS NULL OR LEN(@Departamento)=0 OR DATALENGTH(@Departamento)>160
            THROW 51007,N'Departamento: texto inválido o demasiado largo (máximo 80).',1;
        SET @Correo=LOWER(@Correo);
        IF @IdRol IS NULL OR @IdRol NOT BETWEEN 1 AND 4 OR @Activo IS NULL THROW 51007,N'Rol o estado de cuenta no válido.',1;
        IF @PasswordHash IS NOT NULL AND (DATALENGTH(@PasswordHash)>512 OR @PasswordHash NOT LIKE '$scrypt$131072$8$1$%' OR LEN(@PasswordHash)<=100)
            THROW 51007,N'Formato de hash no válido; la API debe calcular scrypt.',1;
        DECLARE @operacion varchar(6)=CASE WHEN @IdUsuario IS NULL THEN 'INSERT' ELSE 'UPDATE' END;
        IF @IdUsuario IS NULL
        BEGIN
            IF @PasswordHash IS NULL THROW 51007,N'La cuenta nueva necesita un hash de contraseña.',1;
            DECLARE @alta TABLE(id uniqueidentifier);
            INSERT dbo.UsuarioSistema(id_rol,nombre_completo,correo,matricula_clave,departamento,password_hash,activo)
            OUTPUT inserted.id_usuario INTO @alta VALUES(@IdRol,@Nombre,@Correo,@Matricula,@Departamento,@PasswordHash,@Activo);
            SELECT @IdUsuario=id FROM @alta;
        END
        ELSE
        BEGIN
            DECLARE @rolAnterior tinyint,@activoAnterior bit;
            SELECT @rolAnterior=id_rol,@activoAnterior=activo FROM dbo.UsuarioSistema WITH(UPDLOCK,HOLDLOCK) WHERE id_usuario=@IdUsuario;
            IF @rolAnterior IS NULL THROW 51005,N'Cuenta no encontrada.',1;
            IF @IdUsuario=@ActorId AND (@Activo=0 OR @IdRol<>1) THROW 51009,N'Conserve su propia cuenta activa como responsable.',1;
            IF @rolAnterior=1 AND @activoAnterior=1 AND (@Activo=0 OR @IdRol<>1) AND (SELECT COUNT(*) FROM dbo.UsuarioSistema WHERE id_rol=1 AND activo=1)<=1
                THROW 51009,N'Debe conservar al menos un responsable activo.',1;
            IF @VersionEsperada IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.UsuarioSistema WHERE id_usuario=@IdUsuario AND version=@VersionEsperada)
                THROW 51008,N'La cuenta cambió; vuelva a cargarla.',1;
            UPDATE dbo.UsuarioSistema SET nombre_completo=@Nombre,correo=@Correo,matricula_clave=@Matricula,departamento=@Departamento,
                 id_rol=@IdRol,activo=@Activo,password_hash=COALESCE(@PasswordHash,password_hash) WHERE id_usuario=@IdUsuario;
            IF @Activo=0 OR @IdRol<>@rolAnterior OR @PasswordHash IS NOT NULL
                UPDATE dbo.Sesion SET revocada_en=SYSUTCDATETIME() WHERE id_usuario=@IdUsuario AND revocada_en IS NULL;
        END;
        INSERT dbo.BitacoraAuditoria(id_actor,operacion,accion,entidad,id_registro,detalle)
        VALUES(@ActorId,@operacion,N'Guardar cuenta',N'user',@IdUsuario,CONCAT(@Matricula,N' · rol ',@IdRol,N' · activo ',@Activo));
        COMMIT TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        SELECT * FROM api.vw_Usuarios WHERE id=@IdUsuario;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        IF ERROR_NUMBER() IN (2601,2627) THROW 51003,N'Conflicto: ya existe un valor que debe ser único.',1;
        THROW;
    END CATCH;
END;
GO

/* Cada escritura posee su transacción; no acepta una transacción externa del llamador.
   SERIALIZABLE + applock común evitan carreras de capacidad, estados y último responsable.
   El índice único filtrado sigue siendo la protección declarativa para procesos activos. */
CREATE OR ALTER PROCEDURE api.usp_RegistrarCuenta
    @Nombre nvarchar(max),@Correo nvarchar(max),@Matricula nvarchar(max),@Departamento nvarchar(max),
    @IdRol tinyint,@PasswordHash varchar(max),@IdUsuario uniqueidentifier=NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT<>0 THROW 51000,N'Ejecute el procedimiento sin transacción externa.',1;
    SET XACT_ABORT ON;
    SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC api.usp_BloquearOperacion;
        SET @Nombre=LTRIM(RTRIM(@Nombre));
        IF @Nombre IS NULL OR LEN(@Nombre)=0 OR DATALENGTH(@Nombre)>240
            THROW 51007,N'Nombre: texto inválido o demasiado largo (máximo 120).',1;
        SET @Correo=LTRIM(RTRIM(@Correo));
        IF @Correo IS NULL OR LEN(@Correo)=0 OR DATALENGTH(@Correo)>200
            THROW 51007,N'Correo: texto inválido o demasiado largo (máximo 100).',1;
        SET @Matricula=LTRIM(RTRIM(@Matricula));
        IF @Matricula IS NULL OR LEN(@Matricula)=0 OR DATALENGTH(@Matricula)>40
            THROW 51007,N'Matrícula: texto inválido o demasiado largo (máximo 20).',1;
        SET @Departamento=LTRIM(RTRIM(@Departamento));
        IF @Departamento IS NULL OR LEN(@Departamento)=0 OR DATALENGTH(@Departamento)>160
            THROW 51007,N'Departamento: texto inválido o demasiado largo (máximo 80).',1;
        IF @IdRol IS NULL OR @IdRol NOT IN(3,4) THROW 51002,N'El registro público solo permite Docente o Alumno.',1;
        IF @PasswordHash IS NULL OR DATALENGTH(@PasswordHash)>512 OR @PasswordHash NOT LIKE '$scrypt$131072$8$1$%' OR LEN(@PasswordHash)<=100
            THROW 51007,N'Formato de hash no válido.',1;
        DECLARE @alta TABLE(id uniqueidentifier);
        INSERT dbo.UsuarioSistema(id_rol,nombre_completo,correo,matricula_clave,departamento,password_hash,activo)
        OUTPUT inserted.id_usuario INTO @alta VALUES(@IdRol,@Nombre,LOWER(@Correo),@Matricula,@Departamento,@PasswordHash,0);
        SELECT @IdUsuario=id FROM @alta;
        INSERT dbo.BitacoraAuditoria(id_actor,operacion,accion,entidad,id_registro,detalle)
        VALUES(@IdUsuario,'INSERT',N'Solicitud de cuenta',N'user',@IdUsuario,N'Pendiente de activación por un responsable.');
        COMMIT TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        SELECT * FROM api.vw_Usuarios WHERE id=@IdUsuario;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        IF ERROR_NUMBER() IN (2601,2627) THROW 51003,N'Conflicto: ya existe un valor que debe ser único.',1;
        THROW;
    END CATCH;
END;
GO

/* Cada escritura posee su transacción; no acepta una transacción externa del llamador.
   SERIALIZABLE + applock común evitan carreras de capacidad, estados y último responsable.
   El índice único filtrado sigue siendo la protección declarativa para procesos activos. */
CREATE OR ALTER PROCEDURE api.usp_ActualizarPerfil
    @ActorId uniqueidentifier,@Nombre nvarchar(max),@Departamento nvarchar(max)
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT<>0 THROW 51000,N'Ejecute el procedimiento sin transacción externa.',1;
    SET XACT_ABORT ON;
    SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC api.usp_BloquearOperacion;
        EXEC api.usp_ExigirActor @ActorId,@SoloResponsable=0;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=@ActorId;
        SET @Nombre=LTRIM(RTRIM(@Nombre));
        IF @Nombre IS NULL OR LEN(@Nombre)=0 OR DATALENGTH(@Nombre)>240
            THROW 51007,N'Nombre: texto inválido o demasiado largo (máximo 120).',1;
        SET @Departamento=LTRIM(RTRIM(@Departamento));
        IF @Departamento IS NULL OR LEN(@Departamento)=0 OR DATALENGTH(@Departamento)>160
            THROW 51007,N'Departamento: texto inválido o demasiado largo (máximo 80).',1;
        UPDATE dbo.UsuarioSistema SET nombre_completo=@Nombre,departamento=@Departamento WHERE id_usuario=@ActorId;
        INSERT dbo.BitacoraAuditoria(id_actor,operacion,accion,entidad,id_registro,detalle)
        VALUES(@ActorId,'UPDATE',N'Actualización de perfil',N'user',@ActorId,N'Nombre y departamento actualizados.');
        COMMIT TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;

    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        IF ERROR_NUMBER() IN (2601,2627) THROW 51003,N'Conflicto: ya existe un valor que debe ser único.',1;
        THROW;
    END CATCH;
END;
GO

/* Cada escritura posee su transacción; no acepta una transacción externa del llamador.
   SERIALIZABLE + applock común evitan carreras de capacidad, estados y último responsable.
   El índice único filtrado sigue siendo la protección declarativa para procesos activos. */
CREATE OR ALTER PROCEDURE api.usp_CambiarHash
    @ActorId uniqueidentifier,@HashAnterior varchar(max),@HashNuevo varchar(max)
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT<>0 THROW 51000,N'Ejecute el procedimiento sin transacción externa.',1;
    SET XACT_ABORT ON;
    SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC api.usp_BloquearOperacion;
        EXEC api.usp_ExigirActor @ActorId,@SoloResponsable=0;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=@ActorId;

        IF @HashNuevo IS NULL OR DATALENGTH(@HashNuevo)>512 OR @HashNuevo NOT LIKE '$scrypt$131072$8$1$%' OR LEN(@HashNuevo)<=100
            THROW 51007,N'Formato de hash nuevo no válido.',1;
        IF @HashAnterior IS NULL OR NOT EXISTS(SELECT 1 FROM dbo.UsuarioSistema WHERE id_usuario=@ActorId AND password_hash COLLATE Latin1_General_100_BIN2=@HashAnterior COLLATE Latin1_General_100_BIN2)
            THROW 51008,N'La credencial cambió desde su verificación; repita el acceso.',1;
        UPDATE dbo.UsuarioSistema SET password_hash=@HashNuevo WHERE id_usuario=@ActorId;
        UPDATE dbo.Sesion SET revocada_en=SYSUTCDATETIME() WHERE id_usuario=@ActorId AND revocada_en IS NULL;
        INSERT dbo.BitacoraAuditoria(id_actor,operacion,accion,entidad,id_registro,detalle)
        VALUES(@ActorId,'UPDATE',N'Cambio de contraseña',N'user',@ActorId,N'Credencial actualizada y sesiones revocadas.');
        COMMIT TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;

    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        IF ERROR_NUMBER() IN (2601,2627) THROW 51003,N'Conflicto: ya existe un valor que debe ser único.',1;
        THROW;
    END CATCH;
END;
GO

/* Cada escritura posee su transacción; no acepta una transacción externa del llamador.
   SERIALIZABLE + applock común evitan carreras de capacidad, estados y último responsable.
   El índice único filtrado sigue siendo la protección declarativa para procesos activos. */
CREATE OR ALTER PROCEDURE api.usp_CrearSesion
    @ActorId uniqueidentifier,@TokenHash varbinary(max),@ExpiraEn datetime2(3),@IdSesion uniqueidentifier=NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT<>0 THROW 51000,N'Ejecute el procedimiento sin transacción externa.',1;
    SET XACT_ABORT ON;
    SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC api.usp_BloquearOperacion;
        EXEC api.usp_ExigirActor @ActorId,@SoloResponsable=0;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=@ActorId;

        IF @TokenHash IS NULL OR DATALENGTH(@TokenHash)<>32 OR @ExpiraEn IS NULL OR @ExpiraEn<=SYSUTCDATETIME() OR @ExpiraEn>DATEADD(day,7,SYSUTCDATETIME())
            THROW 51007,N'Token hash o vencimiento de sesión no válido.',1;
        DECLARE @alta TABLE(id uniqueidentifier);
        INSERT dbo.Sesion(id_usuario,token_hash,expira_en) OUTPUT inserted.id_sesion INTO @alta VALUES(@ActorId,@TokenHash,@ExpiraEn);
        SELECT @IdSesion=id FROM @alta;
        COMMIT TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        SELECT @IdSesion AS id;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        IF ERROR_NUMBER() IN (2601,2627) THROW 51003,N'Conflicto: ya existe un valor que debe ser único.',1;
        THROW;
    END CATCH;
END;
GO

/* Cada escritura posee su transacción; no acepta una transacción externa del llamador.
   SERIALIZABLE + applock común evitan carreras de capacidad, estados y último responsable.
   El índice único filtrado sigue siendo la protección declarativa para procesos activos. */
CREATE OR ALTER PROCEDURE api.usp_RevocarSesion
    @TokenHash varbinary(max)
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT<>0 THROW 51000,N'Ejecute el procedimiento sin transacción externa.',1;
    SET XACT_ABORT ON;
    SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC api.usp_BloquearOperacion;

        IF @TokenHash IS NULL OR DATALENGTH(@TokenHash)<>32 THROW 51007,N'Hash de sesión no válido.',1;
        UPDATE dbo.Sesion SET revocada_en=SYSUTCDATETIME() WHERE token_hash=@TokenHash AND revocada_en IS NULL;
        COMMIT TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;

    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        IF ERROR_NUMBER() IN (2601,2627) THROW 51003,N'Conflicto: ya existe un valor que debe ser único.',1;
        THROW;
    END CATCH;
END;
GO

/* Cada escritura posee su transacción; no acepta una transacción externa del llamador.
   SERIALIZABLE + applock común evitan carreras de capacidad, estados y último responsable.
   El índice único filtrado sigue siendo la protección declarativa para procesos activos. */
CREATE OR ALTER PROCEDURE api.usp_DepurarSesiones
    @ActorId uniqueidentifier,@AnteriorA datetime2(3)
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT<>0 THROW 51000,N'Ejecute el procedimiento sin transacción externa.',1;
    SET XACT_ABORT ON;
    SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC api.usp_BloquearOperacion;
        EXEC api.usp_ExigirActor @ActorId,@SoloResponsable=1;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=@ActorId;

        IF @AnteriorA IS NULL OR @AnteriorA>SYSUTCDATETIME() THROW 51007,N'Fecha de corte no válida.',1;
        /* Sesiones activas vigentes nunca se eliminan. */
        DELETE FROM dbo.Sesion WHERE expira_en<@AnteriorA OR (revocada_en IS NOT NULL AND revocada_en<@AnteriorA);
        COMMIT TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;

    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        IF ERROR_NUMBER() IN (2601,2627) THROW 51003,N'Conflicto: ya existe un valor que debe ser único.',1;
        THROW;
    END CATCH;
END;
GO

/* Consultas: el hash solo sale por esta operación privada del backend. No se verifican contraseñas en SQL. */
CREATE OR ALTER PROCEDURE api.usp_ObtenerCredencial @Login nvarchar(max) AS
BEGIN
    SET NOCOUNT ON;
    SET @Login=LTRIM(RTRIM(@Login));
    IF @Login IS NULL OR LEN(@Login)=0 OR DATALENGTH(@Login)>200 THROW 51007,N'Identificador de acceso no válido.',1;
    SELECT u.id_usuario AS id,u.correo AS email,u.password_hash AS passwordHash,u.activo AS active,r.nombre AS role
    FROM dbo.UsuarioSistema AS u JOIN dbo.Rol AS r ON r.id_rol=u.id_rol
    WHERE (CHARINDEX(N'@',@Login)>0 AND u.correo=@Login) OR (CHARINDEX(N'@',@Login)=0 AND u.matricula_clave=@Login);
END;
GO
CREATE OR ALTER PROCEDURE api.usp_ResolverSesion @TokenHash varbinary(max) AS
BEGIN
    SET NOCOUNT ON;
    IF @TokenHash IS NULL OR DATALENGTH(@TokenHash)<>32 THROW 51007,N'Hash de sesión no válido.',1;
    SELECT u.* FROM api.vw_Usuarios AS u JOIN dbo.Sesion AS s ON s.id_usuario=u.id
    WHERE s.token_hash=@TokenHash AND s.revocada_en IS NULL AND s.expira_en>SYSUTCDATETIME() AND u.active=1;
END;
GO
/* Siete resultsets en una sola instantánea, filtrados por rol; nunca incluye hashes. */
CREATE OR ALTER PROCEDURE api.usp_ObtenerWorkspace @ActorId uniqueidentifier AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT<>0 THROW 51000,N'Ejecute sin transacción externa.',1;
    SET XACT_ABORT ON;
    SET TRANSACTION ISOLATION LEVEL SNAPSHOT;
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC api.usp_ExigirActor @ActorId;
        DECLARE @gestion bit=CASE WHEN EXISTS(SELECT 1 FROM dbo.UsuarioSistema WHERE id_usuario=@ActorId AND id_rol IN(1,2)) THEN 1 ELSE 0 END;
        SELECT * FROM api.vw_Usuarios WHERE @gestion=1 OR id=@ActorId ORDER BY name,id;
        SELECT * FROM api.vw_Laboratorios ORDER BY name,id;
        SELECT * FROM api.vw_Categorias ORDER BY name,id;
        SELECT * FROM api.vw_Equipos ORDER BY code,id;
        SELECT * FROM api.vw_Incidencias WHERE @gestion=1 OR reporterId=@ActorId ORDER BY createdAt DESC,id;
        SELECT * FROM api.vw_Mantenimientos WHERE @gestion=1 ORDER BY startedAt DESC,id;
        SELECT * FROM api.vw_Auditoria WHERE @gestion=1 ORDER BY createdAt DESC,id;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO
/* Adaptación de las consultas del script de referencia aportado por el usuario. */
CREATE OR ALTER PROCEDURE api.usp_ConsultarEquipos
    @ActorId uniqueidentifier,@IdLaboratorio uniqueidentifier=NULL,@Busqueda nvarchar(100)=NULL,@Estado nvarchar(24)=NULL
AS
BEGIN
    SET NOCOUNT ON;
    EXEC api.usp_ExigirActor @ActorId;
    SELECT * FROM reportes.vw_Inventario
    WHERE (@IdLaboratorio IS NULL OR id_laboratorio=@IdLaboratorio)
      AND (@Estado IS NULL OR estado=@Estado)
      AND (@Busqueda IS NULL OR codigo_inventario LIKE N'%'+@Busqueda+N'%' OR marca LIKE N'%'+@Busqueda+N'%' OR numero_serie LIKE N'%'+@Busqueda+N'%')
    ORDER BY laboratorio,codigo_inventario,id_equipo;
END;
GO
CREATE OR ALTER PROCEDURE api.usp_BuscarEquipo @ActorId uniqueidentifier,@IdEquipo uniqueidentifier AS
BEGIN
    SET NOCOUNT ON;
    EXEC api.usp_ExigirActor @ActorId;
    IF @IdEquipo IS NULL THROW 51007,N'Identificador de equipo obligatorio.',1;
    IF NOT EXISTS(SELECT 1 FROM dbo.Equipo WHERE id_equipo=@IdEquipo) THROW 51005,N'Equipo no encontrado.',1;
    SELECT * FROM reportes.vw_Inventario WHERE id_equipo=@IdEquipo;
END;
GO
