# EcoVision — Reporte de Pruebas de Integración (Semana 3 — Sprint 3)

- **Fecha de ejecución:** 2026-12-21 22:29:15
- **Entorno:** Backend FastAPI (`http://127.0.0.1:8000`) + Frontend React/Vite (`http://localhost:5173`) + SQLite/MySQL
- **Resultado global:** **14/14 pruebas aprobadas (100%)**
- **Compilación de producción Frontend (`vite build`):** Exitosa (`0` errores, 2020 módulos transformados).

## Matriz de Pruebas Ejecutadas

| ID | Caso de Prueba | Resultado | Evidencia |
| :--- | :--- | :---: | :--- |
| **PI-01** | Salud del backend (/api/v1/health) | **PASS** | `HTTP 200 · {'status': 'ok', 'service': 'EcoVision API', 'version': '3.0.0'}` |
| **PI-02** | Login Administrador + JWT + codigo_usuario | **PASS** | `HTTP 200 · USR-ADM-001` |
| **PI-03** | Login Biólogo/a + Zona Territorial | **PASS** | `HTTP 200 · USR-BIO-001 · Huila` |
| **PI-04** | Validación estricta de correo en minúsculas | **PASS** | `HTTP 401 · Rechaza mayúsculas en correo` |
| **PI-05** | Bloqueo de cuenta no aprobada / Rechazada (HTTP 403) | **PASS** | `HTTP 403 · Tu solicitud de cuenta fue rechazada por un administrador. Motivo: No se le permite el acceso porque no está aprobado/a` |
| **PI-06** | Perfil autenticado (/api/v1/auth/me) | **PASS** | `HTTP 200 · USR-ADM-001 · UUID presente` |
| **PI-07** | Catálogo 32 departamentos + Bogotá D.C. | **PASS** | `HTTP 200 · 33 registros` |
| **PI-08** | Inventario de dispositivos IoT | **PASS** | `HTTP 200 · 5 dispositivos` |
| **PI-09** | Catálogo de sensores activos | **PASS** | `HTTP 200 · 13 sensores` |
| **PI-10** | Cálculo Índice de Shannon-Wiener (H') | **PASS** | `HTTP 200 · H'=2.0253` |
| **PI-11** | Bandeja de alertas y contadores | **PASS** | `HTTP 200 · Total=40` |
| **PI-12** | Bandeja Solicitudes de Usuarios (Admin) | **PASS** | `HTTP 200 · Pendientes=0` |
| **PI-13** | Protección RBAC en Solicitudes (Biólogo bloqueado) | **PASS** | `HTTP 403 · Acceso denegado a no-admin` |
| **PI-14** | Estado de Telemetría y Simulador IoT | **PASS** | `HTTP 200 · bus_estado=DESCONECTADO` |
