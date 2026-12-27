@echo off
rem Starts the API with Java 21. Your other projects keep using Java 17.
cd /d "%~dp0"
set "JAVA_HOME=%USERPROFILE%\.jdks\temurin-21.0.13"
call "%~dp0mvnw.cmd" -q spring-boot:run
