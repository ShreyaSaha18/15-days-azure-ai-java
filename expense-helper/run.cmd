@echo off
rem Starts Expense Helper on port 8300, so the Java app can use it.
cd /d "%~dp0"
".venv\Scripts\python.exe" server.py
