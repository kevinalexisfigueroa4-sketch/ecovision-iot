from datetime import timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import (
    Alerta,
    BitacoraAuditoria,
    Departamento,
    Dispositivo,
    Medicion,
    RegistroBiotico,
    Reserva,
    Rol,
    Sensor,
    Usuario,
    utcnow,
)
from app.schemas import AprobarSolicitudRequest, RechazarSolicitudRequest, UsuarioUpdateAdmin
from app.security import log_audit, require_roles
from app.user_codes import generate_user_code

router = APIRouter(prefix="/api/v1/admin", tags=["Administración y Auditoría"])


@router.get("/roles")
def list_roles(
    db: Session = Depends(get_db),
    _: Usuario = Depends(require_roles(["Administrador"])),
):
    return [{"id_rol": r.id_rol, "nombre": r.nombre, "descripcion": r.descripcion} for r in db.query(Rol).all()]


@router.get("/usuarios")
def list_usuarios(
    db: Session = Depends(get_db),
    _: Usuario = Depends(require_roles(["Administrador"])),
):
    users = db.query(Usuario).order_by(Usuario.id_usuario.asc()).all()
    return [
        {
            "id_usuario": u.id_usuario,
            "codigo_usuario": u.codigo_usuario,
            "uuid_publico": u.uuid_publico,
            "nombre_completo": u.nombre_completo,
            "correo": u.correo,
            "id_rol": u.id_rol,
            "rol": u.rol.nombre if u.rol else None,
            "estado_cuenta": u.estado_cuenta,
            "id_departamento": u.id_departamento,
            "departamento_nombre": u.departamento.nombre if u.departamento else None,
            "id_reserva": u.id_reserva,
            "reserva_nombre": u.reserva.nombre if u.reserva else None,
            "acepto_terminos": bool(u.acepto_terminos),
            "fecha_aceptacion_terminos": (
                u.fecha_aceptacion_terminos.isoformat() + "Z" if u.fecha_aceptacion_terminos else None
            ),
            "activo": bool(u.activo),
        }
        for u in users
    ]


@router.patch("/usuarios/{id_usuario}")
def update_usuario_admin(
    id_usuario: int,
    payload: UsuarioUpdateAdmin,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador"])),
):
    user = db.query(Usuario).filter(Usuario.id_usuario == id_usuario).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    updates = payload.model_dump(exclude_unset=True)

    target_is_admin = (user.rol and user.rol.nombre == "Administrador")
    is_self = (user.id_usuario == current_user.id_usuario)

    if is_self:
        if "activo" in updates and updates["activo"] is False:
            raise HTTPException(
                status_code=403,
                detail="No puedes inactivar tu propia cuenta de Administrador.",
            )
        if "id_rol" in updates and updates["id_rol"] is not None and updates["id_rol"] != user.id_rol:
            raise HTTPException(
                status_code=403,
                detail="No puedes cambiar tu propio rol de Administrador.",
            )
    elif target_is_admin:
        if "activo" in updates and updates["activo"] is False:
            raise HTTPException(
                status_code=403,
                detail="No está permitido inactivar la cuenta de otro Administrador.",
            )
        if "id_rol" in updates and updates["id_rol"] is not None and updates["id_rol"] != user.id_rol:
            raise HTTPException(
                status_code=403,
                detail="No está permitido cambiar el rol de otro Administrador.",
            )

    if "id_rol" in updates and updates["id_rol"] is not None:
        rol = db.query(Rol).filter(Rol.id_rol == updates["id_rol"]).first()
        if not rol:
            raise HTTPException(status_code=404, detail="Rol no encontrado")
        user.id_rol = rol.id_rol
    if "id_departamento" in updates:
        if updates["id_departamento"] is None:
            user.id_departamento = None
            user.id_reserva = None
        else:
            depto = db.query(Departamento).filter(Departamento.id_departamento == updates["id_departamento"]).first()
            if not depto:
                raise HTTPException(status_code=404, detail="Departamento no encontrado")
            user.id_departamento = depto.id_departamento
            if "id_reserva" not in updates and user.reserva and user.reserva.id_departamento != depto.id_departamento:
                user.id_reserva = None
    if "id_reserva" in updates:
        if updates["id_reserva"] is None:
            user.id_reserva = None
        else:
            reserva_obj = db.query(Reserva).filter(Reserva.id_reserva == updates["id_reserva"]).first()
            if not reserva_obj:
                raise HTTPException(status_code=404, detail="Reserva natural no encontrada")
            if user.id_departamento and reserva_obj.id_departamento != user.id_departamento:
                raise HTTPException(
                    status_code=400,
                    detail="La reserva seleccionada no pertenece al departamento asignado",
                )
            user.id_reserva = reserva_obj.id_reserva
    if "activo" in updates and updates["activo"] is not None:
        user.activo = bool(updates["activo"])
        if user.estado_cuenta in ("Activo", "Inactivo"):
            user.estado_cuenta = "Activo" if user.activo else "Inactivo"
    log_audit(db, current_user.id_usuario, "ACTUALIZAR_USUARIO", "usuarios", user.id_usuario, updates, request)
    db.commit()
    db.refresh(user)
    return {
        "id_usuario": user.id_usuario,
        "id_rol": user.id_rol,
        "rol": user.rol.nombre if user.rol else None,
        "id_departamento": user.id_departamento,
        "departamento_nombre": user.departamento.nombre if user.departamento else None,
        "id_reserva": user.id_reserva,
        "reserva_nombre": user.reserva.nombre if user.reserva else None,
        "activo": bool(user.activo),
        "estado_cuenta": user.estado_cuenta,
    }


@router.get("/solicitudes")
def list_solicitudes(
    estado: Optional[str] = "Pendiente",
    db: Session = Depends(get_db),
    _: Usuario = Depends(require_roles(["Administrador"])),
):
    now = utcnow()
    desde_24h = now - timedelta(hours=24)

    all_users = db.query(Usuario).order_by(Usuario.fecha_solicitud.desc()).all()

    # Conteo de solicitudes por IP en las ultimas 24h
    ip_counts_24h: dict[str, int] = {}
    for u in all_users:
        if u.ip_solicitud and u.fecha_solicitud and u.fecha_solicitud >= desde_24h:
            ip_counts_24h[u.ip_solicitud] = ip_counts_24h.get(u.ip_solicitud, 0) + 1

    pendientes_count = sum(1 for u in all_users if u.estado_cuenta == "Pendiente")
    activos_count = sum(1 for u in all_users if u.estado_cuenta == "Activo")
    rechazados_count = sum(1 for u in all_users if u.estado_cuenta == "Rechazado")

    valid_estados = {"Pendiente", "Activo", "Rechazado"}
    if estado in valid_estados:
        filtered = [u for u in all_users if u.estado_cuenta == estado]
    else:
        filtered = all_users

    # Ordenar más recientes primero: en Aprobadas/Rechazadas priorizar fecha_revision, luego fecha_solicitud e id_usuario
    if estado in ("Activo", "Rechazado"):
        filtered.sort(
            key=lambda u: (u.fecha_revision or u.fecha_solicitud, u.id_usuario),
            reverse=True,
        )
    else:
        filtered.sort(
            key=lambda u: (u.fecha_solicitud, u.id_usuario),
            reverse=True,
        )

    # Proximo codigo libre por cada rol (para vista previa en el modal de aprobacion)
    roles = db.query(Rol).all()
    proximo_codigo_por_rol = {r.nombre: generate_user_code(db, r.nombre) for r in roles}

    items = [
        {
            "id_usuario": u.id_usuario,
            "uuid_publico": u.uuid_publico,
            "codigo_usuario": u.codigo_usuario,
            "nombre_completo": u.nombre_completo,
            "correo": u.correo,
            "id_rol": u.id_rol,
            "rol": u.rol.nombre if u.rol else None,
            "estado_cuenta": u.estado_cuenta,
            "fecha_solicitud": u.fecha_solicitud.isoformat() + "Z" if u.fecha_solicitud else None,
            "ip_solicitud": u.ip_solicitud,
            "ip_solicitudes_24h": ip_counts_24h.get(u.ip_solicitud, 0) if u.ip_solicitud else 0,
            "acepto_terminos": bool(u.acepto_terminos),
            "fecha_aceptacion_terminos": (
                u.fecha_aceptacion_terminos.isoformat() + "Z" if u.fecha_aceptacion_terminos else None
            ),
            "nota_solicitud": u.nota_solicitud,
            "id_departamento": u.id_departamento,
            "departamento_nombre": u.departamento.nombre if u.departamento else None,
            "id_reserva": u.id_reserva,
            "reserva_nombre": u.reserva.nombre if u.reserva else None,
            "aprobado_por": u.revisor.nombre_completo if u.revisor else None,
            "aprobado_por_codigo": u.revisor.codigo_usuario if u.revisor else None,
            "fecha_revision": u.fecha_revision.isoformat() + "Z" if u.fecha_revision else None,
            "motivo_rechazo": u.motivo_rechazo,
            "activo": bool(u.activo),
        }
        for u in filtered
    ]

    return {
        "contadores": {
            "Pendiente": pendientes_count,
            "Activo": activos_count,
            "Rechazado": rechazados_count,
            "pendientes_count": pendientes_count,
        },
        "pendientes_count": pendientes_count,
        "proximo_codigo_por_rol": proximo_codigo_por_rol,
        "items": items,
    }


@router.post("/solicitudes/{id_usuario}/aprobar")
def aprobar_solicitud(
    id_usuario: int,
    payload: AprobarSolicitudRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador"])),
):
    user = db.query(Usuario).filter(Usuario.id_usuario == id_usuario).first()
    if not user:
        raise HTTPException(status_code=404, detail="Solicitud de usuario no encontrada")
    if user.estado_cuenta == "Activo":
        raise HTTPException(status_code=400, detail="Esta cuenta ya se encuentra aprobada y activa")

    rol = db.query(Rol).filter(Rol.id_rol == payload.id_rol).first()
    if not rol:
        raise HTTPException(status_code=404, detail="Rol seleccionado no encontrado")

    depto = db.query(Departamento).filter(Departamento.id_departamento == payload.id_departamento).first()
    if not depto:
        raise HTTPException(status_code=404, detail="Departamento seleccionado no encontrado")

    reserva_obj = None
    if payload.id_reserva is not None:
        reserva_obj = db.query(Reserva).filter(Reserva.id_reserva == payload.id_reserva).first()
        if not reserva_obj:
            raise HTTPException(status_code=404, detail="Reserva natural seleccionada no encontrada")
        if reserva_obj.id_departamento != depto.id_departamento:
            raise HTTPException(
                status_code=400,
                detail="La reserva seleccionada no pertenece al departamento elegido",
            )

    codigo_generado = user.codigo_usuario or generate_user_code(db, rol.nombre)
    now = utcnow()

    user.id_rol = rol.id_rol
    user.codigo_usuario = codigo_generado
    user.estado_cuenta = "Activo"
    user.activo = True
    user.id_departamento = depto.id_departamento
    user.id_reserva = reserva_obj.id_reserva if reserva_obj else None
    user.aprobado_por = current_user.id_usuario
    user.fecha_revision = now
    user.motivo_rechazo = None

    log_audit(
        db,
        current_user.id_usuario,
        "APROBAR_SOLICITUD_USUARIO",
        "usuarios",
        user.id_usuario,
        {
            "codigo_usuario": codigo_generado,
            "rol": rol.nombre,
            "departamento": depto.nombre,
            "reserva": reserva_obj.nombre if reserva_obj else None,
        },
        request,
    )
    db.commit()
    db.refresh(user)
    return {
        "id_usuario": user.id_usuario,
        "codigo_usuario": user.codigo_usuario,
        "estado_cuenta": user.estado_cuenta,
        "rol": rol.nombre,
        "departamento_nombre": depto.nombre,
        "reserva_nombre": reserva_obj.nombre if reserva_obj else None,
        "fecha_revision": user.fecha_revision.isoformat() + "Z",
    }


@router.post("/solicitudes/{id_usuario}/rechazar")
def rechazar_solicitud(
    id_usuario: int,
    payload: RechazarSolicitudRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador"])),
):
    user = db.query(Usuario).filter(Usuario.id_usuario == id_usuario).first()
    if not user:
        raise HTTPException(status_code=404, detail="Solicitud de usuario no encontrada")
    if user.estado_cuenta == "Activo":
        raise HTTPException(status_code=400, detail="No se puede rechazar una cuenta que ya está activa")

    motivo = payload.motivo_rechazo.strip()
    if len(motivo) < 10:
        raise HTTPException(status_code=400, detail="El motivo de rechazo debe tener al menos 10 caracteres")

    now = utcnow()
    user.estado_cuenta = "Rechazado"
    user.activo = False
    user.codigo_usuario = None
    user.aprobado_por = current_user.id_usuario
    user.fecha_revision = now
    user.motivo_rechazo = motivo

    log_audit(
        db,
        current_user.id_usuario,
        "RECHAZAR_SOLICITUD_USUARIO",
        "usuarios",
        user.id_usuario,
        {"correo": user.correo, "motivo_rechazo": motivo},
        request,
    )
    db.commit()
    return {
        "id_usuario": user.id_usuario,
        "estado_cuenta": user.estado_cuenta,
        "motivo_rechazo": user.motivo_rechazo,
        "fecha_revision": user.fecha_revision.isoformat() + "Z",
    }


@router.get("/auditoria")
def list_auditoria(
    limit: int = 100,
    db: Session = Depends(get_db),
    _: Usuario = Depends(require_roles(["Administrador"])),
):
    rows = db.query(BitacoraAuditoria).order_by(BitacoraAuditoria.fecha_hora_utc.desc()).limit(min(limit, 300)).all()
    return [
        {
            "id_auditoria": a.id_auditoria,
            "usuario": a.usuario.nombre_completo if a.usuario else "Sistema",
            "usuario_codigo": a.usuario.codigo_usuario if a.usuario else None,
            "accion": a.accion,
            "entidad_afectada": a.entidad_afectada,
            "id_registro_afectado": a.id_registro_afectado,
            "detalle_json": a.detalle_json,
            "ip_origen": a.ip_origen,
            "fecha_hora_utc": a.fecha_hora_utc.isoformat() + "Z",
        }
        for a in rows
    ]


@router.get("/kpis")
def executive_kpis(
    db: Session = Depends(get_db),
    _: Usuario = Depends(require_roles(["Administrador"])),
):
    return {
        "total_usuarios": db.query(Usuario).filter(Usuario.estado_cuenta == "Activo").count(),
        "solicitudes_pendientes": db.query(Usuario).filter(Usuario.estado_cuenta == "Pendiente").count(),
        "total_dispositivos": db.query(Dispositivo).count(),
        "total_sensores": db.query(Sensor).count(),
        "total_mediciones": db.query(Medicion).count(),
        "anomalias_ia_detectadas": db.query(Medicion).filter(Medicion.es_anomalia_ia == True).count(),
        "alertas_abiertas": db.query(Alerta).filter(Alerta.estado == "Abierta").count(),
        "alertas_en_atencion": db.query(Alerta).filter(Alerta.estado == "En Atencion").count(),
        "alertas_resueltas": db.query(Alerta).filter(Alerta.estado == "Resuelta").count(),
        "registros_bioticos": db.query(RegistroBiotico).count(),
    }
