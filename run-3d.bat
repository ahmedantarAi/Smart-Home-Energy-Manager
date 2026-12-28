@echo off
setlocal enabledelayedexpansion

rem always run from the project folder so home_data.txt is found (works with spaces in the path)
cd /d "%~dp0"
set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"

set "BRIDGE_PORT=8080"
if defined ECOPULSE_PORT set "BRIDGE_PORT=%ECOPULSE_PORT%"

rem check port %BRIDGE_PORT% and only stop a stale EcoPulse WebBridgeServer instance
powershell -NoProfile -Command "$port = [int]$env:BRIDGE_PORT; $conns = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue); foreach ($c in $conns) { $pidVal = [int]$c.OwningProcess; if ($pidVal -le 0) { continue }; $proc = Get-CimInstance Win32_Process -Filter ('ProcessId = ' + $pidVal) -ErrorAction SilentlyContinue; if ($proc -and $proc.CommandLine -match 'WebBridgeServer') { Write-Host ('[EcoPulse 3D] Stopping old EcoPulse WebBridgeServer (PID ' + $pidVal + ') on port ' + $port + '...'); Stop-Process -Id $pidVal -Force -ErrorAction SilentlyContinue } else { $name = if ($proc) { $proc.Name } else { 'unknown' }; Write-Host ('[ERROR] Port ' + $port + ' is already in use by another process (' + $name + ', PID ' + $pidVal + ').'); Write-Host 'Stop that process or set ECOPULSE_PORT to an available port before retrying.'; exit 1 } }; exit 0"
if errorlevel 1 (
    pause
    exit /b 1
)

set "MVN_CMD="
where mvn >nul 2>nul
if not errorlevel 1 set "MVN_CMD=mvn"
if not defined MVN_CMD if defined MAVEN_HOME if exist "%MAVEN_HOME%\bin\mvn.cmd" set "MVN_CMD=%MAVEN_HOME%\bin\mvn.cmd"
if not defined MVN_CMD if exist "%USERPROFILE%\.m2\apache-maven-3.9.9\bin\mvn.cmd" set "MVN_CMD=%USERPROFILE%\.m2\apache-maven-3.9.9\bin\mvn.cmd"

set "BRIDGE_CP="
if not defined MVN_CMD goto :javac_build
echo [EcoPulse 3D] Compiling Java backend with Maven...
call "%MVN_CMD%" -q compile
if errorlevel 1 goto :javac_build
set "BRIDGE_CP=target\classes"
goto :start_bridge

:javac_build
echo [EcoPulse 3D] Compiling Java HTTP Bridge with javac...
if not exist "target\bridge-classes" mkdir "target\bridge-classes"
type nul > "target\bridge-sources.txt"
for %%F in (src\main\java\com\smarthome\exceptions\*.java src\main\java\com\smarthome\model\*.java src\main\java\com\smarthome\io\*.java src\main\java\com\smarthome\ui\WebBridgeServer.java) do echo %%F>> "target\bridge-sources.txt"
javac -encoding UTF-8 -d "target\bridge-classes" "@target\bridge-sources.txt"
if errorlevel 1 (
    echo [ERROR] Failed to compile WebBridgeServer. Ensure JDK 21+ is installed.
    pause
    exit /b 1
)
set "BRIDGE_CP=target\bridge-classes"

:start_bridge
echo [EcoPulse 3D] Starting Java WebBridgeServer on http://127.0.0.1:%BRIDGE_PORT% ...
rem own visible window (cmd /k keeps any error text on screen); do not close it while using the 3D UI
start "EcoPulse-Java-Bridge" /D "%ROOT_DIR%" cmd /k java -cp "%BRIDGE_CP%" com.smarthome.ui.WebBridgeServer %BRIDGE_PORT%

echo [EcoPulse 3D] Waiting for http://127.0.0.1:%BRIDGE_PORT%/api/state ...
set "TRIES=0"
:wait_bridge
set /a TRIES+=1
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 ('http://127.0.0.1:' + $env:BRIDGE_PORT + '/api/state'); if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }"
if not errorlevel 1 goto :bridge_ready
if !TRIES! GEQ 30 (
    echo [ERROR] Java bridge did not answer on port %BRIDGE_PORT%. Check the EcoPulse-Java-Bridge window for the error.
    pause
    exit /b 1
)
timeout /t 1 /nobreak >nul
goto :wait_bridge

:bridge_ready
echo [EcoPulse 3D] Java bridge is ONLINE (200 OK).

cd /d "%~dp0gui-3d"
if not exist "node_modules" (
    echo [EcoPulse 3D] Installing frontend packages...
    call npm install
    if errorlevel 1 (
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
)

echo [EcoPulse 3D] Launching Vite 3D GUI at http://localhost:5173 ...
call npm run dev -- --open

endlocal