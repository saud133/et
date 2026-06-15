@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul 2>&1

REM ============================================================
REM  Corporate Communication Hub — إعداد Windows (أول مرة)
REM  الاستخدام: scripts\setup-windows.bat
REM  يفضّل تشغيل CMD كمسؤول إذا فشل winget أو Docker.
REM ============================================================

set "ROOT=%~dp0.."
cd /d "%ROOT%"

echo.
echo ============================================================
echo   CCH — إعداد المشروع على Windows
echo   المجلد: %CD%
echo ============================================================
echo.

call :step "التحقق من winget"
where winget >nul 2>&1
if %ERRORLEVEL% neq 0 (
  echo [WARNING] winget غير متوفر — ثبّت الأدوات يدويًا أو حدّث Windows App Installer.
  echo           رابط: https://aka.ms/getwinget
  goto :after_winget
)
call :ok "winget متوفر"

call :step "تثبيت المتطلبات عبر winget (إن لزم)"
call :install_if_missing node "OpenJS.NodeJS.LTS" "Node.js LTS"
call :install_if_missing git "Git.Git" "Git"
call :install_if_missing docker "Docker.DockerDesktop" "Docker Desktop"
call :install_if_missing ollama "Ollama.Ollama" "Ollama"

:after_winget
where docker >nul 2>&1
if %ERRORLEVEL%==0 (
  echo.
  echo [INFO] إذا ثبّت Docker للتو: افتح Docker Desktop وانتظر حتى يصبح جاهزًا.
  echo        ثم أعد تشغيل هذا السكربت إذا فشل docker compose.
  echo.
)

call :step "تثبيت اعتماديات npm"
call npm install
if %ERRORLEVEL% neq 0 (
  call :fail "فشل npm install"
  goto :end_pause
)

call :step "إعداد ملفات البيئة"
if not exist ".env" (
  if exist "ENV.EXAMPLE" (
    copy /Y "ENV.EXAMPLE" ".env" >nul
    call :ok "تم نسخ ENV.EXAMPLE إلى .env"
  )
)

if not exist "backend\.env" (
  if exist "backend\.env.example" (
    copy /Y "backend\.env.example" "backend\.env" >nul
    call :ok "تم نسخ backend\.env.example إلى backend\.env"
  ) else if exist "ENV.EXAMPLE" (
    copy /Y "ENV.EXAMPLE" "backend\.env" >nul
    call :ok "تم نسخ ENV.EXAMPLE إلى backend\.env"
  ) else (
    call :fail "لا يوجد ENV.EXAMPLE أو backend\.env.example"
    goto :end_pause
  )
  REM PostgreSQL في Docker يُعرَض على المنفذ 5433 من المضيف
  powershell -NoProfile -Command "(Get-Content -LiteralPath 'backend\.env' -Raw) -replace 'localhost:5432','localhost:5433' | Set-Content -LiteralPath 'backend\.env' -NoNewline" >nul 2>&1
  echo [INFO] تم ضبط DATABASE_URL على المنفذ 5433 (مطابق لـ docker-compose.yml)
) else (
  call :ok "backend\.env موجود — لم يُستبدل"
)

if not exist "frontend\.env.local" (
  (
    echo NEXT_PUBLIC_API_URL=http://localhost:4000
    echo API_INTERNAL_URL=http://localhost:4000
  ) > "frontend\.env.local"
  call :ok "تم إنشاء frontend\.env.local"
) else (
  call :ok "frontend\.env.local موجود"
)

call :step "تشغيل Docker Compose (PostgreSQL + Redis)"
docker info >nul 2>&1
if %ERRORLEVEL% neq 0 (
  call :fail "Docker Desktop غير شغال — افتحه ثم أعد تشغيل هذا السكربت"
  goto :end_pause
)
docker compose up -d
if %ERRORLEVEL% neq 0 (
  call :fail "فشل docker compose up -d"
  goto :end_pause
)
call :ok "حاويات Docker تعمل"

call :step "Prisma generate"
call npm run db:generate
if %ERRORLEVEL% neq 0 (
  call :fail "فشل db:generate"
  goto :end_pause
)

call :step "Prisma migrate"
call npm run db:migrate
if %ERRORLEVEL% neq 0 (
  echo.
  echo [WARNING] فشلت migrations — قد يكون هناك drift أو تعارض في قاعدة التطوير.
  echo.
  set /p RESET_CHOICE="هل تريد إعادة ضبط قاعدة التطوير؟ سيتم حذف البيانات. Y/N: "
  if /i "!RESET_CHOICE!"=="Y" (
    echo [INFO] تشغيل prisma migrate reset --force ...
    pushd backend
    call npx prisma migrate reset --force
    set "RESET_ERR=!ERRORLEVEL!"
    popd
    if !RESET_ERR! neq 0 (
      call :fail "فشل prisma migrate reset"
      goto :end_pause
    )
    call :step "إعادة البذور بعد reset"
    call npm run db:seed
    if !ERRORLEVEL! neq 0 (
      call :fail "فشل db:seed بعد reset"
      goto :end_pause
    )
  ) else (
    echo [INFO] تم تخطي reset — أصلح المشكلة يدويًا ثم أعد migrate.
    goto :end_pause
  )
) else (
  call :step "Prisma seed"
  call npm run db:seed
  if %ERRORLEVEL% neq 0 (
    call :fail "فشل db:seed"
    goto :end_pause
  )
)

echo.
echo ============================================================
echo   اكتمل الإعداد بنجاح.
echo   الخطوة التالية:
echo     1. ollama pull qwen2.5:3b
echo     2. scripts\start-dev.bat
echo   أو: npm run start:windows
echo ============================================================
echo.
goto :end_pause

REM ---------- helpers ----------

:install_if_missing
set "BIN=%~1"
set "WINGET_ID=%~2"
set "LABEL=%~3"
where %BIN% >nul 2>&1
if %ERRORLEVEL%==0 (
  call :ok "%LABEL% مثبت مسبقًا"
  goto :eof
)
where winget >nul 2>&1
if %ERRORLEVEL% neq 0 goto :eof
echo [INFO] تثبيت %LABEL% عبر winget ...
winget install --id %WINGET_ID% -e --accept-source-agreements --accept-package-agreements
if /i "%BIN%"=="docker" (
  echo [INFO] بعد تثبيت Docker Desktop: أعد تشغيل الجهاز إن طُلب، ثم افتح التطبيق.
)
goto :eof

:step
echo.
echo --- %~1 ---
goto :eof

:ok
echo [OK] %~1
goto :eof

:fail
echo [ERROR] %~1
goto :eof

:end_pause
pause
exit /b 0
