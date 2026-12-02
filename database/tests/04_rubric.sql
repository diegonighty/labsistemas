USE [$(DatabaseName)];
GO
SET NOCOUNT ON;
/* Metadatos verificables para capturas en SSMS; no equivale a una calificación docente. */
SELECT t.name AS tabla,c.name AS campo,ty.name AS tipo,c.max_length,c.is_nullable,
       dc.definition AS valor_default
FROM sys.tables AS t JOIN sys.columns AS c ON c.object_id=t.object_id
JOIN sys.types AS ty ON ty.user_type_id=c.user_type_id
LEFT JOIN sys.default_constraints AS dc ON dc.object_id=c.default_object_id
WHERE t.is_ms_shipped=0 ORDER BY t.name,c.column_id;
SELECT name AS restriccion,type_desc FROM sys.objects
WHERE type IN('PK','F','UQ','C','D') ORDER BY type_desc,name;
SELECT name AS comprobacion,definition FROM sys.check_constraints ORDER BY name;
SELECT OBJECT_NAME(object_id) AS tabla,name AS indice,filter_definition FROM sys.indexes WHERE is_unique=1 AND has_filter=1;
SELECT s.name AS esquema,p.name AS procedimiento,m.definition
FROM sys.procedures AS p JOIN sys.schemas AS s ON s.schema_id=p.schema_id
JOIN sys.sql_modules AS m ON m.object_id=p.object_id WHERE s.name=N'api' ORDER BY p.name;
SELECT t.name AS disparador,e.type_desc AS evento,t.is_disabled
FROM sys.triggers AS t JOIN sys.trigger_events AS e ON e.object_id=t.object_id
WHERE t.is_ms_shipped=0 ORDER BY t.name,e.type_desc;
SELECT r.name AS rol,u.name AS usuario
FROM sys.database_role_members AS m JOIN sys.database_principals AS r ON r.principal_id=m.role_principal_id
JOIN sys.database_principals AS u ON u.principal_id=m.member_principal_id WHERE r.name LIKE N'sglc[_]%';
SELECT USER_NAME(grantee_principal_id) AS principal,state_desc,permission_name,class_desc,
       CASE class WHEN 1 THEN OBJECT_SCHEMA_NAME(major_id) WHEN 3 THEN SCHEMA_NAME(major_id) END AS esquema,
       CASE WHEN class=1 THEN OBJECT_NAME(major_id) END AS objeto
FROM sys.database_permissions WHERE USER_NAME(grantee_principal_id) LIKE N'sglc[_]%' ORDER BY principal,state_desc,permission_name;
SELECT name,type_desc,is_disabled FROM master.sys.server_principals WHERE name IN(N'sglc_itpn_api',N'sglc_itpn_reportes',N'sglc_itpn_soporte');
IF (SELECT COUNT(*) FROM sys.triggers WHERE name IN(N'tr_Incidencia_AI',N'tr_Equipo_AU',N'tr_Sesion_AD') AND is_disabled=0)<>3
    THROW 51999,N'Faltan disparadores habilitados.',1;
IF (SELECT COUNT(*) FROM sys.procedures WHERE schema_id=SCHEMA_ID(N'api'))<3 THROW 51999,N'Faltan procedimientos.',1;
PRINT N'PASS: objetos y evidencia de la rúbrica disponibles.';
GO
