USE [$(DatabaseName)];
GO
IF DB_NAME()<>N'SGLC_ITPN_Pruebas' THROW 51999,N'Ejecute permisos únicamente en la base de pruebas.',1;
SET NOCOUNT ON;
EXECUTE AS USER=N'sglc_itpn_reportes';
BEGIN TRY
    SELECT TOP(1) * FROM reportes.vw_Disponibilidad;
    IF HAS_PERMS_BY_NAME(N'api.usp_GuardarEquipo',N'OBJECT',N'EXECUTE')<>0 THROW 51999,N'Reportes puede escribir.',1;
    BEGIN TRY
        SELECT TOP(0) password_hash FROM dbo.UsuarioSistema;
        THROW 51999,N'Reportes puede consultar hashes.',1;
    END TRY BEGIN CATCH IF ERROR_NUMBER()<>229 THROW; END CATCH;
    BEGIN TRY
        DELETE dbo.BitacoraAuditoria WHERE 1=0;
        THROW 51999,N'Reportes puede borrar auditoría.',1;
    END TRY BEGIN CATCH IF ERROR_NUMBER()<>229 THROW; END CATCH;
    REVERT;
END TRY BEGIN CATCH REVERT; THROW; END CATCH;
EXECUTE AS USER=N'sglc_itpn_soporte';
BEGIN TRY
    SELECT TOP(1) * FROM reportes.vw_Inventario;
    IF HAS_PERMS_BY_NAME(N'api.usp_IniciarMantenimiento',N'OBJECT',N'EXECUTE')<>1 THROW 51999,N'Falta permiso de mantenimiento.',1;
    IF HAS_PERMS_BY_NAME(N'api.usp_GuardarUsuario',N'OBJECT',N'EXECUTE')<>0 THROW 51999,N'Soporte puede administrar cuentas.',1;
    BEGIN TRY
        UPDATE dbo.Equipo SET marca=marca WHERE 1=0;
        THROW 51999,N'Soporte tiene DML directo.',1;
    END TRY BEGIN CATCH IF ERROR_NUMBER()<>229 THROW; END CATCH;
    REVERT;
END TRY BEGIN CATCH REVERT; THROW; END CATCH;
DECLARE @admin uniqueidentifier=(SELECT id_usuario FROM dbo.UsuarioSistema WHERE matricula_clave=N'RESP-ADMIN');
EXECUTE AS USER=N'sglc_itpn_api';
BEGIN TRY
    /* Prueba real de la cadena de propiedad: EXECUTE funciona pese al DENY SELECT de dbo. */
    EXEC api.usp_ConsultarEquipos @ActorId=@admin,@Busqueda=N'TEST-';
    IF HAS_PERMS_BY_NAME(N'api.usp_GuardarEquipo',N'OBJECT',N'EXECUTE')<>1 THROW 51999,N'Falta EXECUTE para la API.',1;
    BEGIN TRY
        SELECT TOP(0) * FROM dbo.Sesion;
        THROW 51999,N'API tiene lectura directa de sesiones.',1;
    END TRY BEGIN CATCH IF ERROR_NUMBER()<>229 THROW; END CATCH;
    BEGIN TRY
        UPDATE dbo.BitacoraAuditoria SET detalle=detalle WHERE 1=0;
        THROW 51999,N'API puede reescribir auditoría.',1;
    END TRY BEGIN CATCH IF ERROR_NUMBER()<>229 THROW; END CATCH;
    REVERT;
END TRY BEGIN CATCH REVERT; THROW; END CATCH;
PRINT N'PASS: tres usuarios, permisos concedidos y denegaciones efectivas.';
GO
