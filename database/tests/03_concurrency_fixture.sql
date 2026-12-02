USE [$(DatabaseName)];
GO
IF DB_NAME()<>N'SGLC_ITPN_Pruebas' THROW 51999,N'Concurrencia solo se ejecuta en la base de pruebas.',1;
SET NOCOUNT ON;
DECLARE @tag nvarchar(12)=LEFT(N'$(RunToken)',12);
DECLARE @admin uniqueidentifier=(SELECT id_usuario FROM dbo.UsuarioSistema WHERE matricula_clave=N'RESP-ADMIN');
DECLARE @lab uniqueidentifier,@e uniqueidentifier,@cat uniqueidentifier=(SELECT id_categoria FROM dbo.CategoriaEquipo WHERE nombre=N'Computadora');
DECLARE @nombre nvarchar(60)=N'CONC-'+@tag,@codigo nvarchar(30)=N'C-'+@tag,@serie nvarchar(50)=N'CS-'+@tag;
EXEC api.usp_GuardarLaboratorio @admin,@nombre,N'Pruebas concurrentes',10,N'Operativo',@lab OUTPUT;
EXEC api.usp_GuardarEquipo @admin,@lab,@cat,@codigo,@serie,N'Dell',N'Concurrencia',N'Disponible',@e OUTPUT;
SELECT N'SGLC_FIXTURE|'+CONVERT(nvarchar(36),@admin)+N'|'+CONVERT(nvarchar(36),@e) AS fixture;
GO
