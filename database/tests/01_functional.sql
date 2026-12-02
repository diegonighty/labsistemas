USE [$(DatabaseName)];
GO
SET NOCOUNT ON;
IF DB_NAME()<>N'SGLC_ITPN_Pruebas' THROW 51999,N'Las pruebas solo pueden escribir en SGLC_ITPN_Pruebas.',1;
DECLARE @tag nvarchar(12)=LEFT(N'$(RunToken)',12),@ok int=0;
DECLARE @admin uniqueidentifier=(SELECT id_usuario FROM dbo.UsuarioSistema WHERE matricula_clave=N'RESP-ADMIN');
DECLARE @hash varchar(512)=(SELECT password_hash FROM dbo.UsuarioSistema WHERE id_usuario=@admin);
DECLARE @lab uniqueidentifier,@cat uniqueidentifier,@e1 uniqueidentifier,@e2 uniqueidentifier,@e3 uniqueidentifier;
DECLARE @nombre nvarchar(60)=N'TEST-LAB-'+@tag,@codigo nvarchar(30)=N'T-'+@tag+N'-1',@serie nvarchar(50)=N'S-'+@tag+N'-1';
EXEC api.usp_GuardarLaboratorio @admin,@nombre,N'Edificio de pruebas',2,N'Operativo',@lab OUTPUT;
SET @nombre=N'TEST-CAT-'+@tag;
EXEC api.usp_GuardarCategoria @admin,@nombre,N'Categoría de prueba',@cat OUTPUT;
EXEC api.usp_GuardarEquipo @admin,@lab,@cat,@codigo,@serie,N'Dell',N'Prueba',N'Disponible',@e1 OUTPUT;
SET @codigo=N'T-'+@tag+N'-2'; SET @serie=N'S-'+@tag+N'-2';
EXEC api.usp_GuardarEquipo @admin,@lab,@cat,@codigo,@serie,N'Dell',N'Prueba',N'Disponible',@e2 OUTPUT;
/* PK, FK, UNIQUE, CHECK, IN, LIKE y DEFAULT: se exige el error esperado, no cualquier error. */
BEGIN TRY
    INSERT dbo.CategoriaEquipo(id_categoria,nombre) VALUES(@cat,N'PK-'+@tag);
    THROW 51999,N'PK: se aceptó una clave duplicada.',1;
END TRY BEGIN CATCH IF ERROR_NUMBER()<>2627 THROW; END CATCH;
BEGIN TRY
    INSERT dbo.Equipo(id_laboratorio,id_categoria,codigo_inventario,numero_serie,marca,modelo)
    VALUES(NEWID(),@cat,N'FK-'+@tag,N'FK-S-'+@tag,N'Prueba',N'FK');
    THROW 51999,N'FK: se aceptó un laboratorio inexistente.',1;
END TRY BEGIN CATCH IF ERROR_NUMBER()<>547 THROW; END CATCH;
BEGIN TRY
    INSERT dbo.Equipo(id_laboratorio,id_categoria,codigo_inventario,numero_serie,marca,modelo)
    SELECT @lab,@cat,codigo_inventario,N'UQ-S-'+@tag,N'Prueba',N'UQ' FROM dbo.Equipo WHERE id_equipo=@e1;
    THROW 51999,N'UNIQUE: se aceptó un código duplicado.',1;
END TRY BEGIN CATCH IF ERROR_NUMBER() NOT IN(2601,2627) THROW; END CATCH;
BEGIN TRY
    INSERT dbo.Laboratorio(nombre,edificio,capacidad) VALUES(N'CAP-'+@tag,N'Prueba',-1);
    THROW 51999,N'CHECK: se aceptó capacidad negativa.',1;
END TRY BEGIN CATCH IF ERROR_NUMBER()<>547 THROW; END CATCH;
BEGIN TRY
    INSERT dbo.Laboratorio(nombre,edificio,capacidad,estado) VALUES(N'EST-'+@tag,N'Prueba',10,N'Inválido');
    THROW 51999,N'IN: se aceptó un estado fuera del dominio.',1;
END TRY BEGIN CATCH IF ERROR_NUMBER()<>547 THROW; END CATCH;
BEGIN TRY
    INSERT dbo.UsuarioSistema(id_rol,nombre_completo,correo,matricula_clave,departamento,password_hash)
    VALUES(4,N'Prueba',N'correo-invalido',N'MAIL-'+@tag,N'Sistemas',@hash);
    THROW 51999,N'LIKE: se aceptó un correo sin estructura mínima.',1;
END TRY BEGIN CATCH IF ERROR_NUMBER()<>547 THROW; END CATCH;
INSERT dbo.Laboratorio(nombre,edificio,capacidad) VALUES(N'DEF-'+@tag,N'Prueba',1);
IF NOT EXISTS(SELECT 1 FROM dbo.Laboratorio WHERE nombre=N'DEF-'+@tag AND estado=N'Operativo') THROW 51999,N'DEFAULT no aplicado.',1;
SET @ok+=7;
/* Ocupación y rollback: ningún alta parcial tras rechazar capacidad o nombre único. */
SET @codigo=N'T-'+@tag+N'-3'; SET @serie=N'S-'+@tag+N'-3';
BEGIN TRY
    EXEC api.usp_GuardarEquipo @admin,@lab,@cat,@codigo,@serie,N'Dell',N'Prueba',N'Disponible',@e3 OUTPUT;
    THROW 51999,N'Capacidad: se admitió un tercer equipo.',1;
END TRY BEGIN CATCH IF ERROR_NUMBER()<>51004 THROW; END CATCH;
IF (SELECT COUNT(*) FROM dbo.Equipo WHERE id_laboratorio=@lab)<>2 THROW 51999,N'Quedó un alta parcial.',1;
BEGIN TRY
    SET @nombre=N'TEST-LAB-'+@tag;
    EXEC api.usp_GuardarLaboratorio @admin,@nombre,N'Prueba',1,N'Operativo',@lab OUTPUT;
    THROW 51999,N'Se redujo capacidad por debajo de ocupación.',1;
END TRY BEGIN CATCH IF ERROR_NUMBER()<>51004 THROW; END CATCH;
SET @ok+=2;
DECLARE @docente uniqueidentifier,@correo nvarchar(100)=N't-'+@tag+N'@sglc.example',@matricula nvarchar(20)=N'D-'+@tag;
EXEC api.usp_GuardarUsuario @admin,N'Docente de prueba',@correo,@matricula,N'Sistemas',3,1,@hash,@docente OUTPUT;
DECLARE @nueva uniqueidentifier,@publica nvarchar(100)=N'p-'+@tag+N'@sglc.example',@clave nvarchar(20)=N'P-'+@tag;
EXEC api.usp_RegistrarCuenta N'Cuenta pública',@publica,@clave,N'Sistemas',4,@hash,@nueva OUTPUT;
IF NOT EXISTS(SELECT 1 FROM dbo.UsuarioSistema WHERE id_usuario=@nueva AND activo=0 AND id_rol=4) THROW 51999,N'El registro debe quedar pendiente.',1;
BEGIN TRY
    EXEC api.usp_RegistrarCuenta N'Escalada',@publica,@clave,N'Sistemas',1,@hash,@nueva OUTPUT;
    THROW 51999,N'El registro público aceptó Responsable.',1;
END TRY BEGIN CATCH IF ERROR_NUMBER()<>51002 THROW; END CATCH;
SET @ok+=2;
/* Flujo integrado: incidencia -> bloqueo -> intervención -> cierre. */
DECLARE @inc uniqueidentifier,@m uniqueidentifier;
EXEC api.usp_ReportarIncidencia @docente,@e1,N'Falla reproducible de prueba',N'Alta',@inc OUTPUT;
IF NOT EXISTS(SELECT 1 FROM dbo.Equipo WHERE id_equipo=@e1 AND estado=N'Fuera de servicio') THROW 51999,N'El INSERT no bloqueó el equipo.',1;
BEGIN TRY
    DECLARE @duplicada uniqueidentifier;
    EXEC api.usp_ReportarIncidencia @docente,@e1,N'Otra falla',N'Media',@duplicada OUTPUT;
    THROW 51999,N'Se aceptaron dos incidencias abiertas.',1;
END TRY BEGIN CATCH IF ERROR_NUMBER()<>51006 THROW; END CATCH;
BEGIN TRY
    EXEC api.usp_IniciarMantenimiento @admin,@e2,N'Correctivo',N'Diagnóstico',N'Acciones',@inc,@m OUTPUT;
    THROW 51999,N'Se vinculó una incidencia de otro equipo.',1;
END TRY BEGIN CATCH IF ERROR_NUMBER()<>51006 THROW; END CATCH;
EXEC api.usp_IniciarMantenimiento @admin,@e1,N'Correctivo',N'Diagnóstico',N'Acciones iniciales',@inc,@m OUTPUT;
IF NOT EXISTS(SELECT 1 FROM dbo.Equipo WHERE id_equipo=@e1 AND estado=N'En mantenimiento') THROW 51999,N'No inició el mantenimiento.',1;
BEGIN TRY
    DECLARE @otro uniqueidentifier;
    EXEC api.usp_IniciarMantenimiento @admin,@e1,N'Preventivo',N'Diagnóstico',N'Acciones',NULL,@otro OUTPUT;
    THROW 51999,N'Se aceptaron dos mantenimientos activos.',1;
END TRY BEGIN CATCH IF ERROR_NUMBER()<>51006 THROW; END CATCH;
SET @ok+=5;
/* Error real después del UPDATE de mantenimiento: no hay parámetro de simulación en la API. */
DECLARE @trigger sysname=N'tr_TestRollback_'+@tag;
DECLARE @ddl nvarchar(max)=N'CREATE TRIGGER dbo.'+QUOTENAME(@trigger)+N' ON dbo.Mantenimiento AFTER UPDATE AS BEGIN SET NOCOUNT ON; IF EXISTS(SELECT 1 FROM inserted WHERE id_mantenimiento='''+CONVERT(nvarchar(36),@m)+N''' AND fecha_fin IS NOT NULL) THROW 51998,N''Falla controlada de prueba'',1; END;';
DECLARE @eventosAntes bigint=(SELECT COUNT_BIG(*) FROM dbo.BitacoraAuditoria WHERE id_registro=@e1);
EXEC sys.sp_executesql @ddl;
BEGIN TRY
    BEGIN TRY
        EXEC api.usp_FinalizarMantenimiento @admin,@m,N'Acciones que deben revertirse',N'Disponible';
        THROW 51999,N'No se produjo la falla controlada.',1;
    END TRY BEGIN CATCH IF ERROR_NUMBER()<>51998 THROW; END CATCH;
    IF NOT EXISTS(SELECT 1 FROM dbo.Mantenimiento WHERE id_mantenimiento=@m AND fecha_fin IS NULL AND acciones=N'Acciones iniciales')
        THROW 51999,N'ROLLBACK: se conservó un cambio parcial de mantenimiento.',1;
    IF NOT EXISTS(SELECT 1 FROM dbo.Incidencia WHERE id_incidencia=@inc AND estado=N'En revisión' AND fecha_cierre IS NULL)
        THROW 51999,N'ROLLBACK: incidencia inconsistente.',1;
    IF NOT EXISTS(SELECT 1 FROM dbo.Equipo WHERE id_equipo=@e1 AND estado=N'En mantenimiento')
        THROW 51999,N'ROLLBACK: equipo inconsistente.',1;
    IF (SELECT COUNT_BIG(*) FROM dbo.BitacoraAuditoria WHERE id_registro=@e1)<>@eventosAntes THROW 51999,N'ROLLBACK: auditoría parcial.',1;
    SET @ddl=N'DROP TRIGGER dbo.'+QUOTENAME(@trigger)+N';'; EXEC sys.sp_executesql @ddl;
END TRY
BEGIN CATCH
    SET @ddl=N'DROP TRIGGER IF EXISTS dbo.'+QUOTENAME(@trigger)+N';'; EXEC sys.sp_executesql @ddl;
    THROW;
END CATCH;
EXEC api.usp_FinalizarMantenimiento @admin,@m,N'Reparación y pruebas completas',N'Disponible';
IF NOT EXISTS(SELECT 1 FROM dbo.Mantenimiento WHERE id_mantenimiento=@m AND fecha_fin IS NOT NULL AND estado_final=N'Disponible')
    THROW 51999,N'No se confirmó el cierre.',1;
IF NOT EXISTS(SELECT 1 FROM dbo.Equipo WHERE id_equipo=@e1 AND estado=N'Disponible') OR NOT EXISTS(SELECT 1 FROM dbo.Incidencia WHERE id_incidencia=@inc AND estado=N'Resuelta')
    THROW 51999,N'El cierre no sincronizó equipo e incidencia.',1;
BEGIN TRY
    EXEC api.usp_FinalizarMantenimiento @admin,@m,N'Cierre repetido',N'Fuera de servicio';
    THROW 51999,N'Se reescribió un mantenimiento cerrado.',1;
END TRY BEGIN CATCH IF ERROR_NUMBER()<>51006 THROW; END CATCH;
SET @ok+=3;
/* Control optimista opcional: se rechaza una versión antigua cuando se suministra. */
DECLARE @version binary(8)=(SELECT version FROM dbo.Equipo WHERE id_equipo=@e1);
SELECT @codigo=codigo_inventario,@serie=numero_serie FROM dbo.Equipo WHERE id_equipo=@e1;
EXEC api.usp_GuardarEquipo @admin,@lab,@cat,@codigo,@serie,N'HP',N'Actualizado',N'Disponible',@e1 OUTPUT,@version;
BEGIN TRY
    EXEC api.usp_GuardarEquipo @admin,@lab,@cat,@codigo,@serie,N'Dell',N'Obsoleto',N'Disponible',@e1 OUTPUT,@version;
    THROW 51999,N'Se aceptó una versión obsoleta.',1;
END TRY BEGIN CATCH IF ERROR_NUMBER()<>51008 THROW; END CATCH;
SET @ok+=1;
/* Tres triggers y eventos múltiples: dos filas por sentencia. */
DECLARE @bulkLab uniqueidentifier,@b1 uniqueidentifier,@b2 uniqueidentifier;
SET @nombre=N'BULK-'+@tag;
EXEC api.usp_GuardarLaboratorio @admin,@nombre,N'Prueba multirow',10,N'Operativo',@bulkLab OUTPUT;
SET @codigo=N'B1-'+@tag; SET @serie=N'BS1-'+@tag;
EXEC api.usp_GuardarEquipo @admin,@bulkLab,@cat,@codigo,@serie,N'Dell',N'Bulk',N'Disponible',@b1 OUTPUT;
SET @codigo=N'B2-'+@tag; SET @serie=N'BS2-'+@tag;
EXEC api.usp_GuardarEquipo @admin,@bulkLab,@cat,@codigo,@serie,N'Dell',N'Bulk',N'Disponible',@b2 OUTPUT;
INSERT dbo.Incidencia(id_equipo,id_reporta,descripcion) VALUES(@b1,@docente,N'Bulk 1'),(@b2,@docente,N'Bulk 2');
IF (SELECT COUNT(*) FROM dbo.Equipo WHERE id_equipo IN(@b1,@b2) AND estado=N'Fuera de servicio')<>2 THROW 51999,N'Trigger INSERT no procesó ambas filas.',1;
IF (SELECT COUNT(*) FROM dbo.BitacoraAuditoria WHERE id_registro IN(@b1,@b2) AND accion=N'Reporte de incidencia')<>2 THROW 51999,N'Falta auditoría de INSERT múltiple.',1;
SET @eventosAntes=(SELECT COUNT_BIG(*) FROM dbo.BitacoraAuditoria WHERE id_registro IN(@b1,@b2) AND operacion='UPDATE');
UPDATE dbo.Equipo SET marca=N'HP' WHERE id_equipo IN(@b1,@b2);
IF (SELECT COUNT_BIG(*) FROM dbo.BitacoraAuditoria WHERE id_registro IN(@b1,@b2) AND operacion='UPDATE')<>@eventosAntes+2 THROW 51999,N'Trigger UPDATE no procesó ambas filas.',1;
DECLARE @s1 uniqueidentifier=NEWID(),@s2 uniqueidentifier=NEWID();
INSERT dbo.Sesion(id_sesion,id_usuario,token_hash,creada_en,expira_en)
VALUES(@s1,@docente,HASHBYTES('SHA2_256',CONVERT(varchar(36),@s1)),DATEADD(day,-2,SYSUTCDATETIME()),DATEADD(day,-1,SYSUTCDATETIME())),
      (@s2,@docente,HASHBYTES('SHA2_256',CONVERT(varchar(36),@s2)),DATEADD(day,-2,SYSUTCDATETIME()),DATEADD(day,-1,SYSUTCDATETIME()));
DELETE FROM dbo.Sesion WHERE id_sesion IN(@s1,@s2);
IF (SELECT COUNT(*) FROM dbo.BitacoraAuditoria WHERE id_registro IN(@s1,@s2) AND operacion='DELETE')<>2 THROW 51999,N'Trigger DELETE no procesó ambas filas.',1;
SET @ok+=3;
IF @@TRANCOUNT<>0 OR SESSION_CONTEXT(N'actor_id') IS NOT NULL THROW 51999,N'La conexión conservó una transacción o identidad residual.',1;
SELECT @ok AS comprobaciones_correctas,N'PASS: restricciones, capacidad, roles, rollback, estados, versiones y triggers multirow' AS resultado;
GO
