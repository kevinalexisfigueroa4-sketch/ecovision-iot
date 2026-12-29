# EcoVision — Diseño e Implementación de Base de Datos (Semana 2)

- **Motor:** MySQL / MariaDB (`ecovision_db`, `utf8mb4_unicode_ci`, motor `InnoDB`)
- **Normalización:** Tercera Forma Normal (3FN) con integridad referencial estricta (`FOREIGN KEY`)
- **Scripts oficiales:**
  - [`database/01_schema_ecovision.sql`](../../database/01_schema_ecovision.sql)
  - [`database/02_seed_colombia_huila.sql`](../../database/02_seed_colombia_huila.sql)

## Resumen de las 12 Tablas (MER Oficial)

1. `roles` — Perfiles RBAC (`Administrador`, `Biologo`, `Guardaparque`).
2. `usuarios` — Credenciales con hash `bcrypt`, identificador legible único `codigo_usuario` (`USR-ADM-001`, `USR-BIO-001`, `USR-GUA-001`), `uuid_publico` (`UUID v4`), trazabilidad de aceptación de términos (Ley 1581 de 2012) y tokens de recuperación.
3. `bitacora_auditoria` — Registro inmutable de acciones críticas con `detalle_json`, usuario responsable (`codigo_usuario`), IP y fecha UTC.
4. `departamentos` — Catálogo completo de los **32 departamentos de Colombia + Bogotá D.C.** (33 registros, Huila `activo = TRUE`).
5. `reservas` — Áreas protegidas con tipo de ecosistema, hectáreas y `poligono_geojson`.
6. `dispositivos` — Estaciones IoT virtuales georreferenciadas (estrato, coordenadas GPS, batería solar y estado de conexión).
7. `sensores` — Sensores por dispositivo (`Temperatura`, `Humedad_Relativa`, `Bioacustica`, `Camara_Trampa`, `Radiacion_PAR`, `Humedad_Suelo`).
8. `mediciones` — Series temporales con índice compuesto `(id_sensor, fecha_hora_utc)` (RNF-10), etiqueta `es_anomalia_ia` y `puntaje_anomalia`.
9. `especies` — Catálogo taxonómico de fauna nativa del Huila con estado UICN.
10. `registros_bioticos` — Avistamientos simulados (imagen/audio) con confianza IA y flujo de validación por Biólogo.
11. `reglas_umbral` — Reglas estáticas (`>`, `<`, `!=`) por sensor.
12. `alertas` — Bandeja unificada (`IA_Anomalia` / `Regla_Umbral`) con ciclo `Abierta → En Atencion → Resuelta`.

## Diccionario de Datos — Tabla `usuarios` (Actualizado)

| Columna | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id_usuario` | `INT` | `PK, AUTO_INCREMENT` | Llave primaria interna numérica. |
| `id_rol` | `INT` | `FK -> roles.id_rol, NOT NULL` | Rol asignado (`Administrador`, `Biologo`, `Guardaparque`). |
| `codigo_usuario` | `VARCHAR(20)` | `NOT NULL, UNIQUE` | Identificador único visible generado automáticamente por rol: `USR-ADM-001`, `USR-BIO-001`, `USR-GUA-001`. |
| `uuid_publico` | `CHAR(36)` | `NOT NULL, UNIQUE` | Identificador público `UUID v4` utilizado en tokens JWT y referencias externas. |
| `nombre_completo` | `VARCHAR(100)` | `NOT NULL` | Nombre completo del usuario. |
| `correo` | `VARCHAR(120)` | `NOT NULL, UNIQUE` | Correo electrónico único de acceso. |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Hash seguro `bcrypt`. |
| `acepto_terminos` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Consentimiento de Términos y Condiciones (Ley 1581 de 2012). |
| `fecha_aceptacion_terminos` | `DATETIME` | `NULL` | Marca temporal UTC de aceptación. |
| `token_recuperacion` | `VARCHAR(255)` | `NULL` | Token temporal de restablecimiento de contraseña. |
| `expiracion_token` | `DATETIME` | `NULL` | Fecha/hora de vencimiento del token. |
| `activo` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Estado de la cuenta (`TRUE` activa / `FALSE` suspendida). |

### Usuarios Semilla Oficiales
- **`USR-ADM-001`** — Kevin Alexis Figueroa (`admin@ecovision.co`, Rol: `Administrador`)
- **`USR-BIO-001`** — Dra. Camila Rojas (`biologo@ecovision.co`, Rol: `Biologo`)
- **`USR-GUA-001`** — Carlos Andres Mendez (`guardaparque@ecovision.co`, Rol: `Guardaparque`)
