-- ============================================================================
-- EcoVision — Migración Compatible: Códigos de Usuario, Solicitudes y Límite IP
-- Ejecutar sobre una base de datos MySQL/MariaDB existente (ecovision_db)
-- ============================================================================

USE ecovision_db;

ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS codigo_usuario VARCHAR(20) NULL UNIQUE AFTER id_rol,
  ADD COLUMN IF NOT EXISTS uuid_publico CHAR(36) NULL UNIQUE AFTER codigo_usuario,
  ADD COLUMN IF NOT EXISTS estado_cuenta ENUM('Pendiente', 'Activo', 'Rechazado', 'Inactivo') NOT NULL DEFAULT 'Pendiente' AFTER password_hash,
  ADD COLUMN IF NOT EXISTS fecha_solicitud DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP AFTER estado_cuenta,
  ADD COLUMN IF NOT EXISTS ip_solicitud VARCHAR(45) NULL AFTER fecha_solicitud,
  ADD COLUMN IF NOT EXISTS nota_solicitud VARCHAR(255) NULL AFTER ip_solicitud,
  ADD COLUMN IF NOT EXISTS id_departamento INT NULL AFTER nota_solicitud,
  ADD COLUMN IF NOT EXISTS id_reserva INT NULL AFTER id_departamento,
  ADD COLUMN IF NOT EXISTS aprobado_por INT NULL AFTER id_reserva,
  ADD COLUMN IF NOT EXISTS fecha_revision DATETIME NULL AFTER aprobado_por,
  ADD COLUMN IF NOT EXISTS motivo_rechazo TEXT NULL AFTER fecha_revision;

CREATE INDEX idx_usuarios_ip_fecha ON usuarios (ip_solicitud, fecha_solicitud);

UPDATE usuarios
SET uuid_publico = UUID()
WHERE uuid_publico IS NULL OR uuid_publico = '';

UPDATE usuarios
SET estado_cuenta = IF(activo = TRUE, 'Activo', 'Inactivo')
WHERE estado_cuenta = 'Pendiente' AND codigo_usuario IS NOT NULL;

ALTER TABLE usuarios
  MODIFY COLUMN uuid_publico CHAR(36) NOT NULL;
