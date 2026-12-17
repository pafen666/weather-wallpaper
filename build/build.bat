@echo off
chcp 65001 >nul
setlocal

echo [1/3] Checking Node.js...
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js not found. Please install Node.js 18+ from https://nodejs.org/
  exit /b 1
)
node -v

echo [2/3] Installing dependencies...
call npm install --no-audit --no-fund
if errorlevel 1 exit /b 1

echo [3/3] Building Windows installers...
call npm run dist
if errorlevel 1 exit /b 1

echo.
echo Build finished. Artifacts are in the dist\ folder:
echo   天气壁纸-1.0.0-x64.exe
echo   天气壁纸-1.0.0-ia32.exe
echo   天气壁纸-1.0.0-便携版.exe
endlocal
