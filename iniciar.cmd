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
echo Compilando frontend y backend para la demostracion local...
call npm run build
if errorlevel 1 (
  echo No se pudo compilar la aplicacion.
  pause
  exit /b 1
)
echo Abre http://localhost:3000 o el puerto configurado en server/.env.
call npm start
pause
