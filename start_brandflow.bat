@echo off
chcp 65001 >nul
title BrandFlow Studio PRO 3.0 — Multi-Brand B2B Social Media Production OS
cd /d "%~dp0"
echo ============================================================
echo   BrandFlow Studio PRO 3.0 is starting...
echo   Web UI: http://127.0.0.1:8765
echo   Close this window to stop the local server.
echo ============================================================
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:8765"
python -m uvicorn app.main:app --host 127.0.0.1 --port 8765
pause
