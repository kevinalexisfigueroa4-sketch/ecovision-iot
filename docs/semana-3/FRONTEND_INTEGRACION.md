# EcoVision — Desarrollo Frontend e Integración con API (Semana 3 — Actualizado v3.1)

- **Stack Frontend:** React 18 + Vite 6 + Tailwind CSS 3 + React Router 6 + Leaflet (OpenStreetMap / OpenTopoMap / Esri) + Recharts + Lucide Icons
- **Integración Backend:** FastAPI + SQLAlchemy 2.0 + JWT (`HS256`, `sessionStorage` independiente por pestaña) + WebSocket (`/ws/live`) + Proxy Nginx / Render Static Site (`VITE_API_URL`)
- **Identidad visual (RNF-18):** Paleta bio-analítica `#065F46` (Primary), `#10B981` (Emerald), `#F8FAFC` (Surface), tipografías `Plus Jakarta Sans`, `Inter` y `JetBrains Mono`, con **Modo Oscuro persistente por usuario** (siempre claro en `/login` y `/register`) y **diseño 100% responsivo** (celular, tablet y escritorio).

---

## 1. Interfaces Construidas

| Código | Ruta | Funcionalidades Clave |
| :--- | :--- | :--- |
| **P-00** | `/login` | Split-Screen Login (encabezado verde atmosférico con onda inferior en móvil; siempre en modo claro), Registro con campo opcional de Institución/Reserva, pantalla de confirmación con hora Colombia, **Modal de Términos y Condiciones** con scroll obligatorio al 100%, avisos `HTTP 403` (`Pendiente`/`Rechazado`) y `HTTP 429` (límite 3 solicitudes/IP/24h), y flujo Recuperar/Restablecer contraseña. |
| **P-01** | `/mapa` | Barra superior flotante exclusiva de esta vista con selector de **32 departamentos + Bogotá D.C.** (buscador inteligente sin tildes) y botón Simulador IoT; 4 KPIs interactivos, mapa Leaflet con polígonos GeoJSON de reservas, pines por estado, filtros incluyendo **Batería < 25%**, selector de capas y feed en vivo de alertas IA. |
| **P-02** | `/dispositivos` | Inventario filtrable de estaciones virtuales, barras de batería solar (**alerta preventiva `< 25%`**, crítica `< 15%`), modal CRUD con **mini-mapa interactivo** para coordenadas GPS, modal de detalle y baja lógica (`Inactivo`). |
| **P-03** | `/sensores` | Filtros por dispositivo y tipo, creación con unidad automática y validación `rango_min < rango_max`, interruptor de activación/desactivación, última lectura en vivo y badge `Anomalía IA`. |
| **P-04** | `/mediciones` | Gráfica comparativa interactiva (Recharts, hasta 4 sensores superpuestos) marcando puntos rojos en anomalías IA, tabla filtrable, validación taxonómica de registros bióticos, tarjetas del **Índice de Shannon-Wiener (`H'`)**, y exportación directa **CSV y PDF**. |
| **P-05** | `/alertas` | Bandeja con contadores por estado (`Abierta`, `En Atencion`, `Resuelta`), filtros por origen (`IA_Anomalia` vs `Regla_Umbral`), badge **Batería < 25%** en alertas preventivas, responsable con `codigo_usuario`, gestión con **nota técnica obligatoria (>= 10 caracteres)** y pestaña CRUD de Reglas de Umbral. |
| **Solicitudes** | `/admin/solicitudes` | Módulo exclusivo de Administrador/a con pestañas (`Pendientes`, `Aprobadas`, `Rechazadas`), contador en vivo en el sidebar, buscador por nombre/correo/IP, alertas de IP (`2/3` o `3/3` hoy), modal de aprobación/edición con selector buscable de Departamento → Reserva + vista previa del código (`USR-GUA-002`, `USR-BIO-002`), reconsideración de rechazadas y modal de rechazo con motivo obligatorio. |
| **Sugerencias** | `/sugerencias` | Envío de propuestas desde cualquier rol (categorías visuales, validaciones estrictas de asunto >= 3 y mensaje >= 10, **adjunto de imagen opcional** con vista ampliada), **Bandeja Global** exclusiva de Administrador/a y **Mis Sugerencias** para Biólogo/a y Guardaparque, 5 tarjetas KPI y filtros por estado (*En Espera / Nuevas*, *En Revisión*, *Implementadas*, *Descartadas*) actualizados en vivo por WebSocket. |
| **Perfil / Admin** | `/admin` | Ubicado al final del menú lateral (debajo de Sugerencias). Hero de perfil completo con **avatar, portada y encuadre vertical persistidos en MySQL** (`PATCH /api/v1/auth/me/media`) con zoom a tamaño completo, insignia inclusiva (`Administrador/a`, `Biólogo/a`, `Guardaparque`), badge copiable `USR-*`, interruptor de **Modo Oscuro**, cambio de contraseña con medidor de fortaleza, KPIs ejecutivos interactivos, tabla RBAC con protección entre administradores y bitácora de auditoría inmutable (UTC). |

---

## 2. Validaciones y Seguridad Implementadas

1. **Login (`/login`):** bloqueo de pegado/arrastrar en credenciales, correo estrictamente en minúsculas (máx. 150 caracteres), manejo diferenciado de `401` y `403` (`Pendiente`, `Rechazado` con motivo, `Inactivo`) y sesiones independientes por pestaña (`sessionStorage`).
2. **Registro:** nombre completo validado (3 a 4 palabras: mín. 1 nombre >= 3 letras y 2 apellidos >= 2 letras), contraseña fuerte (>= 8 caracteres, 1 mayúscula, 1 número, 1 carácter especial), scroll obligatorio al 100% en Términos Ley 1581 y límite de 3 solicitudes por IP cada 24 horas (`HTTP 429`).
3. **Módulos operativos:** sensores (`rango_min < rango_max`), alertas (`nota_resolucion >= 10`), rechazo de solicitudes (`motivo_rechazo >= 10`), sugerencias (`asunto >= 3`, `mensaje >= 10`), protección RBAC (ningún administrador puede inactivar ni degradar a otro administrador ni a sí mismo) y cierre al hacer clic afuera o presionar `Escape` en todos los modales/drawers (montados vía `createPortal`).

---

## 3. Responsividad y Experiencia en Tiempo Real

- **Responsividad completa (móvil, tablet y escritorio):** menú lateral convertido en *drawer* deslizable (`300ms`), barra superior móvil que se oculta suavemente al bajar y reaparece al subir, **tablas transformadas automáticamente en tarjetas apiladas** en pantallas `< 768px` (claro y oscuro), modales con scroll interno y transiciones suaves entre vistas.
- **WebSocket (`WS /ws/live`):** reconexión automática cada 5 segundos y notificaciones Toast en esquina inferior derecha ante alertas IA/umbral, alertas preventivas de batería `< 25%`, avistamientos bióticos y nuevas sugerencias.
- **Simulador IoT persistente (solo Administrador/a):** panel lateral deslizable (`300ms`), estado `ON/OFF` persistente e inyección de escenarios 1-clic.
- **Pruebas de integración:** ver [`REPORTE_PRUEBAS_INTEGRACION.md`](./REPORTE_PRUEBAS_INTEGRACION.md).
