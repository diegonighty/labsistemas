/* SQL Server 2022+. Variables suministradas por tools/db.mjs, no por el cliente web. */
USE [master];
GO
SET NOCOUNT ON;
IF N'$(DatabaseName)' NOT IN (N'SGLC_ITPN', N'SGLC_ITPN_Pruebas')
    THROW 51000, N'Nombre de base no permitido por el instalador.', 1;
IF CONVERT(int, SERVERPROPERTY('ProductMajorVersion')) < 16
    THROW 51000, N'Se necesita SQL Server 2022 o posterior.', 1;
IF DB_ID(N'$(DatabaseName)') IS NULL
BEGIN
    EXEC(N'CREATE DATABASE [$(DatabaseName)] COLLATE Latin1_General_100_CI_AI_SC;');
    EXEC(N'ALTER DATABASE [$(DatabaseName)] SET COMPATIBILITY_LEVEL = 160;');
    EXEC(N'ALTER DATABASE [$(DatabaseName)] SET READ_COMMITTED_SNAPSHOT ON;');
    EXEC(N'ALTER DATABASE [$(DatabaseName)] SET ALLOW_SNAPSHOT_ISOLATION ON;');
END;
GO
USE [$(DatabaseName)];
GO
IF OBJECT_ID(N'dbo.SchemaVersion', N'U') IS NULL
   AND EXISTS (SELECT 1 FROM sys.tables WHERE is_ms_shipped = 0)
    THROW 51000, N'La base contiene otro esquema. El instalador no sobrescribe bases existentes.', 1;
IF EXISTS (SELECT 1 FROM sys.databases WHERE database_id=DB_ID()
           AND (is_read_committed_snapshot_on=0 OR snapshot_isolation_state<>1))
    THROW 51000,N'La base existente necesita READ_COMMITTED_SNAPSHOT y ALLOW_SNAPSHOT_ISOLATION; revise las opciones con el DBA.',1;
IF CONVERT(nvarchar(128),DATABASEPROPERTYEX(DB_NAME(),'Collation'))<>N'Latin1_General_100_CI_AI_SC'
    THROW 51000,N'La base existente tiene otra intercalación; requiere migración explícita.',1;
DECLARE @rc int;
EXEC @rc = sys.sp_getapplock @Resource=N'SGLC:instalacion', @LockMode='Exclusive',
    @LockOwner='Session', @LockTimeout=10000;
IF @rc < 0 THROW 51010, N'Otra instalación está en curso.', 1;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET NUMERIC_ROUNDABORT OFF;
GO
