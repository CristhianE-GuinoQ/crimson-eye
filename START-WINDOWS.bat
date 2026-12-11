@echo off
setlocal
set "PAGE=%~dp0index.html"
if not exist "%PAGE%" (
  echo No se encontro index.html. Extrae todo el ZIP y vuelve a intentarlo.
  pause
  exit /b 1
)
for %%B in ("%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" "%LocalAppData%\Google\Chrome\Application\chrome.exe" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" "%LocalAppData%\Microsoft\Edge\Application\msedge.exe") do (
  if exist "%%~B" (
    start "" "%%~B" "%PAGE%"
    exit /b
  )
)
start "" "%PAGE%"
