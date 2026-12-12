@echo off
REM Gates Crash arcade launcher for Windows.
REM Starts the game server in the background (it restarts itself if it stops), then opens the game full screen.
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is not installed. Install it from https://nodejs.org first. & pause & exit /b 1)
REM Only start the server if it isn't already answering.
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 http://localhost:8080/api/settings | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
  powershell -NoProfile -Command "Start-Process -WindowStyle Hidden -FilePath '%~dp0server-watchdog.bat' -WorkingDirectory '%~dp0'"
  timeout /t 3 /nobreak >nul
)
set CHROME="%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist %CHROME% set CHROME="%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if exist %CHROME% (
  start "" %CHROME% --kiosk --autoplay-policy=no-user-gesture-required --disable-pinch --overscroll-history-navigation=0 --no-first-run --user-data-dir="%~dp0data\chrome-profile" "http://localhost:8080/?kiosk"
) else (
  start "" msedge --kiosk "http://localhost:8080/?kiosk" --edge-kiosk-type=fullscreen --autoplay-policy=no-user-gesture-required --no-first-run
)
