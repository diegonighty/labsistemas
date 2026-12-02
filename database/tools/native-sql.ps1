# Instalación de la misma versión SQL con la identidad Windows actual.
# Las credenciales solo llegan por entorno. No usa sqlcmd, módulos de PowerShell ni Docker.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Data
$dbRoot = Split-Path -Parent $PSScriptRoot
$database = $env:SGLC_LOCAL_DATABASE
if ($database -notin @('SGLC_ITPN','SGLC_ITPN_Pruebas')) { throw 'Base fuera del alcance de SGLC.' }
if ($env:SGLC_LOCAL_ACTION -notin @('setup','seed','test')) { throw 'Accion local no valida.' }
$builder = [System.Data.SqlClient.SqlConnectionStringBuilder]::new()
$builder['Data Source'] = $env:SGLC_LOCAL_SERVER
$builder['Initial Catalog'] = 'master'
$builder['Integrated Security'] = $true
$builder['Encrypt'] = $env:SGLC_LOCAL_ENCRYPT -eq 'true'
$builder['TrustServerCertificate'] = $env:SGLC_LOCAL_TRUST -eq 'true'
$builder['Connect Timeout'] = 5
$builder['Application Name'] = 'SGLC instalador local'
$connection = [System.Data.SqlClient.SqlConnection]::new($builder.ConnectionString)
$connection.add_InfoMessage({param($sender,$eventArgs) [Console]::WriteLine($eventArgs.Message)})
$script:fixture = $null
function Invoke-Batch([string]$source) {
    $command = $connection.CreateCommand()
    $command.CommandTimeout = 120
    $command.CommandText = $source
    try {
        $reader = $command.ExecuteReader()
        try {
            do {
                while ($reader.Read()) {
                    if ($reader.FieldCount -eq 1 -and -not $reader.IsDBNull(0)) {
                        $candidate = [string]$reader.GetValue(0)
                        if ($candidate -match '^SGLC_FIXTURE\|[a-fA-F0-9-]{36}\|[a-fA-F0-9-]{36}$') { $script:fixture = $candidate }
                    }
                }
            } while ($reader.NextResult())
        } finally { $reader.Dispose() }
    } finally { $command.Dispose() }
}
function Invoke-File([string]$relative) {
    $source = [IO.File]::ReadAllText((Join-Path $dbRoot $relative))
    $source = [regex]::Replace($source, '\$\(([A-Za-z]+)\)', {
        param($match)
        $name = $match.Groups[1].Value
        if ($name -notin @('DatabaseName','ApiPasswordHex','ReportPasswordHex','SupportPasswordHex','AdminEmailHex','BootstrapHashHex','DemoHashHex','RunToken')) { throw 'Variable SQLCMD no permitida.' }
        $value = [Environment]::GetEnvironmentVariable($name)
        if ([string]::IsNullOrEmpty($value)) { throw "Falta la variable $name." }
        if ($name -like '*Hex' -and $value -notmatch '^[0-9a-fA-F]+$') { throw 'Valor hexadecimal no valido.' }
        if ($name -eq 'RunToken' -and $value -notmatch '^[0-9a-fA-F]{32}$') { throw 'Identificador de prueba no valido.' }
        return $value
    })
    if ($source -match '(?m)^\s*:') { throw 'Este ejecutor requiere archivos SQL sin directivas de inclusion.' }
    foreach ($batch in [regex]::Split($source, '(?im)^\s*GO\s*\r?$')) { if ($batch.Trim()) { Invoke-Batch $batch } }
    [Console]::WriteLine("OK: $relative")
}
function Test-Concurrency {
    Invoke-File 'tests/03_concurrency_fixture.sql'
    if (-not $script:fixture) { throw 'Falta fixture de concurrencia.' }
    $parts = $script:fixture.Split('|')
    $sql = "DECLARE @id uniqueidentifier; EXEC api.usp_IniciarMantenimiento @ActorId='$($parts[1])',@IdEquipo='$($parts[2])',@Tipo=N'Preventivo',@Diagnostico=N'Prueba concurrente',@Acciones=N'Revision simultanea',@IdMantenimiento=@id OUTPUT;"
    $peers = @(); $commands = @(); $tasks = @()
    try {
        1..2 | ForEach-Object {
            $peer = [System.Data.SqlClient.SqlConnection]::new($builder.ConnectionString)
            $peer.Open(); $peer.ChangeDatabase($database); $peers += $peer
            $cmd = $peer.CreateCommand(); $cmd.CommandText = $sql; $cmd.CommandTimeout = 20; $commands += $cmd
        }
        Invoke-Batch 'BEGIN TRANSACTION; EXEC api.usp_BloquearOperacion;'
        foreach ($cmd in $commands) { $tasks += $cmd.ExecuteNonQueryAsync() }
        Invoke-Batch 'COMMIT TRANSACTION;'
        $confirmed = 0; $rejected = 0
        foreach ($task in $tasks) {
            try { $null = $task.GetAwaiter().GetResult(); $confirmed++ }
            catch {
                $failure = $_.Exception
                while ($failure.InnerException) { $failure = $failure.InnerException }
                if ($failure.Number -eq 51006) { $rejected++ } else { throw }
            }
        }
        if ($confirmed -ne 1 -or $rejected -ne 1) { throw 'Concurrencia: se esperaba una confirmacion y un rechazo 51006.' }
        Invoke-Batch "IF (SELECT COUNT(*) FROM dbo.Mantenimiento WHERE id_equipo='$($parts[2])' AND fecha_fin IS NULL)<>1 THROW 51999,N'Concurrencia inconsistente.',1; IF NOT EXISTS(SELECT 1 FROM dbo.Equipo WHERE id_equipo='$($parts[2])' AND estado=N'En mantenimiento') THROW 51999,N'Estado inconsistente.',1;"
        [Console]::WriteLine('PASS: dos conexiones, una intervencion activa y un rechazo 51006.')
    } finally {
        if ($connection.State -eq 'Open') { try { Invoke-Batch 'IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;' } catch {} }
        foreach ($cmd in $commands) { $cmd.Dispose() }
        foreach ($peer in $peers) { $peer.Dispose() }
    }
}
try {
    $connection.Open()
    if ($env:SGLC_LOCAL_ACTION -in @('setup','test')) {
        foreach ($name in @('00_database','01_schema','02_views','03_triggers','04_procedures','05_security','06_bootstrap')) { Invoke-File "sql/$name.sql" }
    }
    if ($env:SGLC_LOCAL_ACTION -eq 'seed') { Invoke-File 'sql/07_demo.sql' }
    if ($env:SGLC_LOCAL_ACTION -eq 'test') {
        Invoke-File 'tests/01_functional.sql'
        Invoke-File 'tests/02_permissions.sql'
        Test-Concurrency
        Invoke-File 'tests/04_rubric.sql'
    }
    [Console]::WriteLine("Operacion completada en $database con autenticacion Windows.")
} catch {
    # No imprimir CommandText: la semilla contiene hashes y los logins contienen claves codificadas.
    $failure = $_.Exception
    while ($failure.InnerException) { $failure = $failure.InnerException }
    if ($failure -is [System.Data.SqlClient.SqlException]) {
        [Console]::Error.WriteLine("SQL Server, error $($failure.Number): $($failure.Message)")
    } else { [Console]::Error.WriteLine('No se pudo completar el instalador SQL local. Revisa servidor y permisos de Windows.') }
    exit 1
} finally { $connection.Dispose() }
