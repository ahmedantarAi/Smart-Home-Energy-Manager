@echo off
setlocal enabledelayedexpansion

cd /d "%~dp0"

set "MVN_CMD="

where mvn >nul 2>nul
if %ERRORLEVEL%==0 set "MVN_CMD=mvn"
if not defined MVN_CMD if defined MAVEN_HOME if exist "%MAVEN_HOME%\bin\mvn.cmd" set "MVN_CMD=%MAVEN_HOME%\bin\mvn.cmd"
if not defined MVN_CMD if exist "%USERPROFILE%\.m2\apache-maven-3.9.9\bin\mvn.cmd" set "MVN_CMD=%USERPROFILE%\.m2\apache-maven-3.9.9\bin\mvn.cmd"
if not defined MVN_CMD if exist "C:\Users\AHMED\.m2\apache-maven-3.9.9\bin\mvn.cmd" set "MVN_CMD=C:\Users\AHMED\.m2\apache-maven-3.9.9\bin\mvn.cmd"

if not defined MVN_CMD (
    echo [ERROR] Maven was not found on PATH, MAVEN_HOME, or default installation path.
    echo Please install Apache Maven 3.9+ or add mvn to your PATH.
    pause
    exit /b 1
)

echo ============================================================
echo   Smart Home Energy ^& Solar Manager (UN SDG 7 Edition)
echo   Launching JavaFX Application via Maven...
echo ============================================================
echo Using Maven: %MVN_CMD%

call "%MVN_CMD%" clean javafx:run
if %ERRORLEVEL% neq 0 (
    echo.
    echo [ERROR] Application launch failed with exit code %ERRORLEVEL%.
    pause
    exit /b %ERRORLEVEL%
)

endlocal
