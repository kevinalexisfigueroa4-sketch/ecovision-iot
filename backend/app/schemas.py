from datetime import datetime
from typing import Any, List, Optional
from pydantic import BaseModel, EmailStr, Field, field_validator


# --- AUTH ---
class RegisterRequest(BaseModel):
    nombre_completo: str = Field(..., min_length=3, max_length=80)
    correo: EmailStr = Field(..., max_length=150)
    password: str = Field(..., min_length=8, max_length=100)
    rol: str = Field(default="Biologo")
    acepto_terminos: bool
    nota_solicitud: Optional[str] = Field(default=None, max_length=255)

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if not any(c.isupper() for c in v):
            raise ValueError("La contraseña debe contener al menos una letra mayúscula")
        if not any(c.isdigit() for c in v):
            raise ValueError("La contraseña debe contener al menos un número")
        if not any(not c.isalnum() and not c.isspace() for c in v):
            raise ValueError("La contraseña debe contener al menos un carácter especial (ej. !@#$%&*.)")
        return v


class LoginRequest(BaseModel):
    correo: str = Field(..., max_length=150)
    password: str


class ForgotPasswordRequest(BaseModel):
    correo: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    nueva_password: str = Field(..., min_length=8, max_length=100)

    @field_validator("nueva_password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if not any(c.isupper() for c in v):
            raise ValueError("La contraseña debe contener al menos una letra mayúscula")
        if not any(c.isdigit() for c in v):
            raise ValueError("La contraseña debe contener al menos un número")
        if not any(not c.isalnum() and not c.isspace() for c in v):
            raise ValueError("La contraseña debe contener al menos un carácter especial (ej. !@#$%&*.)")
        return v


class ChangePasswordRequest(BaseModel):
    password_actual: str
    nueva_password: str = Field(..., min_length=8, max_length=100)

    @field_validator("nueva_password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if not any(c.isupper() for c in v):
            raise ValueError("La contraseña debe contener al menos una letra mayúscula")
        if not any(c.isdigit() for c in v):
            raise ValueError("La contraseña debe contener al menos un número")
        if not any(not c.isalnum() and not c.isspace() for c in v):
            raise ValueError("La contraseña debe contener al menos un carácter especial (ej. !@#$%&*.)")
        return v


# --- TERRITORIO ---
class ReservaCreate(BaseModel):
    id_departamento: int
    nombre: str = Field(..., min_length=3, max_length=100)
    tipo_ecosistema: str = Field(..., min_length=3, max_length=80)
    area_hectareas: float = Field(default=0, ge=0)
    poligono_geojson: Optional[str] = None


# --- DISPOSITIVOS ---
class DispositivoCreate(BaseModel):
    id_departamento: int
    id_reserva: Optional[int] = None
    codigo_nodo: str = Field(..., min_length=3, max_length=30)
    nombre: str = Field(..., min_length=3, max_length=80)
    estrato: str = Field(default="Sotobosque", pattern="^(Dosel|Sotobosque|Suelo|Ribera|Abierto)$")
    latitud: float = Field(..., ge=-5.0, le=14.0)
    longitud: float = Field(..., ge=-82.0, le=-66.0)
    bateria_pct: int = Field(default=100, ge=0, le=100)


class DispositivoUpdate(BaseModel):
    id_reserva: Optional[int] = None
    nombre: Optional[str] = Field(None, min_length=3, max_length=80)
    estrato: Optional[str] = Field(None, pattern="^(Dosel|Sotobosque|Suelo|Ribera|Abierto)$")
    latitud: Optional[float] = Field(None, ge=-5.0, le=14.0)
    longitud: Optional[float] = Field(None, ge=-82.0, le=-66.0)
    bateria_pct: Optional[int] = Field(None, ge=0, le=100)
    estado_conexion: Optional[str] = Field(None, pattern="^(En linea|Desconectado|Inactivo)$")


# --- SENSORES ---
SENSOR_UNITS = {
    "Temperatura": "°C",
    "Humedad_Relativa": "%HR",
    "Bioacustica": "dBA",
    "Camara_Trampa": "eventos",
    "Radiacion_PAR": "umol/m2/s",
    "Humedad_Suelo": "%",
}


class SensorCreate(BaseModel):
    id_dispositivo: int
    codigo_sensor: str = Field(..., min_length=3, max_length=30)
    tipo_sensor: str = Field(
        ...,
        pattern="^(Temperatura|Humedad_Relativa|Bioacustica|Camara_Trampa|Radiacion_PAR|Humedad_Suelo)$",
    )
    unidad_medida: Optional[str] = None
    rango_min_normal: float
    rango_max_normal: float
    activo: bool = True


class SensorUpdate(BaseModel):
    rango_min_normal: Optional[float] = None
    rango_max_normal: Optional[float] = None
    unidad_medida: Optional[str] = None
    activo: Optional[bool] = None


# --- TELEMETRIA ---
class TelemetryIngestRequest(BaseModel):
    codigo_sensor: str
    valor: float
    bateria_pct: Optional[int] = Field(default=None, ge=0, le=100)
    origen_flujo: str = Field(default="MQTT_NodeRED", max_length=30)


class SimulatorConfigRequest(BaseModel):
    running: Optional[bool] = None
    interval_seconds: Optional[int] = Field(default=None, ge=5, le=120)


class SimulatorScenarioRequest(BaseModel):
    escenario: str = Field(
        ...,
        pattern="^(motosierra|pico_termico|avistamiento_ocelote|bateria_baja|normal)$",
    )
    id_dispositivo: Optional[int] = None


# --- ESPECIES & BIOTICOS ---
class EspecieCreate(BaseModel):
    nombre_cientifico: str = Field(..., min_length=3, max_length=120)
    nombre_comun: str = Field(..., min_length=2, max_length=80)
    grupo_biologico: str = Field(..., pattern="^(Ave|Mamifero|Anfibio|Reptil|Insecto|Flora)$")
    estado_conservacion: str = Field(default="LC", max_length=10)


class ValidarRegistroBioticoRequest(BaseModel):
    id_especie: Optional[int] = None
    estado_validacion: str = Field(..., pattern="^(Validado|Rechazado|Pendiente)$")


# --- REGLAS Y ALERTAS ---
class ReglaUmbralCreate(BaseModel):
    id_sensor: int
    operador: str = Field(..., pattern="^(>|<|!=)$")
    valor_limite: float
    severidad: str = Field(default="Advertencia", pattern="^(Critica|Advertencia|Informativa)$")
    activa: bool = True


class ReglaUmbralUpdate(BaseModel):
    operador: Optional[str] = Field(None, pattern="^(>|<|!=)$")
    valor_limite: Optional[float] = None
    severidad: Optional[str] = Field(None, pattern="^(Critica|Advertencia|Informativa)$")
    activa: Optional[bool] = None


class AlertaEstadoRequest(BaseModel):
    estado: str = Field(..., pattern="^(Abierta|En Atencion|Resuelta)$")
    nota_resolucion: str = Field(..., min_length=10, max_length=1000)


# --- ADMIN ---
class UsuarioUpdateAdmin(BaseModel):
    id_rol: Optional[int] = None
    activo: Optional[bool] = None
    id_departamento: Optional[int] = None
    id_reserva: Optional[int] = None


class AprobarSolicitudRequest(BaseModel):
    id_rol: int
    id_departamento: int
    id_reserva: Optional[int] = None


class RechazarSolicitudRequest(BaseModel):
    motivo_rechazo: str = Field(..., min_length=10, max_length=1000)


# --- SUGERENCIAS ---
class SugerenciaCreate(BaseModel):
    categoria: str = Field(
        default="Mejora",
        pattern="^(Mejora|Nueva Funcionalidad|Reporte de Error|Territorio / Sensores|Otro)$",
    )
    asunto: str = Field(..., min_length=3, max_length=120)
    mensaje: str = Field(..., min_length=10, max_length=1500)
    imagen_base64: Optional[str] = Field(default=None, max_length=2_000_000)

    @field_validator("asunto")
    @classmethod
    def validate_asunto(cls, v: str) -> str:
        clean = v.strip()
        if len(clean) < 3:
            raise ValueError("El asunto debe tener al menos 3 caracteres")
        return clean

    @field_validator("mensaje")
    @classmethod
    def validate_mensaje(cls, v: str) -> str:
        clean = v.strip()
        if len(clean) < 10:
            raise ValueError("La descripción debe tener al menos 10 caracteres")
        return clean

    @field_validator("imagen_base64")
    @classmethod
    def validate_imagen(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v == "":
            return None
        if not v.startswith("data:image/"):
            raise ValueError("El archivo adjunto debe ser una imagen válida")
        return v


class SugerenciaUpdateAdmin(BaseModel):
    estado: str = Field(..., pattern="^(Nueva|En Revision|Implementada|Descartada)$")
    respuesta_admin: Optional[str] = Field(default=None, max_length=1000)
