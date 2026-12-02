param([Parameter(Mandatory=$true)][string]$ParserPath)
$ErrorActionPreference = 'Stop'
Add-Type -Path (Resolve-Path -LiteralPath $ParserPath)
$parser = [Microsoft.SqlServer.TransactSql.ScriptDom.TSql160Parser]::new($true)
$root = Split-Path -Parent $PSScriptRoot
$files = Get-ChildItem -LiteralPath $root -Recurse -Filter '*.sql' | Where-Object { $_.FullName -notmatch '[\\/]\.artifacts[\\/]' }
$failures = 0
foreach ($file in $files) {
    $source = [IO.File]::ReadAllText($file.FullName)
    $source = [regex]::Replace($source, '(?m)^\s*:[^\r\n]*', '')
    $source = $source.Replace('$(DatabaseName)', 'SGLC_ITPN_Pruebas')
    $source = [regex]::Replace($source, '\$\([A-Za-z]+Hex\)', '4100610031002100410061003100210041006100310021004100610031002100')
    $source = $source.Replace('$(RunToken)', '00000000000000000000000000000001')
    $errors = [Collections.Generic.List[Microsoft.SqlServer.TransactSql.ScriptDom.ParseError]]::new()
    $reader = [IO.StringReader]::new($source)
    try { $null = $parser.Parse($reader, [ref]$errors) } finally { $reader.Dispose() }
    foreach ($issue in $errors) { Write-Output "$($file.Name):$($issue.Line):$($issue.Column) $($issue.Message)"; $failures++ }
}
if ($failures -gt 0) { throw "T-SQL: $failures errores en $($files.Count) archivos." }
Write-Output "T-SQL: $($files.Count) archivos correctos con TSql160Parser. Esto verifica sintaxis, no ejecución ni permisos reales."
