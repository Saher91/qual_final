@echo off
echo Starting the exam server...
cd %~dp0
python src/pages/app.py
pause 