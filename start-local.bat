@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Запуск локального сервера для сайта "Даша и Миша 2026"...
echo Открой в браузере: http://localhost:8080
echo Чтобы остановить сервер — закрой это окно.
python -c "import http.server as http, webbrowser; server = http.ThreadingHTTPServer(('127.0.0.1', 8080), http.SimpleHTTPRequestHandler); webbrowser.open('http://localhost:8080/'); server.serve_forever()"
if errorlevel 1 pause
