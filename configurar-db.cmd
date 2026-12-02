@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instala Node.js 22.19 o posterior.
  pause
  exit /b 1
)
if not exist node_modules (
  call npm ci
  if errorlevel 1 exit /b 1
)
echo Configura server\.env con la instancia que usas en SSMS.
echo Este comando instala SGLC con tu identidad de Windows. Necesita permisos de DBA.
call npm run db:setup-local
if errorlevel 1 (
  pause
  exit /b 1
)
call npm run db:check-local
pause
