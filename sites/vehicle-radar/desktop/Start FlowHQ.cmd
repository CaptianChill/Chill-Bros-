@echo off
rem Starts the FlowHQ local app on this computer, then opens it.
rem First run: the page opens on "Create the owner account" (one-time link).
cd /d "%~dp0"
start "FlowHQ server" /min node server.mjs
timeout /t 2 /nobreak >nul
if exist "Open FlowHQ.url" start "" "Open FlowHQ.url"
