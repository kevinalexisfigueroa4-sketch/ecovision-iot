import re
import uuid
from fastapi import Request
from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.models import Rol, Usuario, utcnow

ROLE_CODE_PREFIX = {
    "Administrador": "ADM",
    "Biologo": "BIO",
    "Guardaparque": "GUA",
}


def get_role_prefix(role_name: str) -> str:
    return ROLE_CODE_PREFIX.get(role_name or "", "USR")


def generate_public_uuid() -> str:
    return str(uuid.uuid4())


def obtener_ip_cliente(request: Request) -> str:
    """Lee primero X-Forwarded-For (primer valor), luego X-Real-IP y como fallback request.client.host."""
    xff = request.headers.get("x-forwarded-for")
    if xff:
        first_ip = xff.split(",")[0].strip()
        if first_ip:
            return first_ip[:45]
    x_real = request.headers.get("x-real-ip")
    if x_real and x_real.strip():
        return x_real.strip()[:45]
    if request.client and request.client.host:
        return request.client.host[:45]
    return "127.0.0.1"


def generate_user_code(db: Session, role_name: str) -> str:
    prefix = get_role_prefix(role_name)
    pattern = re.compile(rf"^USR-{re.escape(prefix)}-(\d+)$")
    existing = (
        db.query(Usuario.codigo_usuario)
        .filter(Usuario.codigo_usuario.isnot(None))
        .filter(Usuario.codigo_usuario.like(f"USR-{prefix}-%"))
        .all()
    )
    max_num = 0
    for (code,) in existing:
        if not code:
            continue
        match = pattern.match(code.strip())
        if match:
            max_num = max(max_num, int(match.group(1)))
    return f"USR-{prefix}-{max_num + 1:03d}"


def ensure_user_code_columns_and_backfill(engine: Engine, db: Session) -> None:
    """Agrega columnas de codigo_usuario, uuid_publico y flujo de solicitudes si la tabla ya existia."""
    inspector = inspect(engine)
    if not inspector.has_table("usuarios"):
        return

    existing_cols = {col["name"] for col in inspector.get_columns("usuarios")}
    dialect = engine.dialect.name
    now_iso = utcnow().strftime("%Y-%m-%d %H:%M:%S")

    migrations = [
        ("codigo_usuario", "ALTER TABLE usuarios ADD COLUMN codigo_usuario VARCHAR(20)"),
        ("uuid_publico", "ALTER TABLE usuarios ADD COLUMN uuid_publico VARCHAR(36)"),
        ("estado_cuenta", "ALTER TABLE usuarios ADD COLUMN estado_cuenta VARCHAR(20) NOT NULL DEFAULT 'Activo'"),
        ("fecha_solicitud", f"ALTER TABLE usuarios ADD COLUMN fecha_solicitud DATETIME NOT NULL DEFAULT '{now_iso}'"),
        ("ip_solicitud", "ALTER TABLE usuarios ADD COLUMN ip_solicitud VARCHAR(45)"),
        ("nota_solicitud", "ALTER TABLE usuarios ADD COLUMN nota_solicitud VARCHAR(255)"),
        ("id_departamento", "ALTER TABLE usuarios ADD COLUMN id_departamento INTEGER"),
        ("id_reserva", "ALTER TABLE usuarios ADD COLUMN id_reserva INTEGER"),
        ("aprobado_por", "ALTER TABLE usuarios ADD COLUMN aprobado_por INTEGER"),
        ("fecha_revision", "ALTER TABLE usuarios ADD COLUMN fecha_revision DATETIME"),
        ("motivo_rechazo", "ALTER TABLE usuarios ADD COLUMN motivo_rechazo TEXT"),
        (
            "avatar_base64",
            f"ALTER TABLE usuarios ADD COLUMN avatar_base64 {'TEXT' if dialect == 'sqlite' else 'MEDIUMTEXT'}",
        ),
        (
            "portada_base64",
            f"ALTER TABLE usuarios ADD COLUMN portada_base64 {'TEXT' if dialect == 'sqlite' else 'MEDIUMTEXT'}",
        ),
        ("portada_pos_y", "ALTER TABLE usuarios ADD COLUMN portada_pos_y INT NOT NULL DEFAULT 50"),
    ]

    with engine.begin() as conn:
        for col_name, ddl in migrations:
            if col_name not in existing_cols:
                conn.execute(text(ddl))

        # Indices (compatibles con SQLite y MySQL)
        if dialect == "sqlite":
            conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_usuarios_codigo_usuario ON usuarios (codigo_usuario)"))
            conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_usuarios_uuid_publico ON usuarios (uuid_publico)"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS idx_usuarios_ip_fecha ON usuarios (ip_solicitud, fecha_solicitud)"))
        else:
            existing_indexes = {idx["name"] for idx in inspector.get_indexes("usuarios")}
            if "idx_usuarios_ip_fecha" not in existing_indexes:
                conn.execute(text("CREATE INDEX idx_usuarios_ip_fecha ON usuarios (ip_solicitud, fecha_solicitud)"))

    # Rellenar codigos, UUIDs y estado_cuenta faltantes en orden de creacion (id_usuario ASC)
    roles_by_id = {r.id_rol: r.nombre for r in db.query(Rol).all()}
    all_users = db.query(Usuario).order_by(Usuario.id_usuario.asc()).all()
    changed = False

    for user in all_users:
        role_name = roles_by_id.get(user.id_rol, "Guardaparque")
        if not user.uuid_publico:
            user.uuid_publico = generate_public_uuid()
            changed = True
        if not user.estado_cuenta:
            user.estado_cuenta = "Activo" if user.activo else "Inactivo"
            changed = True
        if not user.fecha_solicitud:
            user.fecha_solicitud = user.fecha_aceptacion_terminos or utcnow()
            changed = True
        if user.estado_cuenta == "Activo" and not user.codigo_usuario:
            user.codigo_usuario = generate_user_code(db, role_name)
            db.flush()
            changed = True

    if changed:
        db.commit()

    # Migracion compatible para columna imagen_base64 en sugerencias
    if inspector.has_table("sugerencias"):
        sug_cols = {col["name"] for col in inspector.get_columns("sugerencias")}
        if "imagen_base64" not in sug_cols:
            with engine.begin() as conn:
                col_type = "TEXT" if dialect == "sqlite" else "LONGTEXT"
                conn.execute(text(f"ALTER TABLE sugerencias ADD COLUMN imagen_base64 {col_type}"))
