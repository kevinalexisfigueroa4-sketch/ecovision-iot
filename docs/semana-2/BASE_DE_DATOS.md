# EcoVision — Diseño e Implementación de Base de Datos y MER (Semana 2 — Actualizado v3.1)

- **Motor:** MySQL 8.0 / MariaDB (`ecovision_db`, `utf8mb4_unicode_ci`, motor `InnoDB`) — Desplegado en producción sobre **TiDB Cloud Starter (MySQL 8.0 compatible con TLS)**
- **Normalización:** Tercera Forma Normal (3FN) con integridad referencial estricta (`FOREIGN KEY`)
- **Scripts oficiales:**
  - [`database/01_schema_ecovision.sql`](../../database/01_schema_ecovision.sql)
  - [`database/02_seed_colombia_huila.sql`](../../database/02_seed_colombia_huila.sql)
  - [`database/03_migration_solicitudes_usuarios.sql`](../../database/03_migration_solicitudes_usuarios.sql)

---

## 1. Resumen de las 13 Tablas (MER Oficial v3.1)

1. `roles` — Perfiles RBAC (`Administrador`, `Biologo`, `Guardaparque`).
2. `usuarios` — Credenciales `bcrypt`, código legible por rol `codigo_usuario` (`USR-ADM-001`, `USR-BIO-001`, `USR-GUA-001`, asignado al aprobar), `uuid_publico` (`UUID v4`), flujo de aprobación territorial (`estado_cuenta`, `fecha_solicitud`, `ip_solicitud`, `nota_solicitud`, `id_departamento`, `id_reserva`, `aprobado_por`, `fecha_revision`, `motivo_rechazo`), trazabilidad Ley 1581 y multimedia persistente de perfil (`avatar_base64`, `portada_base64`, `portada_pos_y`).
3. `bitacora_auditoria` — Registro inmutable de acciones críticas con `detalle_json`, usuario responsable (`codigo_usuario`), IP y fecha UTC (incluyendo bloqueos `REGISTRO_BLOQUEADO_IP`, aprobaciones, rechazos y sugerencias).
4. `departamentos` — Catálogo completo de los **32 departamentos de Colombia + Bogotá D.C.** (33 registros, Huila `activo = TRUE`).
5. `reservas` — Áreas protegidas con tipo de ecosistema, hectáreas y `poligono_geojson`.
6. `dispositivos` — Estaciones IoT virtuales georreferenciadas (estrato, coordenadas GPS, batería solar con umbral preventivo `< 25%` y estado de conexión).
7. `sensores` — Sensores por dispositivo (`Temperatura`, `Humedad_Relativa`, `Bioacustica`, `Camara_Trampa`, `Radiacion_PAR`, `Humedad_Suelo`).
8. `mediciones` — Series temporales con índice compuesto `(id_sensor, fecha_hora_utc)` (RNF-10), etiqueta `es_anomalia_ia` y `puntaje_anomalia`.
9. `especies` — Catálogo taxonómico de fauna nativa del Huila con estado UICN.
10. `registros_bioticos` — Avistamientos simulados (imagen/audio) con confianza IA y flujo de validación por Biólogo/a.
11. `reglas_umbral` — Reglas estáticas (`>`, `<`, `!=`) por sensor.
12. `alertas` — Bandeja unificada (`IA_Anomalia` / `Regla_Umbral`, incluyendo alerta preventiva automática de batería `< 25%`) con ciclo `Abierta → En Atencion → Resuelta`.
13. `sugerencias` — Buzón de sugerencias y mejoras en tiempo real con imagen opcional (`imagen_base64`), estados (`Nueva`, `En Revision`, `Implementada`, `Descartada`) y trazabilidad de respuesta administrativa.

---

## 2. Diagrama Entidad-Relación (MER — 13 Tablas en 3FN)

```mermaid
erDiagram
    roles ||--o{ usuarios : "asigna"
    departamentos ||--o{ reservas : "contiene"
    departamentos ||--o{ usuarios : "asigna_zona"
    reservas ||--o{ usuarios : "asigna_reserva"
    usuarios ||--o{ usuarios : "aprobado_por"
    usuarios ||--o{ bitacora_auditoria : "registra"
    usuarios ||--o{ sugerencias : "envia"
    usuarios ||--o{ sugerencias : "revisa"
    departamentos ||--o{ dispositivos : "ubica"
    reservas ||--o{ dispositivos : "monitorea"
    dispositivos ||--o{ sensores : "integra"
    sensores ||--o{ mediciones : "genera"
    sensores ||--o{ reglas_umbral : "evalua"
    mediciones ||--o{ alertas : "dispara"
    reglas_umbral ||--o{ alertas : "origina"
    usuarios ||--o{ alertas : "atiende"
    dispositivos ||--o{ registros_bioticos : "captura"
    especies ||--o{ registros_bioticos : "clasifica"
    usuarios ||--o{ registros_bioticos : "valida"
```

---

## 3. Diccionario de Datos — Tabla `usuarios` (Actualizado v3.1)

| Columna | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id_usuario` | `INT` | `PK, AUTO_INCREMENT` | Llave primaria interna numérica. |
| `id_rol` | `INT` | `FK -> roles.id_rol, NOT NULL` | Rol asignado (`Administrador`, `Biologo`, `Guardaparque`). |
| `codigo_usuario` | `VARCHAR(20)` | `NULL, UNIQUE` | Código visible (`USR-ADM-001`, `USR-BIO-001`, `USR-GUA-001`); `NULL` mientras la solicitud está Pendiente o Rechazada. |
| `uuid_publico` | `CHAR(36)` | `NOT NULL, UNIQUE` | Identificador público `UUID v4` usado en JWT y API. |
| `nombre_completo` | `VARCHAR(100)` | `NOT NULL` | Mín. 1 nombre (>= 3 caracteres) y exactamente 2 apellidos (>= 2 caracteres cada uno). |
| `correo` | `VARCHAR(120)` | `NOT NULL, UNIQUE` | Correo electrónico único de acceso. |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Hash seguro `bcrypt`. |
| `estado_cuenta` | `ENUM` | `NOT NULL, DEFAULT 'Pendiente'` | Valores: `'Pendiente'`, `'Activo'`, `'Rechazado'`, `'Inactivo'`. |
| `fecha_solicitud` | `DATETIME` | `NOT NULL, DEFAULT CURRENT_TIMESTAMP` | Fecha y hora UTC de registro de la solicitud. |
| `ip_solicitud` | `VARCHAR(45)` | `NULL, INDEX(ip_solicitud, fecha_solicitud)` | IP real del solicitante (IPv4/IPv6) para límite diario de 3 solicitudes/24h. |
| `nota_solicitud` | `VARCHAR(255)` | `NULL` | Institución, reserva o justificación opcional del solicitante. |
| `id_departamento` | `INT` | `FK -> departamentos.id_departamento, NULL` | Departamento territorial asignado al aprobar. |
| `id_reserva` | `INT` | `FK -> reservas.id_reserva, NULL` | Reserva natural asignada al aprobar. |
| `aprobado_por` | `INT` | `FK -> usuarios.id_usuario, NULL` | Administrador/a que aprobó o rechazó la solicitud. |
| `fecha_revision` | `DATETIME` | `NULL` | Marca temporal UTC de la revisión administrativa. |
| `motivo_rechazo` | `TEXT` | `NULL` | Justificación obligatoria (>= 10 caracteres) si la cuenta fue rechazada. |
| `acepto_terminos` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Consentimiento Ley 1581 de 2012. |
| `fecha_aceptacion_terminos` | `DATETIME` | `NULL` | Marca temporal UTC de aceptación de términos. |
| `token_recuperacion` | `VARCHAR(255)` | `NULL` | Token temporal de restablecimiento de contraseña. |
| `expiracion_token` | `DATETIME` | `NULL` | Fecha/hora de vencimiento del token. |
| `avatar_base64` | `MEDIUMTEXT` | `NULL` | Foto de perfil del usuario (WebP base64) persistida en BD para todos los dispositivos. |
| `portada_base64` | `MEDIUMTEXT` | `NULL` | Foto de portada del perfil (WebP base64) persistida en BD. |
| `portada_pos_y` | `INT` | `NOT NULL, DEFAULT 50` | Encuadre vertical (`0` a `100%`) de la portada del perfil. |
| `activo` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Indicador booleano de acceso activo. |

---

## 4. Diccionario de Datos — Tabla `sugerencias` (Nueva v3.1)

| Columna | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id_sugerencia` | `BIGINT` | `PK, AUTO_INCREMENT` | Identificador único de la sugerencia. |
| `id_usuario` | `INT` | `FK -> usuarios.id_usuario, NOT NULL` | Autor de la sugerencia (cualquier rol autenticado). |
| `categoria` | `VARCHAR(40)` | `NOT NULL` | `Mejora`, `Nueva Funcionalidad`, `Reporte de Error`, `Territorio / Sensores`, `Otro`. |
| `asunto` | `VARCHAR(120)` | `NOT NULL` | Título breve de la propuesta (mín. 3 caracteres). |
| `mensaje` | `TEXT` | `NOT NULL` | Descripción detallada (mín. 10 caracteres). |
| `imagen_base64` | `LONGTEXT` | `NULL` | Captura o imagen adjunta opcional en formato base64. |
| `estado` | `ENUM` | `NOT NULL, DEFAULT 'Nueva'` | Valores: `'Nueva'`, `'En Revision'`, `'Implementada'`, `'Descartada'`. |
| `respuesta_admin` | `TEXT` | `NULL` | Respuesta o nota del Administrador/a. |
| `revisada_por` | `INT` | `FK -> usuarios.id_usuario, NULL` | Administrador/a que gestionó la sugerencia. |
| `creada_en` | `DATETIME` | `NOT NULL, DEFAULT CURRENT_TIMESTAMP` | Fecha y hora UTC de envío. |
| `revisada_en` | `DATETIME` | `NULL` | Fecha y hora UTC de última revisión administrativa. |

### Usuarios Semilla Oficiales
- **`USR-ADM-001`** — Kevin Alexis Figueroa (`admin@ecovision.co`, Rol: `Administrador`, Estado: `Activo`)
- **`USR-BIO-001`** — Dra. Camila Rojas (`biologo@ecovision.co`, Rol: `Biologo`, Huila / La Tatacoa, Estado: `Activo`)
- **`USR-GUA-001`** — Carlos Andres Mendez (`guardaparque@ecovision.co`, Rol: `Guardaparque`, Huila / La Tatacoa, Estado: `Activo`)
