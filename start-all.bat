@echo off
setlocal
title Khoi chay dong bo Backend & Frontend - CTUT WMS E-Commerce
cd /d "%~dp0"

echo ============================================================================
echo   KHOI CHAY DONG BO BACKEND (7 SERVICES) ^& FRONTEND (3 APPS) - DO AN 3
echo ============================================================================
echo.

echo [1/4] Khoi dong Discovery Server (Eureka :8761)...
start "Discovery Server (8761)" cmd /k "cd /d "%~dp0wms-ecommerce-system" && mvnw.cmd spring-boot:run -pl discovery-server"

echo Dang cho Discovery Server san sang tren cong 8761...
:WAIT_EUREKA
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 8761 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if errorlevel 1 (
    timeout /t 2 /nobreak >nul
    goto WAIT_EUREKA
)
echo [OK] Discovery Server (:8761) da san sang!
echo.

echo [2/4] Khoi dong 5 Microservice nghiep vu + API Gateway (:8080-:8085)...
start "identity-service (8084)" cmd /k "cd /d "%~dp0wms-ecommerce-system" && mvnw.cmd spring-boot:run -pl identity-service"
start "wms-core-service (8081)" cmd /k "cd /d "%~dp0wms-ecommerce-system" && mvnw.cmd spring-boot:run -pl wms-core-service"
start "order-service (8082)" cmd /k "cd /d "%~dp0wms-ecommerce-system" && mvnw.cmd spring-boot:run -pl order-service"
start "interaction-service (8083)" cmd /k "cd /d "%~dp0wms-ecommerce-system" && mvnw.cmd spring-boot:run -pl interaction-service"
start "payment-service (8085)" cmd /k "cd /d "%~dp0wms-ecommerce-system" && mvnw.cmd spring-boot:run -pl payment-service"
start "api-gateway (8080)" cmd /k "cd /d "%~dp0wms-ecommerce-system" && mvnw.cmd spring-boot:run -pl api-gateway"

echo Dang cho API Gateway san sang tren cong 8080...
:WAIT_GATEWAY
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if errorlevel 1 (
    timeout /t 3 /nobreak >nul
    goto WAIT_GATEWAY
)
echo [OK] API Gateway (:8080) da san sang!
echo.

echo [3/4] Khoi dong 4 Frontend (5173, 5174, 5175, 5176)...
start "Ecommerce Frontend (5173)" cmd /k "cd /d "%~dp0ecommerce-frontend" && npm run dev"
start "Admin Frontend (5174)" cmd /k "cd /d "%~dp0admin-frontend" && npm run dev"
start "WMS Frontend (5175)" cmd /k "cd /d "%~dp0wms-frontend" && npm run dev"
start "Shipping Frontend (5176)" cmd /k "cd /d "%~dp0shipping_frontend" && npm run dev"

echo.
echo [4/4] HOAN TAT KHOI CHAY DONG BO!
echo   - San TMDT ^& Kenh Nguoi Ban : http://localhost:5173
echo   - Admin Portal              : http://localhost:5174
echo   - WMS Kho Tong              : http://localhost:5175
echo   - API Gateway               : http://localhost:8080
echo   - Eureka Dashboard          : http://localhost:8761
echo.
pause
