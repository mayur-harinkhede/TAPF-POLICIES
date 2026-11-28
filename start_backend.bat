@echo off
title TAPF Policy Assistant - Python Document Engine (Port 8000)
echo ========================================================
echo Starting TAPF Policy Document Processing Engine
echo Running on http://localhost:8000
echo ========================================================
cd document_service
python -m uvicorn main:app --reload --port 8000
pause
