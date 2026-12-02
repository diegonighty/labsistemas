/* Solo el instalador/DBA ejecuta este archivo. No se guardan contraseñas en el repositorio.
   Los valores hexadecimales son generados por tools/db.mjs y se reciben por entorno. */
USE [master];
GO
DECLARE @api nvarchar(128)=CONVERT(nvarchar(128),0x$(ApiPasswordHex));
DECLARE @lectura nvarchar(128)=CONVERT(nvarchar(128),0x$(ReportPasswordHex));
DECLARE @soporte nvarchar(128)=CONVERT(nvarchar(128),0x$(SupportPasswordHex));
IF LEN(@api)<16 OR LEN(@lectura)<16 OR LEN(@soporte)<16 THROW 51007,N'Las contraseñas técnicas necesitan al menos 16 caracteres.',1;
DECLARE @sql nvarchar(max);
IF SUSER_ID(N'sglc_itpn_api') IS NULL
BEGIN
    SET @sql=N'CREATE LOGIN [sglc_itpn_api] WITH PASSWORD='+QUOTENAME(@api,'''')+N',CHECK_POLICY=ON,CHECK_EXPIRATION=OFF,DEFAULT_DATABASE=[master];';
    EXEC sys.sp_executesql @sql;
END;
IF SUSER_ID(N'sglc_itpn_reportes') IS NULL
BEGIN
    SET @sql=N'CREATE LOGIN [sglc_itpn_reportes] WITH PASSWORD='+QUOTENAME(@lectura,'''')+N',CHECK_POLICY=ON,CHECK_EXPIRATION=OFF,DEFAULT_DATABASE=[master];';
    EXEC sys.sp_executesql @sql;
END;
IF SUSER_ID(N'sglc_itpn_soporte') IS NULL
BEGIN
    SET @sql=N'CREATE LOGIN [sglc_itpn_soporte] WITH PASSWORD='+QUOTENAME(@soporte,'''')+N',CHECK_POLICY=ON,CHECK_EXPIRATION=OFF,DEFAULT_DATABASE=[master];';
    EXEC sys.sp_executesql @sql;
END;
IF EXISTS(SELECT 1 FROM sys.server_principals WHERE name IN(N'sglc_itpn_api',N'sglc_itpn_reportes',N'sglc_itpn_soporte') AND type<>'S')
    THROW 51000,N'Existe un principal de otro tipo con un nombre reservado para SGLC.',1;
IF EXISTS(SELECT 1 FROM sys.server_role_members AS m JOIN sys.server_principals AS u ON u.principal_id=m.member_principal_id
          WHERE u.name IN(N'sglc_itpn_api',N'sglc_itpn_reportes',N'sglc_itpn_soporte'))
    THROW 51000,N'Un login técnico ya pertenece a un rol de servidor; revise sus privilegios con el DBA.',1;
/* Reinstalar no cambia contraseñas, habilitación ni permisos globales de logins existentes. */
GO
USE [$(DatabaseName)];
GO
IF DATABASE_PRINCIPAL_ID(N'sglc_api_role') IS NULL CREATE ROLE sglc_api_role AUTHORIZATION dbo;
IF DATABASE_PRINCIPAL_ID(N'sglc_report_role') IS NULL CREATE ROLE sglc_report_role AUTHORIZATION dbo;
IF DATABASE_PRINCIPAL_ID(N'sglc_support_role') IS NULL CREATE ROLE sglc_support_role AUTHORIZATION dbo;
IF DATABASE_PRINCIPAL_ID(N'sglc_itpn_api') IS NULL CREATE USER sglc_itpn_api FOR LOGIN sglc_itpn_api;
IF DATABASE_PRINCIPAL_ID(N'sglc_itpn_reportes') IS NULL CREATE USER sglc_itpn_reportes FOR LOGIN sglc_itpn_reportes;
IF DATABASE_PRINCIPAL_ID(N'sglc_itpn_soporte') IS NULL CREATE USER sglc_itpn_soporte FOR LOGIN sglc_itpn_soporte;
IF EXISTS(SELECT 1 FROM sys.database_principals WHERE name IN(N'sglc_itpn_api',N'sglc_itpn_reportes',N'sglc_itpn_soporte') AND (type<>'S' OR sid<>SUSER_SID(name)))
    THROW 51000,N'Un usuario reservado apunta a otro login; requiere revisión del DBA.',1;
IF EXISTS(SELECT 1 FROM sys.database_role_members AS m JOIN sys.database_principals AS r ON r.principal_id=m.role_principal_id
          JOIN sys.database_principals AS u ON u.principal_id=m.member_principal_id
          WHERE u.name IN(N'sglc_itpn_api',N'sglc_itpn_reportes',N'sglc_itpn_soporte') AND r.is_fixed_role=1)
    THROW 51000,N'Un usuario técnico pertenece a un rol fijo; quite ese privilegio antes de instalar.',1;
IF IS_ROLEMEMBER(N'sglc_api_role',N'sglc_itpn_api')<>1 ALTER ROLE sglc_api_role ADD MEMBER sglc_itpn_api;
IF IS_ROLEMEMBER(N'sglc_report_role',N'sglc_itpn_reportes')<>1 ALTER ROLE sglc_report_role ADD MEMBER sglc_itpn_reportes;
IF IS_ROLEMEMBER(N'sglc_support_role',N'sglc_itpn_soporte')<>1 ALTER ROLE sglc_support_role ADD MEMBER sglc_itpn_soporte;
GRANT CONNECT TO sglc_api_role,sglc_report_role,sglc_support_role;
DENY SELECT,INSERT,UPDATE,DELETE ON SCHEMA::dbo TO sglc_api_role,sglc_report_role,sglc_support_role;
DENY ALTER ANY USER,ALTER ANY ROLE,CREATE TABLE,CREATE PROCEDURE,CREATE VIEW TO sglc_api_role,sglc_report_role,sglc_support_role;
DENY UPDATE,DELETE ON OBJECT::dbo.BitacoraAuditoria TO sglc_api_role,sglc_report_role,sglc_support_role;
/* Cadena de propiedad dbo: los módulos estáticos autorizados acceden a las tablas, el usuario no. */
GRANT EXECUTE ON OBJECT::api.usp_GuardarLaboratorio TO sglc_api_role;
GRANT EXECUTE ON OBJECT::api.usp_GuardarCategoria TO sglc_api_role;
GRANT EXECUTE ON OBJECT::api.usp_GuardarEquipo TO sglc_api_role;
GRANT EXECUTE ON OBJECT::api.usp_ReportarIncidencia TO sglc_api_role;
GRANT EXECUTE ON OBJECT::api.usp_RevisarIncidencia TO sglc_api_role;
GRANT EXECUTE ON OBJECT::api.usp_IniciarMantenimiento TO sglc_api_role,sglc_support_role;
GRANT EXECUTE ON OBJECT::api.usp_ActualizarMantenimiento TO sglc_api_role,sglc_support_role;
GRANT EXECUTE ON OBJECT::api.usp_FinalizarMantenimiento TO sglc_api_role,sglc_support_role;
GRANT EXECUTE ON OBJECT::api.usp_GuardarUsuario TO sglc_api_role;
GRANT EXECUTE ON OBJECT::api.usp_RegistrarCuenta TO sglc_api_role;
GRANT EXECUTE ON OBJECT::api.usp_ActualizarPerfil TO sglc_api_role;
GRANT EXECUTE ON OBJECT::api.usp_CambiarHash TO sglc_api_role;
GRANT EXECUTE ON OBJECT::api.usp_CrearSesion TO sglc_api_role;
GRANT EXECUTE ON OBJECT::api.usp_RevocarSesion TO sglc_api_role;
GRANT EXECUTE ON OBJECT::api.usp_DepurarSesiones TO sglc_api_role;
GRANT EXECUTE ON OBJECT::api.usp_ObtenerCredencial TO sglc_api_role;
GRANT EXECUTE ON OBJECT::api.usp_ResolverSesion TO sglc_api_role;
GRANT EXECUTE ON OBJECT::api.usp_ObtenerWorkspace TO sglc_api_role;
GRANT EXECUTE ON OBJECT::api.usp_ConsultarEquipos TO sglc_api_role;
GRANT EXECUTE ON OBJECT::api.usp_BuscarEquipo TO sglc_api_role;
GRANT SELECT ON SCHEMA::reportes TO sglc_report_role,sglc_support_role;
GRANT SELECT ON OBJECT::api.vw_Auditoria TO sglc_report_role;
GRANT SELECT ON OBJECT::api.vw_Usuarios TO sglc_report_role;
DENY EXECUTE ON OBJECT::api.usp_ObtenerCredencial TO sglc_report_role,sglc_support_role;
GO
