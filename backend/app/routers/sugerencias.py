from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Sugerencia, Usuario, utcnow
from app.schemas import SugerenciaCreate, SugerenciaUpdateAdmin
from app.security import get_current_user, log_audit, require_roles
from app.ws_manager import ws_manager

router = APIRouter(prefix="/api/v1/sugerencias", tags=["Sugerencias"])


def _serialize_sugerencia(s: Sugerencia) -> dict:
    return {
        "id_sugerencia": s.id_sugerencia,
        "categoria": s.categoria,
        "asunto": s.asunto,
        "mensaje": s.mensaje,
        "imagen_base64": s.imagen_base64,
        "estado": s.estado,
        "respuesta_admin": s.respuesta_admin,
        "creada_en": s.creada_en.isoformat() + "Z" if s.creada_en else None,
        "revisada_en": s.revisada_en.isoformat() + "Z" if s.revisada_en else None,
        "autor_id": s.id_usuario,
        "autor_nombre": s.autor.nombre_completo if s.autor else "Usuario",
        "autor_correo": s.autor.correo if s.autor else None,
        "autor_rol": s.autor.rol.nombre if (s.autor and s.autor.rol) else None,
        "autor_codigo": s.autor.codigo_usuario if s.autor else None,
        "revisada_por": s.revisor.nombre_completo if s.revisor else None,
        "revisada_por_codigo": s.revisor.codigo_usuario if s.revisor else None,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_sugerencia(
    payload: SugerenciaCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    """Cualquier usuario autenticado (Administrador, Biólogo o Guardaparque) puede enviar sugerencias."""
    sug = Sugerencia(
        id_usuario=current_user.id_usuario,
        categoria=payload.categoria,
        asunto=payload.asunto.strip(),
        mensaje=payload.mensaje.strip(),
        imagen_base64=payload.imagen_base64,
        estado="Nueva",
        creada_en=utcnow(),
    )
    db.add(sug)
    db.flush()
    log_audit(
        db,
        current_user.id_usuario,
        "CREAR_SUGERENCIA",
        "sugerencias",
        sug.id_sugerencia,
        {"categoria": sug.categoria, "asunto": sug.asunto},
        request,
    )
    db.commit()
    db.refresh(sug)
    serialized = _serialize_sugerencia(sug)
    await ws_manager.broadcast({"type": "new_suggestion", "data": serialized})
    return serialized


@router.get("/mias")
def list_mis_sugerencias(
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    """Cada usuario puede consultar únicamente sus propias sugerencias enviadas."""
    rows = (
        db.query(Sugerencia)
        .filter(Sugerencia.id_usuario == current_user.id_usuario)
        .order_by(Sugerencia.creada_en.desc(), Sugerencia.id_sugerencia.desc())
        .all()
    )
    return {"total": len(rows), "items": [_serialize_sugerencia(s) for s in rows]}


@router.get("")
def list_all_sugerencias(
    estado: Optional[str] = None,
    db: Session = Depends(get_db),
    _: Usuario = Depends(require_roles(["Administrador"])),
):
    """Exclusivo para Administradores: devuelve todas las sugerencias enviadas por todos los usuarios."""
    all_rows = (
        db.query(Sugerencia)
        .order_by(Sugerencia.creada_en.desc(), Sugerencia.id_sugerencia.desc())
        .all()
    )
    contadores = {
        "Nueva": sum(1 for s in all_rows if s.estado == "Nueva"),
        "En Revision": sum(1 for s in all_rows if s.estado == "En Revision"),
        "Implementada": sum(1 for s in all_rows if s.estado == "Implementada"),
        "Descartada": sum(1 for s in all_rows if s.estado == "Descartada"),
        "Total": len(all_rows),
        "nuevas_count": sum(1 for s in all_rows if s.estado == "Nueva"),
    }
    valid_estados = {"Nueva", "En Revision", "Implementada", "Descartada"}
    filtered = [s for s in all_rows if s.estado == estado] if estado in valid_estados else all_rows
    return {
        "contadores": contadores,
        "nuevas_count": contadores["nuevas_count"],
        "items": [_serialize_sugerencia(s) for s in filtered],
    }


@router.patch("/{id_sugerencia}")
async def update_sugerencia_admin(
    id_sugerencia: int,
    payload: SugerenciaUpdateAdmin,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador"])),
):
    """Exclusivo para Administradores: actualiza estado y respuesta de una sugerencia."""
    sug = db.query(Sugerencia).filter(Sugerencia.id_sugerencia == id_sugerencia).first()
    if not sug:
        raise HTTPException(status_code=404, detail="Sugerencia no encontrada")

    sug.estado = payload.estado
    if payload.respuesta_admin is not None:
        sug.respuesta_admin = payload.respuesta_admin.strip() or None
    sug.revisada_por = current_user.id_usuario
    sug.revisada_en = utcnow()

    log_audit(
        db,
        current_user.id_usuario,
        "ACTUALIZAR_SUGERENCIA",
        "sugerencias",
        sug.id_sugerencia,
        {"estado": sug.estado, "respuesta_admin": sug.respuesta_admin},
        request,
    )
    db.commit()
    db.refresh(sug)
    serialized = _serialize_sugerencia(sug)
    await ws_manager.broadcast({"type": "suggestion_updated", "data": serialized})
    return serialized
