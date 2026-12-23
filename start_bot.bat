@echo off
cd /d "%~dp0"
:loop
python bot.py >> bot.out.log 2>&1
timeout /t 3 /nobreak >nul
goto loop
