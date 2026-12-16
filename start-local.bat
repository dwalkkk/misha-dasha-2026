@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Запуск локального сервера для сайта "Даша и Миша 2026"...
echo Открой в браузере: http://localhost:8080
echo Чтобы остановить сервер — закрой это окно.
start "" "http://localhost:8080"
python -m http.server 8080
