# EcoVision — Guía de Sustentación del MVP (Semana 4)

- **Aprendiz:** Kevin Alexis Figueroa Piernagorda
- **Programa:** Análisis y Desarrollo de Software (ADSO) — SENA CIES
- **Proyecto:** EcoVision — Plataforma Web IoT de Monitoreo de Biodiversidad y Medio Biótico
- **URL en Producción (24/7):** https://ecovision-web.onrender.com
- **API & Swagger en Producción:** https://ecovision-api-iw8d.onrender.com/docs
- **Repositorio GitHub:** https://github.com/kevinalexisfigueroa4-sketch/ecovision-iot

---

## Guion Recomendado de Sustentación (8 minutos)

### 1. Problema y Propósito (1 min)
- Las reservas naturales del Huila y Colombia dependen de muestreos manuales esporádicos, lo que retrasa la detección de tala ilegal (ruido de motosierras), fallas de energía en nodos de campo y anomalías microclimáticas.
- **EcoVision** resuelve esto con una plataforma web IoT en tiempo real, enfocada inicialmente en el **Huila** y diseñada para escalar a los **32 departamentos de Colombia + Bogotá D.C.**

### 2. Arquitectura y Base de Datos MySQL en 3FN (1.5 min)
- **4 capas desacopladas:** Simulador IoT → MQTT (Mosquitto) + Node-RED (`flows.json`) → FastAPI + Motor IA (Z-Score/MAD) + MySQL en la nube (TiDB Cloud TLS) → React SPA + WebSockets (`/ws/live`).
- **Base de datos en 3FN:** 13 tablas normalizadas (`roles`, `usuarios` con códigos `USR-*` y aprobación territorial, `bitacora_auditoria`, `departamentos`, `reservas`, `dispositivos`, `sensores`, `mediciones`, `especies`, `registros_bioticos`, `reglas_umbral`, `alertas`, `sugerencias`).

### 3. Demostración en Vivo en la Nube (`ecovision-web.onrender.com`) (4 min)
1. **Autenticación, Ley 1581 y Solicitudes (`/login` y `/admin/solicitudes`):** Mostrar el modal de Términos con scroll obligatorio, el límite de 3 registros diarios por IP, el inicio de sesión como **Administrador/a** (`admin@ecovision.co` · `USR-ADM-001`) y la bandeja de aprobación territorial.
2. **Mapa Ecológico y Escalabilidad Territorial (`/mapa`):** Mostrar los polígonos de La Tatacoa, Guácharos, Siberia Ceibas y Magdalena en el Huila; cambiar el selector superior a otro departamento (p. ej. Amazonas) para evidenciar la escalabilidad nacional; regresar al Huila.
3. **Simulador IoT + Detección IA + Batería Preventiva (< 25%):** Abrir el panel **Simulador IoT** y disparar **"Ruido Motosierra (86.4 dBA)"** o **"Batería Baja"**. Mostrar la notificación Toast en vivo, el pin parpadeante en el mapa y la creación automática de la alerta en menos de 2 segundos.
4. **Analítica de Biodiversidad (`/mediciones`):** Mostrar la gráfica comparativa con anomalías IA, la pestaña de Registros Bióticos, el cálculo del **Índice de Shannon-Wiener (`H'`)** y la descarga del **Reporte PDF / CSV**.
5. **Sugerencias en Vivo, Perfil Personalizable y Responsividad (`/sugerencias` y `/admin`):** Mostrar la bandeja de sugerencias en tiempo real por WebSocket, el perfil con portada encuadrable + modo oscuro por usuario, la **Bitácora de Auditoría** y la vista móvil responsiva.

### 4. Resultados de Pruebas y Despliegue (1.5 min)
- **8/8 pruebas funcionales y E2E en producción aprobadas** sobre TiDB Cloud MySQL real + Render.
- Despliegue continuo activo desde GitHub (`render.yaml`) con HTTPS 24/7 accesible desde cualquier celular o computador.
