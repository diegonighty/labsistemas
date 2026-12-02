USE [$(DatabaseName)];
GO
/* 1. JOIN + LIKE + IN + AS + ORDER BY: inventario operativo por ubicación y categoría. */
DECLARE @Busqueda nvarchar(100)=N'ITPN';
SELECT e.codigo_inventario AS codigo,e.marca,e.modelo,l.nombre AS laboratorio,c.nombre AS categoria,e.estado
FROM dbo.Equipo AS e JOIN dbo.Laboratorio AS l ON l.id_laboratorio=e.id_laboratorio
JOIN dbo.CategoriaEquipo AS c ON c.id_categoria=e.id_categoria
WHERE e.codigo_inventario LIKE N'%'+@Busqueda+N'%' AND e.estado IN(N'Disponible',N'En mantenimiento')
ORDER BY l.nombre,c.nombre,e.codigo_inventario;
/* 2. GROUP BY + COUNT() + AS + VIEW: incluye laboratorios con cero equipos. */
SELECT laboratorio,capacidad,equipos,disponibles,en_mantenimiento,fuera_de_servicio
FROM reportes.vw_Disponibilidad ORDER BY laboratorio;
SELECT l.nombre AS laboratorio,COUNT(e.id_equipo) AS cantidad_equipos
FROM dbo.Laboratorio AS l LEFT JOIN dbo.Equipo AS e ON e.id_laboratorio=l.id_laboratorio
GROUP BY l.nombre ORDER BY cantidad_equipos DESC,l.nombre;
/* 3. BETWEEN: intervalo de fechas UTC inclusivo, sin perder el último día. */
DECLARE @Desde date=CONVERT(date,DATEADD(day,-30,SYSUTCDATETIME()));
DECLARE @Hasta date=CONVERT(date,SYSUTCDATETIME());
SELECT i.folio,e.codigo_inventario,i.descripcion,i.prioridad,i.estado,i.fecha_reporte
FROM dbo.Incidencia AS i JOIN dbo.Equipo AS e ON e.id_equipo=i.id_equipo
WHERE CONVERT(date,i.fecha_reporte) BETWEEN @Desde AND @Hasta
ORDER BY i.fecha_reporte DESC,i.numero DESC;
/* En la API se prefiere un intervalo semiabierto sargable sobre el índice de fechas. */
SELECT i.folio,i.fecha_reporte FROM dbo.Incidencia AS i
WHERE i.fecha_reporte>=@Desde AND i.fecha_reporte<DATEADD(day,1,@Hasta)
ORDER BY i.fecha_reporte DESC;
/* 4. Fallas recurrentes: sin conteos inflados por unir dos relaciones uno-a-muchos. */
SELECT codigo_inventario,laboratorio,incidencias,mantenimientos,ultima_falla
FROM reportes.vw_FallasRecurrentes WHERE incidencias>0 ORDER BY incidencias DESC,codigo_inventario;
/* 5. Auditoría e intervención técnica, sin exponer hashes de contraseña ni de sesión. */
SELECT b.fecha_hora,u.nombre_completo AS actor,b.operacion,b.accion,b.detalle
FROM dbo.BitacoraAuditoria AS b LEFT JOIN dbo.UsuarioSistema AS u ON u.id_usuario=b.id_actor
ORDER BY b.fecha_hora DESC,b.id_bitacora DESC;
SELECT e.codigo_inventario,m.tipo,m.diagnostico,m.acciones,m.fecha_inicio,m.fecha_fin,m.estado_final
FROM dbo.Mantenimiento AS m JOIN dbo.Equipo AS e ON e.id_equipo=m.id_equipo
ORDER BY m.fecha_inicio DESC;
GO
