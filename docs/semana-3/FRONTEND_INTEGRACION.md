# EcoVision — Desarrollo Frontend e Integración con API (Semana 3 — Sprint 3)

- **Stack Frontend:** React 18 + Vite 6 + Tailwind CSS 3 + React Router 6 + Leaflet (OpenStreetMap / OpenTopoMap / Esri) + Recharts + Lucide Icons
- **Integración Backend:** FastAPI + SQLAlchemy 2.0 + JWT (`HS256`) + WebSocket (`/ws/live`) + Proxy Nginx (`X-Forwarded-For` / `X-Real-IP`)
- **Identidad visual (RNF-18):** Paleta bio-analítica `#065F46` (Primary), `#10B981` (Emerald), `#F8FAFC` (Surface), tipografías `Inter` y `JetBrains Mono`, con **Modo Oscuro persistente por usuario** (solo dentro de la sesión).

---

## 1. Interfaces Construidas (Sprint 3)

| Código | Ruta | Funcionalidades Clave |
| :--- | :--- | :--- |
| **P-00** | `/login` | Split-Screen Login seguro (siempre en modo claro, sin pegado de credenciales), Registro con campo opcional de Institución/Reserva, pantalla de confirmación con fecha/hora exacta (hora Colombia), **Modal de Términos y Condiciones** con scroll obligatorio al 100%, avisos estilizados para cuentas `Pendiente` / `Rechazado` (`HTTP 403`) y límite diario de 3 solicitudes por IP (`HTTP 429`), y flujo Recuperar/Restablecer contraseña. |
| **P-01** | `/mapa` | Selector global de **32 departamentos + Bogotá D.C.** con buscador inteligente filtrado (sin tildes, coincidencia inicial primero), 4 KPIs, mapa interactivo Leaflet con polígonos GeoJSON de reservas, pines por estado con popup en vivo, selector de capas (Estándar/Topográfico/Satélite), filtros de estado y feed en vivo de anomalías IA. |
| **P-02** | `/dispositivos` | Inventario filtrable de estaciones virtuales, barras de batería solar (`<20%` ámbar, `<10%` rojo), modal CRUD con **mini-mapa interactivo** para coordenadas GPS, modal de detalle y baja lógica (`Inactivo`). |
| **P-03** | `/sensores` | Filtros por dispositivo y tipo, creación con unidad automática y validación `rango_min < rango_max`, interruptor de activación/desactivación, última lectura en vivo y badge rojo `Anomalía IA`. |
| **P-04** | `/mediciones` | Gráfica comparativa interactiva (Recharts, hasta 4 sensores superpuestos) marcando puntos rojos en anomalías IA, tabla filtrable, validación taxonómica de registros bióticos, tarjetas del **Índice de Shannon-Wiener (`H'`)**, y exportación directa **CSV y PDF**. |
| **P-05** | `/alertas` | Bandeja con contadores por estado (`Abierta`, `En Atencion`, `Resuelta`), filtros por origen (`IA_Anomalia` vs `Regla_Umbral`), responsable con `codigo_usuario`, gestión con **nota técnica obligatoria (>= 10 caracteres)** y pestaña CRUD de Reglas de Umbral. |
| **Perfil / Admin** | `/admin` | Tarjeta visual de perfil (banner ilustrado por rol, avatar circular con carga de foto local, insignia inclusiva `Administrador/a` / `Biólogo/a` / `Guardaparque`, badge copiable `USR-ADM/BIO/GUA-###`, zona territorial asignada, interruptor de **Modo Oscuro**), cambio de contraseña con confirmación, tabla RBAC con códigos y bitácora de auditoría inmutable (UTC). |
| **Solicitudes** | `/admin/solicitudes` | Módulo exclusivo de Administrador con pestañas (`Pendientes`, `Aprobadas`, `Rechazadas`), contador en vivo en el sidebar, buscador por nombre/correo/IP, alertas de IP (`2/3` o `3/3` hoy), modal de aprobación con selector buscable de Departamento → Reserva + vista previa del código generado (`USR-GUA-002`, `USR-BIO-002`) y modal de rechazo con motivo obligatorio. |

---

## 2. Validaciones Implementadas (Frontend + Backend)

1. **Login (`/login`):**
   - Bloqueo de pegado y arrastrar (`onPaste` / `onDrop`) en correo y contraseña.
   - Correo estrictamente en minúsculas (alerta inmediata si hay mayúsculas; máx. 150 caracteres).
   - Sin autocompletado por defecto y toggle de visibilidad de contraseña sincronizado.
   - Manejo diferenciado de respuestas `401` (credenciales inválidas) y `403` (cuenta `Pendiente`, `Rechazado` con motivo, o `Inactivo`).
2. **Registro (`/login` → Crear Cuenta):**
   - **Nombre completo:** máx. 80 caracteres, sin dígitos, 3 a 4 palabras (mín. 1 nombre de >=3 letras y 2 apellidos de >=2 letras), una sola mayúscula inicial por palabra y máximo 3 letras iguales consecutivas.
   - **Correo:** estrictamente en minúsculas, máx. 150 caracteres.
   - **Contraseña y Confirmar contraseña:** mínimo 8 caracteres, 1 mayúscula, 1 número y 1 carácter especial (sin espacios); validados al presionar `Enter` o enviar, indicando exactamente qué requisito falta.
   - **Términos y Condiciones:** lectura obligatoria al 100% del scroll antes de habilitar la aceptación.
   - **Control de límite por IP:** máximo 3 solicitudes en 24 horas por dirección IP (`HTTP 429 Too Many Requests` + auditoría `REGISTRO_BLOQUEADO_IP`).
3. **Módulos operativos:**
   - Sensores: `rango_min < rango_max`.
   - Alertas: `nota_resolucion >= 10` caracteres.
   - Rechazo de solicitudes: `motivo_rechazo >= 10` caracteres.
   - Aprobación de solicitudes: rol y departamento obligatorios, reserva validada contra el departamento.
   - Cierre al hacer clic afuera y con tecla `Escape` en todos los modales, drawers y menús desplegables.

---

## 3. Funcionalidades Principales e Integración en Tiempo Real

- **Menú lateral desplegable y fijo:** pie del sidebar anclado (`Admin · USR-ADM-001`, estado MQTT/Node-RED y cierre de sesión siempre visibles), botón circular EcoVision para plegar/desplegar a barra de íconos.
- **WebSocket (`WS /ws/live`):** reconexión automática cada 5 segundos y notificaciones toast instantáneas ante alertas IA/umbral y avistamientos bióticos.
- **Simulador IoT persistente (solo Administrador):** estado `ON/OFF` e intervalo persistidos en servidor (`simulator_state.json`) para mantenerse tras recargas o cambios de sesión; inyección manual y escenarios 1-clic.
- **Pruebas de integración:** ver resultados ejecutados en [`REPORTE_PRUEBAS_INTEGRACION.md`](./REPORTE_PRUEBAS_INTEGRACION.md).
