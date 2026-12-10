@echo off
chcp 65001 >nul
title Basma Server
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js مش متثبت. نزّله من https://nodejs.org
  pause
  exit /b 1
)
echo.
echo  ♥  Basma server
echo  ------------------------------------------
echo  الموقع:          http://localhost:4173
echo  لوحة التحكم:     اضغط 10 ضغطات على الشاشة
echo  كلمة المرور:     1
echo  ------------------------------------------
echo  سيب الشاشة دي مفتوحة لحد ما تخلص.
echo.
node server\server.js
pause
