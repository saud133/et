@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul 2>&1

REM ============================================================
REM  Corporate Communication Hub — فحص المتطلبات (تقرير فقط)
REM  الاستخدام: scripts\check-requirements.bat
REM  لا يثبت أي شيء.
REM ============================================================

set "ROOT=%~dp0.."
cd /d "%ROOT%"

echo.
echo ============================================================
echo   CCH — تقرير فحص المتطلبات (Windows)
echo   المجلد: %CD%
echo   التاريخ: %DATE% %TIME%
echo ============================================================
echo.

set /a OK_COUNT=0
set /a WARN_COUNT=0
set /a MISS_COUNT=0

call :check_cmd "Node.js" "node" "--version"
call :check_cmd "npm" "npm" "--version"
call :check_cmd "Git" "git" "--version"
call :check_cmd "PowerShell" "powershell" "-NoProfile -Command exit 0"
call :check_cmd "Docker CLI" "docker" "--version"

echo --- Docker Compose ---
docker compose version >nul 2>&1
if %ERRORLEVEL%==0 (
  for /f "delims=" %%V in ('docker compose version 2^>nul') do set "DC_VER=%%V"
  call :ok "Docker Compose" "!DC_VER!"
) else (
  docker-compose --version >nul 2>&1
  if !ERRORLEVEL!==0 (
    for /f "delims=" %%V in ('docker-compose --version 2^>nul') do call :ok "Docker Compose" "%%V"
  ) else (
    call :missing "Docker Compose" "غير متوفر — ثبّت Docker Desktop"
  )
)

echo --- Docker Desktop (daemon) ---
docker info >nul 2>&1
if %ERRORLEVEL%==0 (
  call :ok "Docker Desktop" "يعمل — daemon متصل"
) else (
  call :warning "Docker Desktop" "غير شغال أو غير متصل — افتح Docker Desktop وانتظر حتى يصبح جاهزًا"
)

call :check_cmd "Ollama" "ollama" "--version"

echo.
echo --- ملفات المشروع ---
call :check_file "package.json" "package.json"
call :check_file "backend/package.json" "backend\package.json"
call :check_file "frontend/package.json" "frontend\package.json"
call :check_file "docker-compose.yml" "docker-compose.yml"
call :check_file "backend/.env" "backend\.env"
call :check_file "frontend/.env.local" "frontend\.env.local"

echo.
echo --- المنافذ ---
call :check_port 3000 "Frontend (Next.js)" "warn_if_used"
call :check_port 4000 "Backend (API)" "warn_if_used"
call :check_port 5433 "PostgreSQL (Docker host)" "warn_if_free"
call :check_port 6379 "Redis (Docker)" "warn_if_free"
call :check_port 11434 "Ollama" "warn_if_free"

echo.
echo --- فحص HTTP (إن كانت الخدمات شغالة) ---
call :check_http "Backend health" "http://localhost:4000/api/v1/health"
call :check_http "AI health (Ollama)" "http://localhost:4000/api/v1/ai/health"

echo.
echo ============================================================
echo   الملخص
echo   [OK]      : %OK_COUNT%
echo   [WARNING] : %WARN_COUNT%
echo   [MISSING] : %MISS_COUNT%
echo ============================================================
echo.
echo ملاحظات:
echo   - PostgreSQL في Docker يستمع على المنفذ 5433 من الجهاز المضيف.
echo   - DATABASE_URL في backend\.env يجب أن يستخدم localhost:5433
echo   - هذا السكربت لا يثبت أي أدوات — استخدم scripts\setup-windows.bat
echo.
pause
exit /b 0

REM ---------- helpers ----------

:check_cmd
set "LABEL=%~1"
set "BIN=%~2"
set "ARGS=%~3"
where %BIN% >nul 2>&1
if %ERRORLEVEL%==0 (
  for /f "delims=" %%V in ('%BIN% %ARGS% 2^>nul') do (
    call :ok "%LABEL%" "%%V"
    goto :eof
  )
  call :ok "%LABEL%" "مثبت"
) else (
  call :missing "%LABEL%" "غير موجود في PATH"
)
goto :eof

:check_file
set "LABEL=%~1"
set "PATHFILE=%~2"
if exist "%PATHFILE%" (
  call :ok "%LABEL%" "موجود"
) else (
  call :missing "%LABEL%" "غير موجود — %PATHFILE%"
)
goto :eof

:check_port
set "PORT=%~1"
set "LABEL=%~2"
set "MODE=%~3"
set "FOUND=0"
for /f "tokens=5" %%P in ('netstat -ano 2^>nul ^| findstr ":%PORT% " ^| findstr "LISTENING"') do set "FOUND=1"
if "%FOUND%"=="1" (
  if /i "%MODE%"=="warn_if_used" (
    call :warning "%LABEL% (:%PORT%)" "مستخدم — قد يتعارض مع التشغيل المحلي"
  ) else (
    call :ok "%LABEL% (:%PORT%)" "يستمع"
  )
) else (
  if /i "%MODE%"=="warn_if_free" (
    call :warning "%LABEL% (:%PORT%)" "غير مستخدم — الخدمة قد لا تكون شغالة"
  ) else (
    call :ok "%LABEL% (:%PORT%)" "متاح"
  )
)
goto :eof

:check_http
set "LABEL=%~1"
set "URL=%~2"
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri '%URL%' -TimeoutSec 4 -UseBasicParsing; if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 300) { exit 0 } else { exit 2 } } catch { exit 1 }" >nul 2>&1
if %ERRORLEVEL%==0 (
  call :ok "%LABEL%" "%URL% — يستجيب"
) else if %ERRORLEVEL%==2 (
  call :warning "%LABEL%" "%URL% — استجابة غير ناجحة"
) else (
  call :warning "%LABEL%" "%URL% — غير متاح (الخدمة قد لا تكون شغالة)"
)
goto :eof

:ok
set /a OK_COUNT+=1
echo [OK]      %~1 — %~2
goto :eof

:warning
set /a WARN_COUNT+=1
echo [WARNING] %~1 — %~2
goto :eof

:missing
set /a MISS_COUNT+=1
echo [MISSING] %~1 — %~2
goto :eof
