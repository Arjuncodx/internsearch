@echo off
rem Starts InternSearch: the web app at http://127.0.0.1:8000 plus the hourly find-and-apply cycle.
rem Keep this window open (minimise it). Closing it stops the automation.
cd /d "%~dp0"
if not exist web\dist\index.html (
  echo Building the web app once...
  pushd web
  call npm install --no-audit --no-fund
  call npm run build
  popd
)
python -m pip install -q -r requirements.txt
start "" http://127.0.0.1:8000
python -m hunter web
