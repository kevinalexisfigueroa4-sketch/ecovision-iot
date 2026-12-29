# EcoVision — Plan y Reporte de Pruebas Funcionales, Integración, Usabilidad y Despliegue (Semana 4)

- **Proyecto:** EcoVision v3.0 — Plataforma Web IoT de Monitoreo de Biodiversidad y Medio Biótico
- **Aprendiz:** Kevin Alexis Figueroa Piernagorda (ADSO — SENA CIES)
- **Fecha de verificación final:** Diciembre 2026
- **Entorno de Producción Verificado (24/7):**
  - **Frontend:** https://ecovision-web.onrender.com (Render Static Site · React 18 / Vite 6 / Tailwind CSS)
  - **Backend API + WS:** https://ecovision-api-iw8d.onrender.com (Render Web Service · Python 3.12 / FastAPI)
  - **Base de Datos:** TiDB Cloud Starter (`ecovision_db` · MySQL 8.0 compatible sobre TLS)
  - **Repositorio CI/CD:** https://github.com/kevinalexisfigueroa4-sketch/ecovision-iot

---

## 1. Pruebas Funcionales de Backend y Producción (E2E en Nube)

| ID Prueba | Caso de Prueba | Requisito SRS | Entorno | Resultado |
| :--- | :--- | :--- | :--- | :--- |
| **PF-01** | Salud del servicio (`GET /api/v1/health` → `{"status":"ok","version":"3.0.0"}`) | RNF-26 | Local + Nube Render | **PASSED** |
| **PF-02** | Registro bloqueado sin aceptar términos Ley 1581; límite de **3 solicitudes cada 24h por IP** (`HTTP 429` + auditoría `REGISTRO_BLOQUEADO_IP`); creación en estado `Pendiente` con `uuid_publico` | RF-01, RF-02, RNF-01, RNF-05 | Local + Nube Render | **PASSED** |
| **PF-03** | Aprobación territorial por Administrador/a (`POST /api/v1/admin/solicitudes/{id}/aprobar`): asignación de rol, departamento/reserva y generación automática de `USR-ADM/BIO/GUA-###` | RF-03, RF-27, RNF-03 | Local + Nube Render | **PASSED** |
| **PF-04** | Protección RBAC estricta: Guardaparque/Biólogo reciben `HTTP 403` en rutas de administración; un Administrador/a no puede inactivar ni degradar a otro Administrador/a ni a sí mismo | RF-27, RNF-03 | Local + Nube Render | **PASSED** |
| **PF-05** | Catálogo territorial completo (**33 registros**: 32 departamentos + Bogotá D.C.), Huila como piloto activo y **5 estaciones IoT** con sensores precargados en TiDB Cloud MySQL | RF-06, RF-07, RF-08, RNF-12 | Nube Render + TiDB MySQL | **PASSED** |
| **PF-06** | Escenarios IoT (`motosierra` 86.4 dBA y `bateria_baja` < 25%): detección de anomalía IA y **alerta preventiva automática de batería (< 25%)** sin duplicados, entrega en vivo por WebSocket (`/ws/live`) | RF-12, RF-23, RF-25, RNF-08, RNF-09 | Local + Nube Render | **PASSED** |
| **PF-07** | Índice de Shannon-Wiener (`H'`), Riqueza (`S`), exportación `CSV` y reporte `PDF` válido (`%PDF`) | RF-21, RF-22 | Local + Nube Render | **PASSED** |
| **PF-08** | Módulo de Sugerencias en tiempo real (`/api/v1/sugerencias`): envío desde cualquier rol con imagen opcional, entrega inmediata al Admin por WebSocket y filtros por estado (*En Espera*, *En Revisión*, *Implementadas*, *Descartadas*) | Mejora Sprint 4 | Local + Nube Render | **PASSED** |

**Resumen:** **8/8 pruebas funcionales y E2E en producción aprobadas (100%)**.

---

## 2. Pruebas de Compilación y Despliegue Frontend

- **Compilación Vite (`npm run build`):** **PASSED** — 2.021 módulos transformados sin errores (`dist/index.html`, `dist/assets/*.css`, `dist/assets/*.js`).
- **Despliegue Render Static Site (`ecovision-web`):** **PASSED** — Compilado y publicado en `https://ecovision-web.onrender.com` con regla SPA (`/* → /index.html`), HTTPS automático y conexión verificada a `https://ecovision-api-iw8d.onrender.com` + `wss://ecovision-api-iw8d.onrender.com/ws/live`.

---

## 3. Verificación de Usabilidad y Responsividad (ISO/IEC 25010 / RNF-17 a RNF-20)

| Criterio | Verificación | Estado |
| :--- | :--- | :--- |
| Paleta bio-analítica WCAG AA (`#065F46` sobre `#F8FAFC` / `#FFFFFF`) | Contraste >= 4.5:1, tipografía `Plus Jakarta Sans` + `JetBrains Mono` en códigos e IDs | Cumple |
| Modo oscuro persistente por usuario | Activación desde Perfil; mantiene `/login` y `/register` siempre en modo claro | Cumple |
| Responsividad total (celular, tablet y escritorio) | Menú lateral *drawer* deslizable, barra móvil auto-ocultable al hacer scroll, tablas convertidas automáticamente en tarjetas apiladas en móvil (`< 768px`) y modales adaptables | Cumple |
| Modal Ley 1581 con scroll obligatorio | Botón `He leído y acepto` deshabilitado hasta completar el 100% del desplazamiento | Cumple |
| Sesiones independientes por pestaña (`sessionStorage`) | Permite probar simultáneamente Administrador/a, Biólogo/a y Guardaparque en pestañas distintas sin sobreescribir tokens | Cumple |
| Retroalimentación inmediata y transiciones suaves | Notificaciones Toast en vivo, scroll suave y paneles deslizables (`300ms`) | Cumple |
