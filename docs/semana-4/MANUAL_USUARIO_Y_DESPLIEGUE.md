# EcoVision — Manual de Usuario y Guía de Despliegue en Producción (Semana 4)

## 1. Enlaces de Despliegue en la Nube (Producción 24/7 con HTTPS)

| Componente | Plataforma / Tecnología | URL Pública |
| :--- | :--- | :--- |
| **Aplicativo Web (Frontend SPA)** | Render Static Site · React 18 + Vite 6 + Tailwind CSS | https://ecovision-web.onrender.com |
| **Backend API + WebSocket (`/ws/live`)** | Render Web Service · FastAPI + Python 3.12 + Motor IA | https://ecovision-api-iw8d.onrender.com |
| **Documentación OpenAPI / Swagger** | FastAPI Swagger UI | https://ecovision-api-iw8d.onrender.com/docs |
| **Base de Datos MySQL en la Nube** | TiDB Cloud Starter (MySQL 8.0 compatible · TLS activo) | `ecovision_db` (persistente) |
| **Repositorio Git (CI/CD Automático)** | GitHub (`render.yaml` Blueprint) | https://github.com/kevinalexisfigueroa4-sketch/ecovision-iot |

---

## 2. Credenciales Demo Precargadas

| Rol | Código Visible | Correo | Contraseña | Permisos Clave |
| :--- | :--- | :--- | :--- | :--- |
| **Administrador/a** | `USR-ADM-001` | `admin@ecovision.co` | `Admin2026!` | CRUD Dispositivos/Sensores/Reglas, Simulador IoT, Solicitudes de Usuarios y asignación territorial, Bandeja Global de Sugerencias, Auditoría |
| **Biólogo/a** | `USR-BIO-001` | `biologo@ecovision.co` | `Biologo2026!` | Series históricas, validación taxonómica, Índice Shannon `H'`, Exportar CSV/PDF, Sugerencias propias |
| **Guardaparque** | `USR-GUA-001` | `guardaparque@ecovision.co` | `Guarda2026!` | Mapa Ecológico en vivo, atención y resolución de alertas en campo, Sugerencias propias |

> Por seguridad, el acceso exige correo y contraseña verificados con `bcrypt` + JWT (`sessionStorage` independiente por pestaña). Los nuevos registros quedan en estado **Pendiente** (máx. 3 solicitudes cada 24h por dirección IP) hasta ser aprobados y asignados a una zona por un Administrador/a.

---

## 3. Funcionalidades Clave para el Usuario Final

1. **Mapa Ecológico Interactivo (`/mapa`):** 32 departamentos + Bogotá D.C. con piloto operativo en el **Huila**, capas base (Estándar, Topográfico, Satélite), polígonos de reservas, filtros por estado/batería `< 25%` y feed de alertas en vivo vía WebSocket.
2. **Alertas e IA (`/alertas`):** Detección automática de anomalías IA (Z-Score/MAD), reglas de umbral personalizadas y **alerta preventiva automática por batería baja (< 25%)** con resolución auditable (nota técnica >= 10 caracteres).
3. **Solicitudes de Usuarios (`/admin/solicitudes`):** Bandeja exclusiva de Administrador/a para aprobar (con asignación de rol, departamento, reserva y generación automática de `USR-ADM/BIO/GUA-###`), rechazar con motivo o editar asignaciones.
4. **Sugerencias y Mejoras (`/sugerencias`):** Envío de propuestas con imagen opcional desde cualquier rol, entrega en tiempo real al Administrador/a por WebSocket y filtros interactivos por estado (*En Espera / Nuevas*, *En Revisión*, *Implementadas*, *Descartadas*).
5. **Perfil Personalizable y Diseño 100% Responsivo (`/admin`):** Ubicado al final del menú lateral (debajo de Sugerencias). Avatar, foto de portada y encuadre vertical **guardados permanentemente en MySQL** (`PATCH /api/v1/auth/me/media`) para sincronizarse en cualquier PC o celular, modo oscuro persistente por usuario (manteniendo Login/Registro en modo claro) y adaptación completa a celular y tablet (menú deslizable, barra auto-ocultable al hacer scroll y tablas convertidas a tarjetas).

---

## 4. Despliegue Local en Windows (1 Comando)

### Requisitos previos
- MySQL / MariaDB en ejecución en `127.0.0.1:3306` (o SQLite para desarrollo local).
- Python 3.12+ y Node.js 20+.

### Inicialización de Base de Datos MySQL
```powershell
Get-Content "database\01_schema_ecovision.sql" -Raw | & "C:\xampp\mysql\bin\mysql.exe" -u root
Get-Content "database\02_seed_colombia_huila.sql" -Raw | & "C:\xampp\mysql\bin\mysql.exe" -u root
```

### Arranque Local
```powershell
.\start_ecovision.ps1
```
- **Aplicativo Web:** `http://localhost:5173`
- **API Swagger / OpenAPI:** `http://127.0.0.1:8000/docs`

---

## 5. Despliegue en Servidor con Docker Compose (Stack Completo IoT)

Incluye **5 contenedores orquestados**: `MySQL 8.0`, `Eclipse Mosquitto (MQTT)`, `Node-RED` (con flujo precargado `iot/nodered/flows.json`), `Backend FastAPI + IA` y `Frontend React + Nginx`.

```bash
docker compose up --build -d
```

| Servicio | URL / Puerto |
| :--- | :--- |
| **EcoVision Web (Nginx)** | `http://localhost:8080` |
| **Backend API + Swagger** | `http://localhost:8000/docs` |
| **Node-RED Flow Editor** | `http://localhost:1880` |
| **Mosquitto MQTT Broker** | `localhost:1883` |
| **MySQL 8.0** | `localhost:3307` (`ecovision_db`) |
