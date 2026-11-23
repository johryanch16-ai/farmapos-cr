@echo off
title FarmaPOS CR - Punto de Venta Farmacéutico
cd /d "%~dp0"
echo ========================================================
echo     FARMAPOS CR - PUNTO DE VENTA & FACTURACION v4.3
echo ========================================================
echo.
echo Abriendo aplicacion en el navegador...
timeout /t 2 /nobreak >nul
start "" "http://localhost:5173"
echo.
echo Servidor de desarrollo activo. Presione Ctrl+C para detener.
npm run dev
pause
