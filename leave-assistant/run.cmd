@echo off
rem Starts Leave Assistant on port 8400, so the Java app can use it.
cd /d "%~dp0"
".venv\Scripts\python.exe" server.py
