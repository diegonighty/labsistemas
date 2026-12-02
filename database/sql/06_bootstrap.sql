USE [$(DatabaseName)];
GO
SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;
    IF EXISTS (
        SELECT 1 FROM dbo.Rol AS r JOIN (VALUES
          (1,N'Responsable'),(2,N'Coordinación'),(3,N'Docente'),(4,N'Alumno')) AS x(id,nombre)
        ON x.id=r.id_rol WHERE x.nombre<>r.nombre
    ) THROW 51000,N'Los roles existentes no coinciden con el contrato de SGLC.',1;
    INSERT dbo.Rol(id_rol,nombre,descripcion)
    SELECT x.id,x.nombre,x.descripcion FROM (VALUES
      (1,N'Responsable',N'Administra cuentas, inventario e intervenciones.'),
      (2,N'Coordinación',N'Consulta operación, reportes y auditoría.'),
      (3,N'Docente',N'Consulta recursos y reporta sus incidencias.'),
      (4,N'Alumno',N'Consulta recursos y reporta sus incidencias.')) AS x(id,nombre,descripcion)
    WHERE NOT EXISTS(SELECT 1 FROM dbo.Rol WHERE id_rol=x.id);
    INSERT dbo.CategoriaEquipo(nombre,descripcion)
    SELECT x.nombre,x.descripcion FROM (VALUES
      (N'Computadora',N'Equipos de escritorio y portátiles'),(N'Monitor',N'Pantallas de trabajo'),
      (N'Proyector',N'Equipos de proyección'),(N'Teclado',N'Dispositivos de entrada'),(N'Mouse',N'Dispositivos apuntadores')) AS x(nombre,descripcion)
    WHERE NOT EXISTS(SELECT 1 FROM dbo.CategoriaEquipo WHERE nombre=x.nombre);
    DECLARE @correo nvarchar(100)=CONVERT(nvarchar(100),0x$(AdminEmailHex));
    DECLARE @hash varchar(512)=CONVERT(varchar(512),CONVERT(nvarchar(512),0x$(BootstrapHashHex)));
    IF NOT EXISTS(SELECT 1 FROM dbo.UsuarioSistema WHERE correo=@correo)
        INSERT dbo.UsuarioSistema(id_rol,nombre_completo,correo,matricula_clave,departamento,password_hash,activo)
        VALUES(1,N'Responsable inicial',@correo,N'RESP-ADMIN',N'Sistemas y Computación',@hash,1);
    ELSE IF NOT EXISTS(SELECT 1 FROM dbo.UsuarioSistema WHERE correo=@correo AND matricula_clave=N'RESP-ADMIN' AND id_rol=1 AND activo=1)
        THROW 51000,N'La cuenta inicial ya existe con otra configuración; el instalador no la modifica.',1;
    IF NOT EXISTS(SELECT 1 FROM dbo.SchemaVersion WHERE version=1) INSERT dbo.SchemaVersion(version) VALUES(1);
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
