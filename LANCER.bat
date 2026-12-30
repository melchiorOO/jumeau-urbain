@echo off
rem Double-cliquer pour lancer le site sous Windows. Notice : LANCER.md
title Jumeau urbain
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Il manque Node.js. La page de telechargement va s'ouvrir.
  echo   Installez la version LTS, puis double-cliquez a nouveau sur LANCER.bat
  echo.
  start "" https://nodejs.org/fr/download
  pause
  exit /b 1
)
if not exist "node_modules\next" (
  echo.
  echo   Premier lancement : installation, quelques minutes. Ne fermez pas cette fenetre.
  echo.
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo   L'installation a echoue. Verifiez la connexion Internet, puis recommencez.
    pause
    exit /b 1
  )
)
call npm run v1 -- --ouvrir
echo.
echo   Le site est arrete.
pause
