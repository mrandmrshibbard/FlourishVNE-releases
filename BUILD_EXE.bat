@echo off
setlocal

net session >nul 2>&1
if %errorLevel% neq 0 (
    echo ====================================
    echo  Flourish Visual Novel Engine - Build Desktop App
    echo ====================================
    echo.
    echo This script needs to run as Administrator.
    echo Requesting elevated privileges...
    echo.
    powershell -Command "Start-Process '%~f0' -Verb RunAs"
    exit /b
)

cd /d "%~dp0"

set "APP_VERSION=unknown"
for /f "usebackq delims=" %%v in (`node -p "require('./package.json').version" 2^>nul`) do set "APP_VERSION=%%v"

echo ====================================
echo  Flourish Visual Novel Engine - Build Desktop App
echo ====================================
echo.
echo Running with Administrator privileges.
echo Working directory: %CD%
echo.
echo This will build the complete Windows .exe file.
echo The process includes:
echo - Building standalone game engine
echo - Generating engine bundle
echo - Building React app
echo - Packaging Electron app
echo.
echo Estimated time: 3-7 minutes
echo.

echo Clearing electron-builder cache (fixing symlink issues)...
if exist "%LOCALAPPDATA%\electron-builder\Cache\winCodeSign" (
    rmdir /s /q "%LOCALAPPDATA%\electron-builder\Cache\winCodeSign" 2>nul
    echo Cache cleared.
) else (
    echo Cache already clean.
)
echo.

if exist "release\win-unpacked" (
    echo Removing previous unpacked build...
    rmdir /s /q "release\win-unpacked"
)
echo.

pause

echo.
echo Building complete application with all dependencies...
call npm run dist

if errorlevel 1 (
    echo.
    echo ERROR: Electron build failed!
    echo Check the error messages above.
    pause
    exit /b 1
)

echo.
echo ====================================
echo  BUILD COMPLETE!
echo ====================================
echo.
echo Your desktop app installer is ready:
echo Location: release\Flourish-VNE-Setup-%APP_VERSION%-x64.exe
echo.
echo You can now:
echo 1. Test it by running the installer (it installs, then launches)
echo 2. Upload it to itch.io
echo 3. Share it with others!
echo.
echo File size: much smaller than before (4.5.7 was ~2 GB); Android tools now download on first Android build
echo.
pause
