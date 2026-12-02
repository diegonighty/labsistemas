:ON ERROR EXIT
:r ./sql/00_database.sql
:r ./sql/01_schema.sql
:r ./sql/02_views.sql
:r ./sql/03_triggers.sql
:r ./sql/04_procedures.sql
:r ./sql/05_security.sql
:r ./sql/06_bootstrap.sql
PRINT N'SGLC: instalación terminada. No se cargaron equipos ficticios.';
GO
