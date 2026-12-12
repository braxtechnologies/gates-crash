@echo off
REM Stops the Gates Crash server and its watchdog (for maintenance).
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'server-watchdog.bat|server\\server.js' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"
echo Gates Crash server stopped.
