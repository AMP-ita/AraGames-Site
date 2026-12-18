@echo off
rem Offline preview of the site: http://localhost:4001 with live reload, also reachable from the LAN (phone) on port 4001.
rem Port 4001 so it can run next to the ares9323.it preview (4000).
rem Ruby is not on the system PATH (the entry there is stale), so it is added here.
set "PATH=C:\Bin\Ruby40-x64\bin;%PATH%"
cd /d "%~dp0"
call bundle install
start "" http://localhost:4001
call bundle exec jekyll serve --livereload --host 0.0.0.0 --port 4001
pause
