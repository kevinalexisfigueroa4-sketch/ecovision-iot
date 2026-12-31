from datetime import timedelta
import secrets
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import Rol, Usuario, utcnow
from app.schemas import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
)
from app.security import (
    create_access_token,
    get_current_user,
    hash_password,
    log_audit,
    verify_password,
)
from app.user_codes import generate_public_uuid, obtener_ip_cliente

router = APIRouter(prefix="/api/v1/auth", tags=["Autenticación"])


def _serialize_user(user: Usuario) -> dict:
    return {
        "id_usuario": user.id_usuario,
        "codigo_usuario": user.codigo_usuario,
        "uuid_publico": user.uuid_publico,
        "nombre_completo": user.nombre_completo,
        "correo": user.correo,
        "rol": user.rol.nombre if user.rol else "Guardaparque",
        "id_rol": user.id_rol,
        "estado_cuenta": user.estado_cuenta,
        "fecha_solicitud": user.fecha_solicitud.isoformat() + "Z" if user.fecha_solicitud else None,
        "nota_solicitud": user.nota_solicitud,
        "id_departamento": user.id_departamento,
        "departamento_nombre": user.departamento.nombre if user.departamento else None,
        "id_reserva": user.id_reserva,
        "reserva_nombre": user.reserva.nombre if user.reserva else None,
        "acepto_terminos": bool(user.acepto_terminos),
        "fecha_aceptacion_terminos": (
            user.fecha_aceptacion_terminos.isoformat() + "Z" if user.fecha_aceptacion_terminos else None
        ),
        "avatar_base64": user.avatar_base64,
        "portada_base64": user.portada_base64,
        "portada_pos_y": user.portada_pos_y if user.portada_pos_y is not None else 50,
        "activo": bool(user.activo),
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    ip_real = obtener_ip_cliente(request)
    correo_clean = payload.correo.strip()
    now = utcnow()
    limite_ip = settings.MAX_REGISTROS_IP_DIA
    desde_24h = now - timedelta(hours=24)

    # Control de limite de solicitudes de registro diarias por direccion IP
    conteo_ip_24h = (
        db.query(Usuario)
        .filter(Usuario.ip_solicitud == ip_real, Usuario.fecha_solicitud >= desde_24h)
        .count()
    )
    if conteo_ip_24h >= limite_ip:
        log_audit(
            db,
            None,
            "REGISTRO_BLOQUEADO_IP",
            "usuarios",
            None,
            {"ip_solicitud": ip_real, "correo_intentado": correo_clean, "intentos_24h": conteo_ip_24h},
            request,
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=(
                f"Se ha alcanzado el límite máximo de {limite_ip} solicitudes de registro por día "
                "desde esta dirección IP. Intenta nuevamente en 24 horas."
            ),
        )

    if not payload.acepto_terminos:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Debe leer y aceptar los Términos y Condiciones (Ley 1581 de 2012)",
        )
    existing = db.query(Usuario).filter(Usuario.correo == correo_clean).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="El correo electrónico ya está registrado")

    role_name = payload.rol if payload.rol in ("Biologo", "Guardaparque") else "Biologo"
    rol = db.query(Rol).filter(Rol.nombre == role_name).first()
    if not rol:
        raise HTTPException(status_code=500, detail="Rol no configurado en base de datos")

    user = Usuario(
        id_rol=rol.id_rol,
        codigo_usuario=None,
        uuid_publico=generate_public_uuid(),
        nombre_completo=payload.nombre_completo.strip(),
        correo=correo_clean,
        password_hash=hash_password(payload.password),
        estado_cuenta="Pendiente",
        fecha_solicitud=now,
        ip_solicitud=ip_real,
        nota_solicitud=(payload.nota_solicitud or "").strip() or None,
        acepto_terminos=True,
        fecha_aceptacion_terminos=now,
        activo=False,
    )
    db.add(user)
    db.flush()
    log_audit(
        db,
        user.id_usuario,
        "SOLICITUD_REGISTRO_USUARIO",
        "usuarios",
        user.id_usuario,
        {"rol_solicitado": role_name, "ip_solicitud": ip_real, "estado_cuenta": "Pendiente"},
        request,
    )
    db.commit()
    db.refresh(user)
    return {
        "estado_cuenta": "Pendiente",
        "message": (
            "Tu solicitud de registro fue recibida. Un administrador revisará tu perfil y asignará "
            "tu zona antes de activar tu acceso."
        ),
        "fecha_solicitud": user.fecha_solicitud.isoformat() + "Z",
        "user": _serialize_user(user),
    }


@router.post("/login")
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(Usuario).filter(Usuario.correo == payload.correo.strip()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Correo electrónico o contraseña incorrectos",
        )
    if user.estado_cuenta == "Pendiente":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tu solicitud de cuenta está pendiente de aprobación por un administrador.",
        )
    if user.estado_cuenta == "Rechazado":
        motivo = user.motivo_rechazo or "No especificado."
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Tu solicitud de cuenta fue rechazada por un administrador. Motivo: {motivo}",
        )
    if user.estado_cuenta == "Inactivo" or not user.activo:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cuenta desactivada por un administrador.",
        )

    log_audit(db, user.id_usuario, "LOGIN", "usuarios", user.id_usuario, {"correo": user.correo}, request)
    db.commit()
    token = create_access_token(user)
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(user)}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(Usuario).filter(Usuario.correo == payload.correo.strip()).first()
    if not user:
        raise HTTPException(status_code=404, detail="No existe una cuenta asociada a ese correo")
    token = secrets.token_urlsafe(32)
    user.token_recuperacion = token
    user.expiracion_token = utcnow() + timedelta(minutes=15)
    log_audit(db, user.id_usuario, "SOLICITUD_RECUPERACION", "usuarios", user.id_usuario, None, request)
    db.commit()
    return {
        "message": "Token de recuperación generado (válido por 15 minutos)",
        "reset_token": token,
        "demo_reset_link": f"/reset-password?token={token}",
        "expires_in_minutes": 15,
    }


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(Usuario).filter(Usuario.token_recuperacion == payload.token).first()
    if not user or not user.expiracion_token or user.expiracion_token < utcnow():
        raise HTTPException(status_code=400, detail="Token de recuperación inválido o expirado")
    user.password_hash = hash_password(payload.nueva_password)
    user.token_recuperacion = None
    user.expiracion_token = None
    log_audit(db, user.id_usuario, "RESTABLECER_PASSWORD", "usuarios", user.id_usuario, None, request)
    db.commit()
    return {"message": "Contraseña actualizada correctamente"}


class ProfileMediaUpdate(BaseModel):
    avatar_base64: Optional[str] = Field(default=None, max_length=4_500_000)
    portada_base64: Optional[str] = Field(default=None, max_length=6_000_000)
    portada_pos_y: Optional[int] = Field(default=None, ge=0, le=100)


@router.get("/me")
def get_profile(current_user: Usuario = Depends(get_current_user)):
    return _serialize_user(current_user)


@router.patch("/me/media")
def update_profile_media(
    payload: ProfileMediaUpdate,
    current_user: Usuario = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Guarda el avatar, la foto de portada y el encuadre vertical del perfil en la base de datos."""
    fields = payload.model_fields_set
    if "avatar_base64" in fields:
        if payload.avatar_base64 and not payload.avatar_base64.startswith("data:image/"):
            raise HTTPException(status_code=400, detail="Formato de imagen de avatar no válido")
        current_user.avatar_base64 = payload.avatar_base64
    if "portada_base64" in fields:
        if payload.portada_base64 and not payload.portada_base64.startswith("data:image/"):
            raise HTTPException(status_code=400, detail="Formato de imagen de portada no válido")
        current_user.portada_base64 = payload.portada_base64
    if "portada_pos_y" in fields and payload.portada_pos_y is not None:
        current_user.portada_pos_y = max(0, min(100, int(payload.portada_pos_y)))
    db.commit()
    db.refresh(current_user)
    return _serialize_user(current_user)


@router.put("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    current_user: Usuario = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.password_actual, current_user.password_hash):
        raise HTTPException(status_code=400, detail="La contraseña actual es incorrecta")
    current_user.password_hash = hash_password(payload.nueva_password)
    log_audit(db, current_user.id_usuario, "CAMBIO_PASSWORD", "usuarios", current_user.id_usuario, None, request)
    db.commit()
    return {"message": "Contraseña actualizada exitosamente"}
