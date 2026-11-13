@echo off
setlocal

REM ============================================
REM  apagar.bat - Apaga el ordenador
REM ============================================

set /p SEGUNDOS=Segundos de espera antes de apagar (por defecto 30):
if "%SEGUNDOS%"=="" set SEGUNDOS=30

echo.
echo El ordenador se apagara en %SEGUNDOS% segundos.
echo Pulsa Ctrl+C y luego "N" para cancelar.
echo.

shutdown /s /t %SEGUNDOS% /c "Apagado programado por apagar.bat"

echo Si te arrepientes, ejecuta: shutdown /a
echo.
pause
endlocal
