@echo off
chcp 65001 >nul
echo ============================================================
echo   GhalamChin - Native Windows Font Manager (.exe Builder)
echo ============================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] Node.js not found. Please install Node.js LTS from https://nodejs.org
  pause
  exit /b 1
)

where cargo >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] Rust toolchain not found. Please install Rust from https://rustup.rs
  pause
  exit /b 1
)

echo [1/3] Installing frontend packages...
call npm install --legacy-peer-deps
if %errorlevel% neq 0 exit /b %errorlevel%

echo [2/3] Building optimized production frontend...
call npm run build
if %errorlevel% neq 0 exit /b %errorlevel%

echo [3/3] Compiling native Windows executable and NSIS installer (Tauri v2)...
call npx @tauri-apps/cli@2 build
if %errorlevel% neq 0 exit /b %errorlevel%

echo.
echo ============================================================
echo   DONE! Your native Windows app is ready at:
echo   src-tauri\target\release\ghalamchin.exe
echo   src-tauri\target\release\bundle\nsis\
echo ============================================================
pause
