@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul 2>&1

REM ============================================================
REM  Corporate Communication Hub — تثبيت وتشغيل بنقرة واحدة
REM  للمستخدم غير التقني — شغّل من جذر المشروع (نقر مزدوج)
REM ============================================================

title CCH — تثبيت وتشغيل المشروع
set "PROJECT_ROOT=%~dp0"
for %%I in ("%PROJECT_ROOT%") do set "PROJECT_ROOT=%%~fI"
cd /d "%PROJECT_ROOT%"

echo.
echo ============================================================
echo   Corporate Communication Hub (CCH)
echo   تثبيت المتطلبات وتشغيل المشروع
echo ============================================================
echo.
echo هذا الملف سيقوم بتثبيت متطلبات مشروع CCH وتشغيله.
echo قد يحتاج Docker إلى صلاحيات مسؤول أو إعادة تشغيل.
echo.
echo المجلد: %CD%
echo.
timeout /t 3 /nobreak >nul

REM --- 2) فحص صلاحيات المسؤول ---
call :check_admin

REM --- 3) فحص winget ---
echo --- فحص winget ---
where winget >nul 2>&1
if %ERRORLEVEL% neq 0 (
  echo.
  echo [خطأ] winget غير متوفر على هذا الجهاز.
  echo.
  echo يرجى تثبيت "App Installer" من Microsoft Store ثم إعادة تشغيل هذا الملف.
  echo الرابط: https://aka.ms/getwinget
  echo.
  pause
  exit /b 1
)
echo [OK] winget متوفر
echo.

REM --- 4) Node.js ---
call :ensure_tool node "OpenJS.NodeJS.LTS" "Node.js LTS"
if not defined NODE_OK (
  echo.
  echo [خطأ] Node.js غير متوفر. أغلق هذه النافذة وافتح CMD جديدًا ثم أعد تشغيل الملف.
  pause
  exit /b 1
)

REM --- 5) Git ---
call :ensure_tool git "Git.Git" "Git"

REM --- 6) Docker ---
set "DOCKER_WAS_MISSING=0"
where docker >nul 2>&1
if %ERRORLEVEL% neq 0 set "DOCKER_WAS_MISSING=1"
call :ensure_tool docker "Docker.DockerDesktop" "Docker Desktop"
if %DOCKER_WAS_MISSING%==1 (
  echo [INFO] تم تثبيت Docker Desktop — قد تحتاج إعادة تشغيل الجهاز لاحقًا.
)
call :wait_for_docker
if not defined DOCKER_OK (
  echo.
  echo افتح Docker Desktop يدويًا وانتظر حتى يعمل، ثم أعد تشغيل هذا الملف.
  pause
  exit /b 1
)

REM --- 7) Ollama ---
set "OLLAMA_WAS_MISSING=0"
where ollama >nul 2>&1
if %ERRORLEVEL% neq 0 set "OLLAMA_WAS_MISSING=1"
call :ensure_tool ollama "Ollama.Ollama" "Ollama"
call :start_ollama
call :pull_ollama_model

REM --- 8-10) npm + env ---
echo.
echo --- تثبيت حزم المشروع (npm install) ---
call npm install
if %ERRORLEVEL% neq 0 (
  echo [خطأ] فشل npm install — تحقق من الاتصال بالإنترنت.
  pause
  exit /b 1
)
echo [OK] npm install

call :setup_env_files

REM --- 11) Docker Compose ---
echo.
echo --- تشغيل PostgreSQL و Redis (Docker) ---
docker compose up -d
if %ERRORLEVEL% neq 0 (
  echo [خطأ] فشل docker compose up -d
  pause
  exit /b 1
)

REM --- 12) انتظار المنافذ ---
call :wait_for_ports
if not defined PORTS_OK (
  echo [خطأ] PostgreSQL ^(5433^) أو Redis ^(6379^) لم يصبحا جاهزين خلال 60 ثانية.
  echo تأكد أن Docker Desktop يعمل ثم أعد تشغيل هذا الملف.
  pause
  exit /b 1
)

REM --- 13-14) Prisma ---
echo.
echo --- إعداد قاعدة البيانات ---
call npm run db:generate
if %ERRORLEVEL% neq 0 (
  echo [خطأ] فشل db:generate
  pause
  exit /b 1
)

call npm run db:migrate
if %ERRORLEVEL% neq 0 (
  echo.
  echo [تحذير] فشلت migrations — قد تكون قاعدة التطوير بحاجة إعادة ضبط.
  echo.
  set /p RESET_CHOICE="قاعدة التطوير تحتاج إعادة ضبط وسيتم حذف بياناتها. هل توافق؟ Y/N: "
  if /i "!RESET_CHOICE!"=="Y" (
    pushd backend
    call npx prisma migrate reset --force
    set "RESET_ERR=!ERRORLEVEL!"
    popd
    if !RESET_ERR! neq 0 (
      echo [خطأ] فشل prisma migrate reset
      pause
      exit /b 1
    )
    call npm run db:seed
    if !ERRORLEVEL! neq 0 (
      echo [خطأ] فشل db:seed بعد reset
      pause
      exit /b 1
    )
  ) else (
    echo.
    echo [INFO] تم رفض إعادة الضبط — قد يفشل تشغيل المشروع.
    echo شغّل scripts\check-requirements.bat للتشخيص.
    pause
    exit /b 1
  )
) else (
  call npm run db:seed
  if %ERRORLEVEL% neq 0 (
    echo [خطأ] فشل db:seed
    pause
    exit /b 1
  )
)

REM --- 15) تشغيل المشروع ---
echo.
echo --- تشغيل Backend و Frontend ---
start "CCH Backend" cmd /k "cd /d ""%PROJECT_ROOT%"" && npm run dev:backend"
if errorlevel 1 (
  echo [ERROR] فشل فتح نافذة Backend
  pause
  exit /b 1
)
start "CCH Frontend" cmd /k "cd /d ""%PROJECT_ROOT%"" && npm run dev:frontend"
if errorlevel 1 (
  echo [ERROR] فشل فتح نافذة Frontend
  pause
  exit /b 1
)
echo [INFO] انتظار 8 ثوانٍ قبل فتح المتصفح...
timeout /t 8 /nobreak >nul
start "" "http://localhost:3000"

REM --- 16) ملخص نهائي ---
echo.
echo ============================================================
echo   تم تشغيل المشروع بنجاح
echo ============================================================
echo.
echo   الواجهة:     http://localhost:3000
echo   API:          http://localhost:4000
echo   صحة النظام:   http://localhost:4000/api/v1/health
echo   صحة AI:       http://localhost:4000/api/v1/ai/health
echo.
echo   حسابات تجريبية (بعد db:seed):
echo     admin@al-afaq.local  /  Password123!
echo     super@cch.local      /  Password123!
echo.
echo   للتشغيل لاحقًا: scripts\start-dev.bat
echo   إذا لم يعمل شيء: scripts\check-requirements.bat
echo.
echo   لا تغلق نوافذ "CCH Backend" و "CCH Frontend" أثناء الاستخدام.
echo ============================================================
echo.
pause
exit /b 0

REM ============================================================
REM  الدوال المساعدة
REM ============================================================

:check_admin
net session >nul 2>&1
if %ERRORLEVEL%==0 (
  echo [OK] يعمل بصلاحيات المسؤول (Administrator)
) else (
  echo [تحذير] لا يعمل كمسؤول — قد يفشل تثبيت Docker Desktop.
  echo          إذا فشل التثبيت: انقر يمين على الملف ^> تشغيل كمسؤول
)
echo.
goto :eof

:refresh_path
for /f "tokens=2*" %%a in ('reg query "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment" /v Path 2^>nul') do set "SYSPATH=%%b"
for /f "tokens=2*" %%a in ('reg query "HKCU\Environment" /v Path 2^>nul') do set "USERPATH=%%b"
if defined SYSPATH set "PATH=%SYSPATH%"
if defined USERPATH set "PATH=%PATH%;%USERPATH%"
goto :eof

:ensure_tool
set "BIN=%~1"
set "WINGET_ID=%~2"
set "LABEL=%~3"
set "TOOL_OK=0"

where %BIN% >nul 2>&1
if %ERRORLEVEL%==0 (
  echo [OK] %LABEL% مثبت مسبقًا
  if /i "%BIN%"=="node" set "NODE_OK=1"
  goto :eof
)

echo [INFO] تثبيت %LABEL% عبر winget ...
winget install --id %WINGET_ID% -e --accept-package-agreements --accept-source-agreements
call :refresh_path

where %BIN% >nul 2>&1
if %ERRORLEVEL%==0 (
  echo [OK] تم تثبيت %LABEL%
  if /i "%BIN%"=="node" set "NODE_OK=1"
  goto :eof
)

REM محاولة مسارات شائعة بعد التثبيت
if /i "%BIN%"=="node" (
  if exist "%ProgramFiles%\nodejs\node.exe" (
    set "PATH=%ProgramFiles%\nodejs;%PATH%"
    set "NODE_OK=1"
    echo [OK] تم العثور على Node في Program Files
    goto :eof
  )
)
if /i "%BIN%"=="git" (
  if exist "%ProgramFiles%\Git\cmd\git.exe" (
    set "PATH=%ProgramFiles%\Git\cmd;%PATH%"
    echo [OK] تم العثور على Git في Program Files
    goto :eof
  )
)
if /i "%BIN%"=="docker" (
  if exist "%ProgramFiles%\Docker\Docker\resources\bin\docker.exe" (
    set "PATH=%ProgramFiles%\Docker\Docker\resources\bin;%PATH%"
    echo [OK] تم العثور على Docker CLI
    goto :eof
  )
)

echo [تحذير] %LABEL% قد يكون مثبتًا لكن غير ظاهر في PATH.
echo          أغلق CMD وافتحه من جديد ثم أعد تشغيل هذا الملف.
goto :eof

:wait_for_docker
echo.
echo --- انتظار Docker Desktop (حتى 5 دقائق) ---

if exist "%ProgramFiles%\Docker\Docker\Docker Desktop.exe" (
  tasklist /FI "IMAGENAME eq Docker Desktop.exe" 2>nul | find /I "Docker Desktop.exe" >nul
  if %ERRORLEVEL% neq 0 (
    echo [INFO] تشغيل Docker Desktop...
    start "" "%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
  )
)

set /a DOCKER_WAIT=0
:docker_wait_loop
docker ps >nul 2>&1
if %ERRORLEVEL%==0 (
  set "DOCKER_OK=1"
  echo [OK] Docker يعمل
  goto :eof
)
set /a DOCKER_WAIT+=1
if %DOCKER_WAIT% geq 30 (
  set "DOCKER_OK="
  echo [خطأ] انتهت مهلة انتظار Docker (5 دقائق).
  goto :eof
)
echo   ... انتظار Docker (%DOCKER_WAIT%/30^) — قد يستغرق دقيقتين بعد أول تثبيت
timeout /t 10 /nobreak >nul
goto docker_wait_loop

:start_ollama
echo.
echo --- تشغيل Ollama ---
if exist "%LOCALAPPDATA%\Programs\Ollama\ollama app.exe" (
  tasklist /FI "IMAGENAME eq ollama.exe" 2>nul | find /I "ollama.exe" >nul
  if %ERRORLEVEL% neq 0 (
    start "" "%LOCALAPPDATA%\Programs\Ollama\ollama app.exe"
    timeout /t 5 /nobreak >nul
  )
)
where ollama >nul 2>&1
if %ERRORLEVEL%==0 (
  ollama list >nul 2>&1
  if !ERRORLEVEL! neq 0 (
    start /B "" ollama serve >nul 2>&1
    timeout /t 3 /nobreak >nul
  )
  echo [OK] Ollama جاهز أو قيد التشغيل
) else (
  echo [تحذير] ollama غير موجود في PATH — AI قد يعمل بوضع fallback
)
goto :eof

:pull_ollama_model
echo.
echo --- تحميل نموذج AI (qwen2.5:3b) — قد يستغرق دقائق ---
where ollama >nul 2>&1
if %ERRORLEVEL% neq 0 goto :pull_skip
ollama pull qwen2.5:3b
if %ERRORLEVEL%==0 (
  echo [OK] تم تحميل النموذج
) else (
  echo [تحذير] فشل تحميل النموذج — AI قد يعمل fallback أو يحتاج:
  echo          ollama pull qwen2.5:3b
)
:pull_skip
goto :eof

:setup_env_files
echo.
echo --- إعداد ملفات البيئة ---

if not exist ".env" (
  if exist "ENV.EXAMPLE" (
    copy /Y "ENV.EXAMPLE" ".env" >nul
    echo [OK] نسخ ENV.EXAMPLE إلى .env
  )
)

if not exist "backend\.env" (
  (
    echo DATABASE_URL="postgresql://cch:cch_dev_pass@127.0.0.1:5433/corporate_communication_hub?schema=public"
    echo NODE_ENV=development
    echo PORT=4000
    echo SESSION_SECRET="dev-session-secret-change-me"
    echo CSRF_SECRET="dev-csrf-secret-change-me"
    echo FRONTEND_URL=http://localhost:3000
    echo UPLOAD_DIR=./uploads
    echo MAX_UPLOAD_MB=10
    echo REDIS_URL=redis://localhost:6379
    echo AI_PROVIDER=ollama
    echo OLLAMA_BASE_URL=http://127.0.0.1:11434
    echo OLLAMA_MODEL=qwen2.5:3b
    echo OPENAI_API_KEY=
    echo OPENAI_BASE_URL=https://api.openai.com/v1
    echo EMPLOYEE_OFFERS_CRON_ENABLED=false
    echo EMPLOYEE_OFFERS_SOURCE_DELAY_MS=2500
  ) > "backend\.env"
  echo [OK] تم إنشاء backend\.env
) else (
  echo [OK] backend\.env موجود — لم يُستبدل
)

if not exist "frontend\.env.local" (
  (
    echo NEXT_PUBLIC_API_URL=http://localhost:4000
    echo API_INTERNAL_URL=http://localhost:4000
  ) > "frontend\.env.local"
  echo [OK] تم إنشاء frontend\.env.local
) else (
  echo [OK] frontend\.env.local موجود
)
goto :eof

:wait_for_ports
echo.
echo --- انتظار PostgreSQL (5433) و Redis (6379) — حتى 60 ثانية ---
set /a PORT_WAIT=0
set "PG_OK=0"
set "REDIS_OK=0"

:port_wait_loop
call :port_listening 5433 PG_OK
call :port_listening 6379 REDIS_OK
if "!PG_OK!"=="1" if "!REDIS_OK!"=="1" (
  set "PORTS_OK=1"
  echo [OK] PostgreSQL و Redis جاهزان
  goto :eof
)
set /a PORT_WAIT+=1
if %PORT_WAIT% geq 12 (
  set "PORTS_OK="
  if "!PG_OK!"=="0" echo [خطأ] المنفذ 5433 غير جاهز
  if "!REDIS_OK!"=="0" echo [خطأ] المنفذ 6379 غير جاهز
  goto :eof
)
timeout /t 5 /nobreak >nul
goto port_wait_loop

:port_listening
set "PPORT=%~1"
set "%~2=0"
for /f "tokens=5" %%P in ('netstat -ano 2^>nul ^| findstr ":%PPORT% " ^| findstr "LISTENING"') do (
  set "%~2=1"
)
goto :eof
