@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul 2>&1

REM ============================================================
REM  Corporate Communication Hub — إيقاف التطوير
REM  الاستخدام: scripts\stop-dev.bat
REM  لا يحذف volumes إلا بطلب صريح.
REM ============================================================

set "ROOT=%~dp0.."
cd /d "%ROOT%"

echo.
echo ============================================================
echo   CCH — إيقاف بيئة التطوير
echo ============================================================
echo.

echo سيتم محاولة إيقاف العمليات على المنافذ 3000 و 4000 فقط.
echo تحذير: taskkill قد يؤثر على عمليات أخرى تستخدم نفس المنافذ.
echo.

set /p STOP_PORTS="إيقاف عمليات المنافذ 3000 و 4000؟ Y/N: "
if /i "%STOP_PORTS%"=="Y" (
  call :kill_port 3000 "Frontend"
  call :kill_port 4000 "Backend"
) else (
  echo [INFO] تم تخطي إيقاف Node على المنافذ.
)

echo.
set /p STOP_DOCKER="إيقاف حاويات docker compose (postgres/redis)؟ Y/N: "
if /i "%STOP_DOCKER%"=="Y" (
  where docker >nul 2>&1
  if %ERRORLEVEL%==0 (
    docker compose down
    if %ERRORLEVEL%==0 (
      echo [OK] تم إيقاف الحاويات (البيانات محفوظة في volumes)
    ) else (
      echo [WARNING] فشل docker compose down
    )
    echo.
    set /p REMOVE_VOL="حذف volumes (يحذف بيانات PostgreSQL)؟ Y/N: "
    if /i "!REMOVE_VOL!"=="Y" (
      docker compose down -v
      echo [WARNING] تم حذف volumes — ستحتاج migrate و seed عند التشغيل التالي.
    )
  ) else (
    echo [WARNING] docker غير متوفر
  )
) else (
  echo [INFO] تم الإبقاء على Docker Compose.
)

echo.
echo ملاحظة: لم يُستخدم taskkill /F /IM node.exe العام — فقط PIDs على المنافذ المحددة.
echo.
pause
exit /b 0

:kill_port
set "PORT=%~1"
set "LABEL=%~2"
set "KILLED=0"
for /f "tokens=5" %%P in ('netstat -ano 2^>nul ^| findstr ":%PORT% " ^| findstr "LISTENING"') do (
  echo [INFO] إيقاف %LABEL% PID %%P على المنفذ %PORT%
  taskkill /PID %%P /F >nul 2>&1
  if !ERRORLEVEL!==0 set "KILLED=1"
)
if "%KILLED%"=="0" (
  echo [INFO] لا توجد عملية تستمع على المنفذ %PORT%
)
goto :eof
