/* OPTATIVO: equipos y cuentas ficticias. Nunca se incluye en install.sql. */
USE [$(DatabaseName)];
GO
SET NOCOUNT ON;
DECLARE @admin uniqueidentifier=(SELECT id_usuario FROM dbo.UsuarioSistema WHERE matricula_clave=N'RESP-ADMIN');
DECLARE @hash varchar(512)=CONVERT(varchar(512),CONVERT(nvarchar(512),0x$(DemoHashHex)));
DECLARE @usuario uniqueidentifier;
IF NOT EXISTS(SELECT 1 FROM dbo.UsuarioSistema WHERE correo=N'coordinacion@sglc.example')
    EXEC api.usp_GuardarUsuario @admin,N'Coordinación de prueba',N'coordinacion@sglc.example',N'COORD-DEMO',N'Sistemas',2,1,@hash,@usuario OUTPUT;
SET @usuario=NULL;
IF NOT EXISTS(SELECT 1 FROM dbo.UsuarioSistema WHERE correo=N'docente@sglc.example')
    EXEC api.usp_GuardarUsuario @admin,N'Docente de prueba',N'docente@sglc.example',N'DOC-DEMO',N'Sistemas',3,1,@hash,@usuario OUTPUT;
SET @usuario=NULL;
IF NOT EXISTS(SELECT 1 FROM dbo.UsuarioSistema WHERE correo=N'alumno@sglc.example')
    EXEC api.usp_GuardarUsuario @admin,N'Alumno de prueba',N'alumno@sglc.example',N'ALU-DEMO',N'Sistemas',4,1,@hash,@usuario OUTPUT;
DECLARE @lab uniqueidentifier=(SELECT id_laboratorio FROM dbo.Laboratorio WHERE nombre=N'Laboratorio de software');
IF @lab IS NULL EXEC api.usp_GuardarLaboratorio @admin,N'Laboratorio de software',N'Edificio A · Planta baja',30,N'Operativo',@lab OUTPUT;
DECLARE @categoria uniqueidentifier=(SELECT id_categoria FROM dbo.CategoriaEquipo WHERE nombre=N'Computadora');
DECLARE @i int=1,@equipo uniqueidentifier,@codigo nvarchar(30),@serie nvarchar(50);
WHILE @i<=8
BEGIN
    SET @codigo=N'ITPN-'+RIGHT(N'0000'+CONVERT(nvarchar(4),@i),4);
    SET @serie=N'DEMO-SN-'+RIGHT(N'00000'+CONVERT(nvarchar(5),@i),5);
    IF NOT EXISTS(SELECT 1 FROM dbo.Equipo WHERE codigo_inventario=@codigo)
    BEGIN
        SET @equipo=NULL;
        EXEC api.usp_GuardarEquipo @admin,@lab,@categoria,@codigo,@serie,N'Dell',N'OptiPlex 7010',N'Disponible',@equipo OUTPUT;
    END;
    SET @i+=1;
END;
/* La demo no reabre incidencias ni vuelve a intervenir equipos ya atendidos. */
IF NOT EXISTS(SELECT 1 FROM dbo.Incidencia WHERE descripcion=N'DEMO: el equipo se apaga durante su uso.')
BEGIN
    SELECT @equipo=id_equipo FROM dbo.Equipo WHERE codigo_inventario=N'ITPN-0001';
    DECLARE @docente uniqueidentifier=(SELECT id_usuario FROM dbo.UsuarioSistema WHERE correo=N'docente@sglc.example');
    DECLARE @incidencia uniqueidentifier,@mantenimiento uniqueidentifier;
    EXEC api.usp_ReportarIncidencia @docente,@equipo,N'DEMO: el equipo se apaga durante su uso.',N'Alta',@incidencia OUTPUT;
    EXEC api.usp_IniciarMantenimiento @admin,@equipo,N'Correctivo',N'Revisión de temperatura y alimentación.',N'Limpieza y pruebas de ventilación.',@incidencia,@mantenimiento OUTPUT;
END;
PRINT N'SGLC: datos de demostración cargados sin sobrescribir registros existentes.';
GO
