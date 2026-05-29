@echo off
echo ═══════════════════════════════════════════════════
echo   Al-Barkat POS — Windows Installer Build Script
echo ═══════════════════════════════════════════════════
echo.

:: Step 1 — Compile backend TypeScript
echo [1/5] Compiling backend TypeScript...
cd backend
call npm run build
if %ERRORLEVEL% NEQ 0 ( echo ERROR: Backend build failed. && exit /b 1 )
cd ..
echo       Done.
echo.

:: Step 2 — Build frontend
echo [2/5] Building React frontend...
cd frontend
call npm run build
if %ERRORLEVEL% NEQ 0 ( echo ERROR: Frontend build failed. && exit /b 1 )
cd ..
echo       Done.
echo.

:: Step 3 — Remove backend dev-dependencies to shrink installer size
echo [3/5] Pruning backend dev-dependencies...
cd backend
call npm prune --omit=dev
if %ERRORLEVEL% NEQ 0 ( echo ERROR: npm prune failed. && exit /b 1 )
cd ..
echo       Done.
echo.

:: Step 4 — Install root Electron dependencies
echo [4/5] Installing Electron and electron-builder...
call npm install
if %ERRORLEVEL% NEQ 0 ( echo ERROR: npm install failed. && exit /b 1 )
echo       Done.
echo.

:: Step 5 — Build Windows installer
echo [5/5] Building Windows installer...
call npx electron-builder --win --x64
if %ERRORLEVEL% NEQ 0 ( echo ERROR: electron-builder failed. && exit /b 1 )
echo       Done.
echo.

:: Restore dev-dependencies after packaging
echo Restoring backend dev-dependencies...
cd backend
call npm install
cd ..

echo.
echo ═══════════════════════════════════════════════════
echo   SUCCESS! Installer is in: dist-electron\
echo ═══════════════════════════════════════════════════
echo.
pause
