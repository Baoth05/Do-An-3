@echo off
title Dung toan bo Backend & Frontend - CTUT WMS E-Commerce
echo Dang dung toan bo tien trinh tren cac cong 8761, 8080-8085, 5173-5175...

powershell -NoProfile -Command "foreach ($p in @(8761,8080,8081,8082,8083,8084,8085,5173,5174,5175)) { Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Write-Host ('Stopping PID ' + $_.OwningProcess + ' on port ' + $p); Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue } }"

echo Da dung toan bo dich vu!
pause
