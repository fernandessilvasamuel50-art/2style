@echo off
cd /d "%~dp0"
echo Iniciando 2STYLE Manager...
echo Acesse http://127.0.0.1:4181 no navegador.
echo Mantenha esta janela aberta durante o uso. Ctrl+C encerra o servidor.
node src/server.js
pause
