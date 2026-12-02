param([string]$Version='180.154.0')
$ErrorActionPreference='Stop'
if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw 'Versión de ScriptDom no válida.' }
$root=Split-Path -Parent $PSScriptRoot
$dest=Join-Path $root '.artifacts/scriptdom'
$dll=Join-Path $dest 'lib/netstandard2.0/Microsoft.SqlServer.TransactSql.ScriptDom.dll'
if (-not (Test-Path -LiteralPath $dll)) {
    New-Item -ItemType Directory -Force -Path $dest | Out-Null
    $zip=Join-Path $dest 'package.zip'
    Invoke-WebRequest -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.sqlserver.transactsql.scriptdom/$Version/microsoft.sqlserver.transactsql.scriptdom.$Version.nupkg" -OutFile $zip
    Expand-Archive -LiteralPath $zip -DestinationPath $dest -Force
}
& (Join-Path $PSScriptRoot 'validate-sql.ps1') -ParserPath $dll
