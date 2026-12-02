USE [$(DatabaseName)];
GO
CREATE OR ALTER VIEW api.vw_Usuarios AS
SELECT u.id_usuario AS id, u.nombre_completo AS name, u.correo AS email,
       u.matricula_clave AS identifier, u.departamento AS department,
       r.nombre AS role, u.activo AS active, CONVERT(varchar(18),u.version,1) AS version
FROM dbo.UsuarioSistema AS u JOIN dbo.Rol AS r ON r.id_rol=u.id_rol;
GO
CREATE OR ALTER VIEW api.vw_Laboratorios AS
SELECT id_laboratorio AS id,nombre AS name,edificio AS building,capacidad AS capacity,
       estado AS state,CONVERT(varchar(18),version,1) AS version FROM dbo.Laboratorio;
GO
CREATE OR ALTER VIEW api.vw_Categorias AS
SELECT id_categoria AS id,nombre AS name,descripcion AS description,
       CONVERT(varchar(18),version,1) AS version FROM dbo.CategoriaEquipo;
GO
CREATE OR ALTER VIEW api.vw_Equipos AS
SELECT id_equipo AS id,codigo_inventario AS code,numero_serie AS serial,marca AS brand,
       modelo AS model,id_laboratorio AS labId,id_categoria AS categoryId,estado AS state,
       fecha_alta AS createdAt,CONVERT(varchar(18),version,1) AS version FROM dbo.Equipo;
GO
CREATE OR ALTER VIEW api.vw_Incidencias AS
SELECT id_incidencia AS id,folio,id_equipo AS equipmentId,id_reporta AS reporterId,
       descripcion AS description,prioridad AS priority,estado AS state,
       fecha_reporte AS createdAt,CONVERT(varchar(18),version,1) AS version FROM dbo.Incidencia;
GO
CREATE OR ALTER VIEW api.vw_Mantenimientos AS
SELECT id_mantenimiento AS id,id_equipo AS equipmentId,id_incidencia AS incidentId,
       id_encargado AS ownerId,tipo AS type,diagnostico AS diagnosis,acciones AS actions,
       fecha_inicio AS startedAt,fecha_fin AS finishedAt,estado_final AS result,
       CONVERT(varchar(18),version,1) AS version FROM dbo.Mantenimiento;
GO
CREATE OR ALTER VIEW api.vw_Auditoria AS
SELECT CONVERT(varchar(20),id_bitacora) AS id,id_actor AS actorId,accion AS action,
       entidad AS entity,id_registro AS entityId,detalle AS detail,fecha_hora AS createdAt
FROM dbo.BitacoraAuditoria;
GO
CREATE OR ALTER VIEW reportes.vw_Inventario AS
SELECT e.id_equipo,e.codigo_inventario,e.numero_serie,e.marca,e.modelo,e.estado,e.fecha_alta,
       l.id_laboratorio,l.nombre AS laboratorio,l.edificio,c.nombre AS categoria
FROM dbo.Equipo AS e
JOIN dbo.Laboratorio AS l ON l.id_laboratorio=e.id_laboratorio
JOIN dbo.CategoriaEquipo AS c ON c.id_categoria=e.id_categoria;
GO
CREATE OR ALTER VIEW reportes.vw_Disponibilidad AS
SELECT l.id_laboratorio,l.nombre AS laboratorio,l.estado AS estado_laboratorio,l.capacidad,
       COUNT(e.id_equipo) AS equipos,
       SUM(CASE WHEN e.estado=N'Disponible' THEN 1 ELSE 0 END) AS disponibles,
       SUM(CASE WHEN e.estado=N'En mantenimiento' THEN 1 ELSE 0 END) AS en_mantenimiento,
       SUM(CASE WHEN e.estado=N'Fuera de servicio' THEN 1 ELSE 0 END) AS fuera_de_servicio
FROM dbo.Laboratorio AS l LEFT JOIN dbo.Equipo AS e ON e.id_laboratorio=l.id_laboratorio
GROUP BY l.id_laboratorio,l.nombre,l.estado,l.capacidad;
GO
/* Se agregan incidencias y mantenimientos por separado para no multiplicar los conteos. */
CREATE OR ALTER VIEW reportes.vw_FallasRecurrentes AS
WITH fallas AS (
    SELECT id_equipo,COUNT(*) AS incidencias,MAX(fecha_reporte) AS ultima_falla
    FROM dbo.Incidencia GROUP BY id_equipo
), trabajos AS (
    SELECT id_equipo,COUNT(*) AS mantenimientos,
           SUM(CASE WHEN fecha_fin IS NULL THEN 1 ELSE 0 END) AS en_curso
    FROM dbo.Mantenimiento GROUP BY id_equipo
)
SELECT e.id_equipo,e.codigo_inventario,l.nombre AS laboratorio,e.estado,
       ISNULL(f.incidencias,0) AS incidencias,ISNULL(t.mantenimientos,0) AS mantenimientos,
       ISNULL(t.en_curso,0) AS en_curso,f.ultima_falla
FROM dbo.Equipo AS e JOIN dbo.Laboratorio AS l ON l.id_laboratorio=e.id_laboratorio
LEFT JOIN fallas AS f ON f.id_equipo=e.id_equipo
LEFT JOIN trabajos AS t ON t.id_equipo=e.id_equipo;
GO
