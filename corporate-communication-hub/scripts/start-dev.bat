@echo off
setlocal EnableExtensions
chcp 65001 >nul 2>&1

REM ============================================================
REM  Corporate Communication Hub — تشغيل التطوير
REM  الاستخدام: scripts\start-dev.bat
REM ============================================================

set "PROJECT_ROOT=%~dp0.."
for %%I in ("%PROJECT_ROOT%") do set "PROJECT_ROOT=%%~fI"
cd /d "%PROJECT_ROOT%"

echo.
echo ============================================================
echo   CCH — تشغيل بيئة التطوير
echo   المجلد: %CD%
echo ============================================================
echo.

if not exist "package.json" (
  echo [ERROR] شغّل السكربت من جذر المشروع أو عبر scripts\start-dev.bat
  pause
  exit /b 1
)

if not exist "backend\.env" (
  echo [WARNING] backend\.env غير موجود — شغّل scripts\setup-windows.bat أولًا.
  pause
  exit /b 1
)

echo --- Docker Compose ---
where docker >nul 2>&1
if %ERRORLEVEL%==0 (
  docker info >nul 2>&1
  if %ERRORLEVEL%==0 (
    docker compose up -d
    if %ERRORLEVEL%==0 (
      echo [OK] Docker Compose يعمل
    ) else (
      echo [WARNING] فشل docker compose up -d — تحقق من Docker Desktop
    )
  ) else (
    echo [WARNING] Docker Desktop غير شغال — قاعدة البيانات قد لا تعمل
  )
) else (
  echo [WARNING] docker غير موجود في PATH
)

echo.
echo --- تشغيل Backend و Frontend في نافذتين منفصلتين ---
start "CCH Backend" cmd /k "cd /d ""%PROJECT_ROOT%"" && npm run dev:backend"
if errorlevel 1 (
  echo [ERROR] فشل فتح نافذة Backend
  pause
  exit /b 1
)
timeout /t 2 /nobreak >nul
start "CCH Frontend" cmd /k "cd /d ""%PROJECT_ROOT%"" && npm run dev:frontend"
if errorlevel 1 (
  echo [ERROR] فشل فتح نافذة Frontend
  pause
  exit /b 1
)

echo [OK] تم فتح نوافذ التطوير
echo      Backend  : http://localhost:4000
echo      Frontend : http://localhost:3000
echo      Health   : http://localhost:4000/api/v1/health
echo.

timeout /t 3 /nobreak >nul
start "" "http://localhost:3000"

echo.
pause
exit /b 0
