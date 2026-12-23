@echo off
setlocal
cd /d "%~dp0"
set "CARGO=cargo.exe"
where cargo.exe >nul 2>nul
if errorlevel 1 (
  set "CARGO=%USERPROFILE%\.cargo\bin\cargo.exe"
  if not exist "%USERPROFILE%\.cargo\bin\cargo.exe" (
    echo Rust not found. Install Rust from https://rustup.rs/ and reopen this file.
    pause
    exit /b 1
  )
)
"%CARGO%" build --manifest-path tools\Cargo.toml --target-dir tools\target --release --locked --offline --bin md-game
if errorlevel 1 "%CARGO%" build --manifest-path tools\Cargo.toml --target-dir tools\target --release --locked --bin md-game
if errorlevel 1 (
  echo Could not build the local game launcher. Close any running Rust launcher and try again.
  pause
  exit /b 1
)
tools\target\release\md-game.exe %*
if errorlevel 1 (
  pause
  exit /b 1
)
