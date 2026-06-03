@echo off
title EcoTrack Launcher

echo Cleaning up old processes...
taskkill /IM pocketbase.exe /F >nul 2>&1
wmic process where "name='python.exe' and commandline like '%%backend\\app.py%%'" call terminate >nul 2>&1

echo Starting PocketBase...
:: start /B runs it in the background of the same console
start /B pocketbase.exe serve

echo Starting Python Backend...
:: Using the local virtual environment to run the python backend
start "EcoTrack Backend" cmd /k "venv\Scripts\python.exe backend\app.py"

echo.
echo Starting EcoTrack Frontend System...
:: Run npm start to launch the electron app
npm start

echo.
echo Closing EcoTrack Services...
:: When the frontend exits, kill the processes we started
taskkill /IM pocketbase.exe /F >nul 2>&1
wmic process where "name='python.exe' and commandline like '%%backend\\app.py%%'" call terminate >nul 2>&1
