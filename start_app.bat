@echo off
setlocal EnableExtensions
set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"

echo ============================================================
echo   Smart Booking ^& Live Queue SaaS Portal - Launcher
echo ============================================================

REM 1. Ensure Backend Virtual Environment
if not exist "%ROOT_DIR%\backend\.venv\Scripts\python.exe" (
    echo [1/4] Creating Python virtual environment...
    python -m venv "%ROOT_DIR%\backend\.venv"
    if errorlevel 1 (
        echo ERROR: Failed to create Python virtual environment.
        exit /b 1
    )
    echo [1/4] Installing backend dependencies...
    "%ROOT_DIR%\backend\.venv\Scripts\python.exe" -m pip install -r "%ROOT_DIR%\backend\requirements.txt"
    if errorlevel 1 (
        echo ERROR: Failed to install backend dependencies.
        exit /b 1
    )
) else (
    echo [1/4] Backend virtual environment ready.
)

REM 2. Ensure Frontend node_modules
if not exist "%ROOT_DIR%\frontend\node_modules" (
    echo [2/4] Installing frontend npm dependencies...
    pushd "%ROOT_DIR%\frontend"
    call npm install
    if errorlevel 1 (
        popd
        echo ERROR: Failed to install frontend dependencies.
        exit /b 1
    )
    popd
) else (
    echo [2/4] Frontend node_modules ready.
)

REM 3. Launch FastAPI Backend on port 8000
echo [3/4] Starting FastAPI Backend on http://127.0.0.1:8000 ...
start "SmartQueue Backend (8000)" /D "%ROOT_DIR%\backend" "%ROOT_DIR%\backend\.venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000

REM 4. Launch Vite React Frontend on port 5173
echo [4/4] Starting React Frontend on http://localhost:5173 ...
start "SmartQueue Frontend (5173)" /D "%ROOT_DIR%\frontend" cmd /c "npm run dev -- --port 5173"

REM Wait briefly for servers to bind (ping works even when stdin is redirected)
ping -n 5 127.0.0.1 >nul

echo.
echo ============================================================
echo   SmartQueue Portal is Running!
echo   Public Booking Portal : http://localhost:5173/
echo   Live TV Queue Board   : http://localhost:5173/queue-display
echo   Admin Dashboard Login : http://localhost:5173/admin/login
echo     Demo Credentials    : admin@smartqueue.in / admin123
echo   Backend API Docs      : http://127.0.0.1:8000/docs
echo ============================================================
echo.

if not defined SMARTQUEUE_NO_BROWSER (
    start "" "http://localhost:5173"
)

endlocal
exit /b 0
