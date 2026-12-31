# EcoVision — MVP Completo en Producción (Semanas 1 a 4 — v3.1)

> **Plataforma Web IoT de Monitoreo de Biodiversidad y Medio Biótico**  
> **Enfoque territorial:** Colombia (Piloto operativo en el departamento del **Huila**, escalable a los **32 departamentos + Bogotá D.C.**)  
> **Aplicativo en Vivo (24/7):** https://ecovision-web.onrender.com · **API Swagger:** https://ecovision-api-iw8d.onrender.com/docs

---

## Cronograma Scrum y Entregables por Semana

| Semana | Sprint | Entregables en el Repositorio |
| :--- | :--- | :--- |
| **Semana 1 — Análisis y Diseño** | Sprint 1 | [`EcoVision_SRS_Biodiversidad_v3.docx`](./EcoVision_SRS_Biodiversidad_v3.docx) (actualizado v3.1), [`MER_EcoVision_12_Tablas.drawio.png`](./MER_EcoVision_12_Tablas.drawio.png), [`Prototipo.zip`](./Prototipo.zip) |
| **Semana 2 — Desarrollo del Backend** | Sprint 2 | [`database/`](./database) (13 tablas 3FN + migración + seed 33 deptos), [`backend/`](./backend) (FastAPI + JWT/RBAC + Solicitudes IP + Sugerencias WS + Alerta Batería < 25% + IA Z-Score/MAD + Perfil Media MySQL), [`iot/`](./iot), [`docs/semana-2/`](./docs/semana-2) |
| **Semana 3 — Desarrollo del Frontend** | Sprint 3 | [`frontend/`](./frontend) (React 18 + Vite + Tailwind + Leaflet + Recharts + WebSocket + Sugerencias + Solicitudes + Perfil personalizable + Modo Oscuro + 100% Responsivo), [`docs/semana-3/`](./docs/semana-3) |
| **Semana 4 — Pruebas y Despliegue** | Sprint 4 | [`render.yaml`](./render.yaml) (Render + TiDB Cloud MySQL TLS), [`docker-compose.yml`](./docker-compose.yml), [`start_ecovision.ps1`](./start_ecovision.ps1), [`backend/tests/test_api.py`](./backend/tests/test_api.py), [`docs/semana-4/`](./docs/semana-4) |

---

## Acceso en Producción y Arranque Local

### Producción 24/7 (Render + TiDB Cloud MySQL)
- **Web EcoVision:** https://ecovision-web.onrender.com
- **API Swagger / OpenAPI:** https://ecovision-api-iw8d.onrender.com/docs

### Docker Compose (Stack Completo: MySQL + Mosquitto + Node-RED + Backend + Frontend)
```bash
docker compose up --build -d
```

### Local en Windows (1 comando)
```powershell
.\start_ecovision.ps1
```

### Credenciales Iniciales de Prueba (Autenticación JWT obligatoria)
- **Administrador/a (`USR-ADM-001`):** `admin@ecovision.co` / `Admin2026!`
- **Biólogo/a (`USR-BIO-001`):** `biologo@ecovision.co` / `Biologo2026!`
- **Guardaparque (`USR-GUA-001`):** `guardaparque@ecovision.co` / `Guarda2026!`

---

## Arquitectura (4 Capas Desacopladas)

1. **Simulador IoT (Python):** Emula estaciones virtuales en reservas del Huila (La Tatacoa, Guácharos, Siberia Ceibas, Magdalena) con límites físicos reales y estado persistente.
2. **Orquestación IoT (MQTT + Node-RED):** Bróker Mosquitto (`ecovision/colombia/#`) y flujo Node-RED con validación tolerante a fallos (`iot/nodered/flows.json`).
3. **Backend, IA y Persistencia (FastAPI + MySQL / TiDB Cloud TLS):** Motor de detección de anomalías (**Z-Score móvil / MAD** en < 200 ms), alerta preventiva automática de batería `< 25%`, reglas de umbral, **Índice de Shannon-Wiener ($H'$)**, Solicitudes territoriales (máx. 3/IP/24h), Sugerencias en vivo, multimedia de perfil persistente en MySQL, exportación CSV/PDF y streaming `WS /ws/live`.
4. **Frontend SPA Responsivo (React + Leaflet + Recharts):** Pantallas `P-00` a `P-05`, Solicitudes, Sugerencias y Perfil con modo oscuro por usuario y tablas adaptadas a tarjetas en móvil.

---

## Modelo Entidad-Relación (13 Tablas — 3FN, ver detalle en `docs/semana-2/BASE_DE_DATOS.md`)

![Modelo Entidad-Relación EcoVision](./MER_EcoVision_12_Tablas.drawio.png)

---

## Autor
- **Kevin Alexis Figueroa Piernagorda** — Aprendiz / Product Owner  
- **SENA — CIES · Análisis y Desarrollo de Software (ADSO)** — Diciembre 2026
