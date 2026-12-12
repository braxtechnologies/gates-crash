@echo off
REM One-time setup of Gates Crash on a new Windows PC. Run it once from the GatesCrash folder.
title Gates Crash setup
cd /d "%~dp0"
echo.
echo === Gates Crash arcade setup ===
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. It is needed to run the game server.
  choice /C YN /M "Install Node.js LTS now with winget (needs internet, Windows may ask for admin permission)"
  if errorlevel 2 (echo Install Node.js from https://nodejs.org, then run this setup again. & pause & exit /b 1)
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  echo.
  echo Node.js is installed. Close this window and double-click setup-arcade.bat again to finish.
  pause
  exit /b 0
)
for /f "delims=" %%v in ('node -v') do echo Node.js %%v found.
if not exist data mkdir data
echo.
choice /C YN /M "Start Gates Crash automatically when Windows starts"
if errorlevel 2 (
  echo OK, start it by double-clicking start-arcade.bat.
) else (
  powershell -NoProfile -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Startup')+'\Gates Crash.lnk');$s.TargetPath='%~dp0start-arcade.bat';$s.WorkingDirectory='%~dp0';$s.WindowStyle=7;$s.Save()"
  echo Added to Windows Startup. Remove "Gates Crash" from the Startup folder ^(Win+R, shell:startup^) to undo.
)
echo.
echo Starting the game. First time: press Ctrl+Shift+F12 and create the staff PIN.
echo Press Alt+F4 to leave full screen.
pause
call "%~dp0start-arcade.bat"
