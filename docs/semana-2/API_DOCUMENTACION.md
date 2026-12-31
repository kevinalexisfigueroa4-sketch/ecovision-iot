# EcoVision — Documentación de la API REST, WebSocket y MQTT (Semana 2 — Actualizado v3.1)

- **Framework:** Python 3.12 + FastAPI + SQLAlchemy 2.0 + MySQL 8.0 / TiDB Cloud (TLS)
- **Swagger en Producción:** https://ecovision-api-iw8d.onrender.com/docs
- **Swagger Local:** `http://localhost:8000/docs`
- **Autenticación:** Bearer JWT (`HS256`, expiración 8 horas, `bcrypt`) + Control de Acceso Basado en Roles (`Administrador`, `Biologo`, `Guardaparque`)

---

## 1. Autenticación y Perfil (`/api/v1/auth`)

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Público | Registro con validación de nombre/apellidos, contraseña fuerte, aceptación Ley 1581 y **control de límite de 3 solicitudes por 24h por dirección IP** (`HTTP 429` + auditoría `REGISTRO_BLOQUEADO_IP`). Crea la cuenta en estado `Pendiente` con `uuid_publico` y `codigo_usuario = NULL`. |
| `POST` | `/api/v1/auth/login` | Público | Verifica `bcrypt` y `estado_cuenta`: devuelve `HTTP 403` si está `Pendiente`, `Rechazado` (incluyendo `motivo_rechazo`) o `Inactivo`. Emite JWT con `uuid_publico`, `codigo_usuario`, `rol`, `id_departamento` e `id_reserva`. |
| `POST` | `/api/v1/auth/forgot-password` | Público | Genera token temporal de recuperación (15 min, un solo uso). |
| `POST` | `/api/v1/auth/reset-password` | Público | Restablece contraseña validando vigencia del token. |
| `GET` | `/api/v1/auth/me` | Autenticado | Devuelve perfil completo incluyendo `codigo_usuario`, `uuid_publico`, zona asignada, `avatar_base64`, `portada_base64` y `portada_pos_y`. |
| `PATCH` | `/api/v1/auth/me/media` | Autenticado | Persiste en MySQL la foto de perfil (`avatar_base64`), portada (`portada_base64`) y encuadre vertical (`portada_pos_y` 0–100) sincronizados entre dispositivos. |
| `PUT` | `/api/v1/auth/change-password` | Autenticado | Actualiza contraseña verificando la clave actual. |

---

## 2. Territorio y Mapa Ecológico (`/api/v1/territorio`)

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/territorio/departamentos` | Autenticado | Lista los 32 departamentos de Colombia + Bogotá D.C. (Huila = Activo). |
| `GET` | `/api/v1/territorio/reservas` | Autenticado | Lista reservas naturales con polígonos GeoJSON. |
| `POST` | `/api/v1/territorio/reservas` | Administrador | Crea una nueva reserva natural asociada a un departamento. |
| `GET` | `/api/v1/territorio/mapa-resumen` | Autenticado | Devuelve KPIs, polígonos, pines de dispositivos con estado en vivo y feed de alertas del departamento. |

---

## 3. Dispositivos (`/api/v1/dispositivos`)

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/dispositivos` | Autenticado | Lista dispositivos filtrables por `id_departamento`, búsqueda `q` y `estado`. |
| `GET` | `/api/v1/dispositivos/{id}` | Autenticado | Detalle del dispositivo, sensores hijos y serie reciente. |
| `POST` | `/api/v1/dispositivos` | Administrador | Registra un dispositivo virtual validando `codigo_nodo` único. |
| `PUT` | `/api/v1/dispositivos/{id}` | Administrador | Actualiza metadatos, coordenadas o batería; si `bateria_pct < 25%`, evalúa y dispara automáticamente la **alerta preventiva de batería baja** por WebSocket. |
| `DELETE` | `/api/v1/dispositivos/{id}` | Administrador | Baja lógica (`estado_conexion = 'Inactivo'`) preservando historial (RNF-16). |

---

## 4. Sensores (`/api/v1/sensores`)

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/sensores` | Autenticado | Lista sensores con filtros, última lectura y bandera de anomalía IA. |
| `POST` | `/api/v1/sensores` | Administrador | Asocia sensor con unidad automática y validación `rango_min < rango_max`. |
| `PUT` | `/api/v1/sensores/{id}` | Admin / Biólogo | Calibra rangos normales y parámetros del sensor. |
| `PATCH` | `/api/v1/sensores/{id}/toggle` | Administrador | Activa o desactiva un sensor individual sin afectar el nodo padre. |

---

## 5. Mediciones, Biodiversidad y Exportación (`/api/v1/mediciones`)

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/mediciones` | Autenticado | Consulta paginada y filtrable por departamento, dispositivo, sensor, horas y solo anomalías IA. |
| `GET` | `/api/v1/mediciones/comparar` | Autenticado | Superposición comparativa de hasta 4 sensores (`sensor_ids=1,2,3,4`). |
| `GET` | `/api/v1/mediciones/biodiversidad/indices` | Autenticado | Calcula Riqueza (`S`), Abundancia (`N`), Índice de Shannon-Wiener (`H'`) y Pielou (`J'`). |
| `GET` | `/api/v1/mediciones/bioticos` | Autenticado | Lista avistamientos de fauna (cámara trampa / bioacústica). |
| `PATCH` | `/api/v1/mediciones/bioticos/{id}/validar` | Admin / Biólogo | Valida o corrige la especie taxonómica de un avistamiento. |
| `GET` / `POST` | `/api/v1/mediciones/especies` | Auth / Admin+Biólogo | Consulta y gestión del catálogo taxonómico de especies. |
| `GET` | `/api/v1/mediciones/export/csv` | Admin / Biólogo | Descarga de mediciones filtradas en formato CSV UTF-8. |
| `GET` | `/api/v1/mediciones/export/pdf` | Admin / Biólogo | Genera reporte PDF con resumen estadístico e Índice de Shannon-Wiener. |

---

## 6. Alertas y Reglas de Umbral (`/api/v1/alertas`)

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/alertas` | Autenticado | Bandeja filtrable por estado/severidad/origen con contadores (`Abierta`, `En Atencion`, `Resuelta`) y responsable (`atendida_por_codigo`). |
| `PATCH` | `/api/v1/alertas/{id}/estado` | Todos los roles | Cambia estado exigiendo `nota_resolucion` >= 10 caracteres. |
| `GET` / `POST` / `PUT` | `/api/v1/alertas/reglas` | Auth / Admin | Gestión de reglas estáticas (`>`, `<`, `!=`) y severidad. |

---

## 7. Telemetría IoT, Simulador y WebSocket (`/api/v1/telemetry` + `/ws/live`)

- **Ingesta Node-RED / MQTT:** `POST /api/v1/telemetry/ingest` (ejecuta motor IA Z-Score/MAD en < 200 ms, evalúa reglas de umbral, dispara **alerta preventiva automática si batería < 25%** sin duplicados y difunde por WebSocket).
- **Estado del bus IoT:** `GET /api/v1/telemetry/status` (`ACTIVO` si heartbeat < 45 s; persiste estado play/pausa definido por el administrador).
- **Control Simulador:** `POST /api/v1/telemetry/simulator/config`, `/inject`, `/scenario` (`motosierra`, `pico_termico`, `avistamiento_ocelote`, `bateria_baja`, `normal`).
- **Streaming en vivo (`WS /ws/live`):** eventos `measurement`, `alert`, `biotic_sighting`, `new_suggestion` y `suggestion_updated`.
- **Tópico MQTT:** `ecovision/colombia/{departamento}/{dispositivo_id}/telemetry`.

---

## 8. Administración, Solicitudes de Usuarios y Auditoría (`/api/v1/admin`)

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/solicitudes` | Administrador | Lista solicitudes filtrables por estado (`Pendiente`, `Activo`, `Rechazado`) con conteo de solicitudes por IP en 24h y contadores por pestaña. |
| `POST` | `/api/v1/admin/solicitudes/{id}/aprobar` | Administrador | Aprueba solicitud, asigna rol final + departamento/reserva, genera `USR-{ROL}-{###}` y registra en auditoría. |
| `POST` | `/api/v1/admin/solicitudes/{id}/rechazar` | Administrador | Rechaza solicitud exigiendo `motivo_rechazo` >= 10 caracteres (mantiene `codigo_usuario = NULL`). |
| `GET` / `PATCH` | `/api/v1/admin/usuarios` | Administrador | Gestión de usuarios, rol, departamento/reserva y estado activo. **Protección RBAC:** bloquea auto-inactivación y prohíbe inactivar o degradar a otro `Administrador`. |
| `GET` | `/api/v1/admin/auditoria` | Administrador | Bitácora inmutable de acciones críticas con `usuario_codigo`, fecha UTC e IP. |
| `GET` | `/api/v1/admin/kpis` | Administrador | Resumen ejecutivo de mediciones, anomalías IA, alertas resueltas y usuarios activos. |

---

## 9. Sugerencias y Mejoras (`/api/v1/sugerencias`)

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/sugerencias` | Todos los roles | Envía sugerencia (`categoria`, `asunto`, `mensaje`, `imagen_base64` opcional) y notifica en vivo al Administrador por WebSocket (`new_suggestion`). |
| `GET` | `/api/v1/sugerencias/mias` | Todos los roles | Devuelve únicamente las sugerencias enviadas por el usuario autenticado y la respuesta administrativa. |
| `GET` | `/api/v1/sugerencias` | Administrador | Bandeja global filtrable por estado (`Nueva`, `En Revision`, `Implementada`, `Descartada`) con contadores. |
| `PATCH` | `/api/v1/sugerencias/{id}` | Administrador | Actualiza estado y respuesta administrativa, difundiendo `suggestion_updated` por WebSocket. |
