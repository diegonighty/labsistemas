USE [$(DatabaseName)];
GO
/* Evento 1: INSERT. Conjuntos de filas, sin cursores ni asumir una sola fila. */
CREATE OR ALTER TRIGGER dbo.tr_Incidencia_AI ON dbo.Incidencia AFTER INSERT AS
BEGIN
    IF ROWCOUNT_BIG()=0 RETURN;
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted AS i JOIN dbo.UsuarioSistema AS u ON u.id_usuario=i.id_reporta
               WHERE u.activo=0 OR u.id_rol=2 OR i.estado<>N'Abierta' OR i.fecha_cierre IS NOT NULL)
        THROW 53001,N'El reporte nuevo necesita un usuario habilitado y estado Abierta.',1;
    UPDATE e SET estado=CASE WHEN e.estado=N'En mantenimiento' THEN e.estado ELSE N'Fuera de servicio' END
    FROM dbo.Equipo AS e JOIN inserted AS i ON i.id_equipo=e.id_equipo
    WHERE e.estado<>N'En mantenimiento' AND e.estado<>N'Fuera de servicio';
    INSERT dbo.BitacoraAuditoria(id_actor,operacion,accion,entidad,id_registro,detalle,nuevo)
    SELECT i.id_reporta,'INSERT',N'Reporte de incidencia',N'equipment',i.id_equipo,
           CONCAT(i.folio,N' · ',i.descripcion),
           (SELECT i.id_incidencia AS id,i.folio,i.estado AS estado,i.prioridad AS prioridad FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)
    FROM inserted AS i;
END;
GO
/* Evento 2: UPDATE. Registra ambos valores y mantiene coherencia con los procesos activos. */
CREATE OR ALTER TRIGGER dbo.tr_Equipo_AU ON dbo.Equipo AFTER UPDATE AS
BEGIN
    IF ROWCOUNT_BIG()=0 RETURN;
    SET NOCOUNT ON;
    IF EXISTS (
        SELECT 1 FROM inserted AS i WHERE
        (i.estado=N'Disponible' AND EXISTS(SELECT 1 FROM dbo.Incidencia AS x WHERE x.id_equipo=i.id_equipo AND x.fecha_cierre IS NULL)) OR
        (i.estado<>N'En mantenimiento' AND EXISTS(SELECT 1 FROM dbo.Mantenimiento AS m WHERE m.id_equipo=i.id_equipo AND m.fecha_fin IS NULL)) OR
        (i.estado=N'En mantenimiento' AND NOT EXISTS(SELECT 1 FROM dbo.Mantenimiento AS m WHERE m.id_equipo=i.id_equipo AND m.fecha_fin IS NULL))
    ) THROW 53002,N'El estado del equipo contradice una incidencia o un mantenimiento activo.',1;
    INSERT dbo.BitacoraAuditoria(id_actor,operacion,accion,entidad,id_registro,detalle,anterior,nuevo)
    SELECT TRY_CONVERT(uniqueidentifier,SESSION_CONTEXT(N'actor_id')),'UPDATE',N'Actualización de equipo',N'equipment',i.id_equipo,
           CONCAT(i.codigo_inventario,N' · ',d.estado,N' → ',i.estado),
           (SELECT d.codigo_inventario AS codigo,d.id_laboratorio AS laboratorio,d.id_categoria AS categoria,d.estado,d.marca,d.modelo,d.numero_serie AS serie FOR JSON PATH,WITHOUT_ARRAY_WRAPPER),
           (SELECT i.codigo_inventario AS codigo,i.id_laboratorio AS laboratorio,i.id_categoria AS categoria,i.estado,i.marca,i.modelo,i.numero_serie AS serie FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)
    FROM inserted AS i JOIN deleted AS d ON d.id_equipo=i.id_equipo
    WHERE i.codigo_inventario<>d.codigo_inventario OR i.id_laboratorio<>d.id_laboratorio OR i.estado<>d.estado
       OR i.marca<>d.marca OR i.modelo<>d.modelo OR i.numero_serie<>d.numero_serie OR i.id_categoria<>d.id_categoria;
END;
GO
/* Evento 3: DELETE. Depuración de sesiones expiradas/revocadas; nunca almacena el token. */
CREATE OR ALTER TRIGGER dbo.tr_Sesion_AD ON dbo.Sesion AFTER DELETE AS
BEGIN
    IF ROWCOUNT_BIG()=0 RETURN;
    SET NOCOUNT ON;
    INSERT dbo.BitacoraAuditoria(id_actor,operacion,accion,entidad,id_registro,detalle,anterior)
    SELECT COALESCE(TRY_CONVERT(uniqueidentifier,SESSION_CONTEXT(N'actor_id')),d.id_usuario),
           'DELETE',N'Eliminación de sesión',N'session',d.id_sesion,N'Sesión eliminada; fechas de vigencia conservadas en auditoría.',
           (SELECT d.id_usuario AS usuario,d.creada_en,d.expira_en,d.revocada_en FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)
    FROM deleted AS d;
END;
GO
