@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instala Node.js 22.19 o posterior para abrir la aplicacion.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Instalando dependencias. Se necesita conexion a internet.
  call npm ci
  if errorlevel 1 (
    echo No se pudieron instalar las dependencias. Revisa Node.js y npm 11.
    pause
    exit /b 1
  )
)
echo Abre la direccion Local que aparezca a continuacion.
call npm run dev
pause
