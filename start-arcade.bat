@echo off
REM Gates Crash arcade launcher for Windows.
REM Starts the local game server, then opens the game full screen in kiosk mode.
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is not installed. Install it from https://nodejs.org first. & pause & exit /b 1)
start "Gates Crash server" /min node server\server.js --port 8080
timeout /t 2 /nobreak >nul
set CHROME="%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist %CHROME% set CHROME="%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if exist %CHROME% (
  start "" %CHROME% --kiosk --autoplay-policy=no-user-gesture-required --disable-pinch --overscroll-history-navigation=0 --no-first-run --user-data-dir="%~dp0data\chrome-profile" "http://localhost:8080/?kiosk"
) else (
  start "" msedge --kiosk "http://localhost:8080/?kiosk" --edge-kiosk-type=fullscreen --autoplay-policy=no-user-gesture-required --no-first-run
)
