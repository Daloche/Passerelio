@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Passerelio
where node >nul 2>&1 || (echo Node.js est introuvable. Installez-le depuis nodejs.org & pause & exit /b 1)
if not exist node_modules call npm install
node scripts\lancer.mjs
pause
