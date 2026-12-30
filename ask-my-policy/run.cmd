@echo off
rem Starts Ask My Policy on port 8200, so the Java app can use it.
cd /d "%~dp0"
".venv\Scripts\python.exe" server.py
