@echo off
cd /d "%~dp0"
node tools\content-editor\server.mjs --open
if errorlevel 1 pause
