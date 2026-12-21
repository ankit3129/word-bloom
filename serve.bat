@echo off
rem Serves this folder at http://127.0.0.1:8080/
cd /d "%~dp0"
start "" http://127.0.0.1:8080/
python -m http.server 8080 --bind 127.0.0.1
