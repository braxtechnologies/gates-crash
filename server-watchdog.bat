@echo off
REM Keeps the Gates Crash server running: if it stops for any reason it starts again after 3 seconds.
REM start-arcade.bat runs this hidden, so there is no window to close by accident.
cd /d "%~dp0"
if not exist data mkdir data
:loop
echo [%date% %time%] starting server>> data\server-out.log
node server\server.js --port 8080 >> data\server-out.log 2>> data\server-err.log
echo [%date% %time%] server stopped, restarting in 3 seconds>> data\server-out.log
timeout /t 3 /nobreak >nul
goto loop
