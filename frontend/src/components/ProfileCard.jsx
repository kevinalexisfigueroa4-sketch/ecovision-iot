import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Hash,
  ImagePlus,
  Mail,
  MapPin,
  Moon,
  MoveVertical,
  Shield,
  Sparkles,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { formatRoleLabel } from "../utils/roleLabel";
import {
  getInitials,
  getRoleProfileMeta,
  getStoredAvatar,
  getStoredCover,
  getStoredCoverPosition,
  resizeImageToDataUrl,
  setStoredAvatar,
  setStoredCover,
  setStoredCoverPosition,
} from "../utils/profileStorage";

export function UserAvatar({ nombre, correo, rol, size = "md", className = "" }) {
  const [avatarUrl, setAvatarUrl] = useState(() => getStoredAvatar(correo));
  const meta = getRoleProfileMeta(rol);

  useEffect(() => {
    setAvatarUrl(getStoredAvatar(correo));
    const onUpdate = (e) => {
      if (!e.detail?.correo || e.detail.correo === correo) {
        setAvatarUrl(getStoredAvatar(correo));
      }
    };
    window.addEventListener("ecovision-avatar-updated", onUpdate);
    return () => window.removeEventListener("ecovision-avatar-updated", onUpdate);
  }, [correo]);

  const sizeClasses = {
    xs: "w-7 h-7 text-[10px]",
    sm: "w-9 h-9 text-xs",
    md: "w-11 h-11 text-sm",
    lg: "w-24 h-24 text-2xl",
  }[size] || "w-10 h-10 text-xs";

  return (
    <div
      className={`rounded-full overflow-hidden flex items-center justify-center font-display font-bold shrink-0 select-none ${sizeClasses} ${className}`}
      style={avatarUrl ? undefined : { backgroundColor: meta.avatarBg, color: "#FFFFFF" }}
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt={nombre || "Avatar"} className="w-full h-full object-cover" />
      ) : (
        <span>{getInitials(nombre)}</span>
      )}
    </div>
  );
}

export default function ProfileCard({
  profile,
  editable = false,
  onClose = null,
  footerAction = null,
  showPermissions = true,
  compact = false,
  layout = "card", // "card" (modal) | "hero" (página Mi Perfil)
}) {
  const fileInputRef = useRef(null);
  const coverInputRef = useRef(null);
  const { setUser } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [avatarUrl, setAvatarUrl] = useState(() => profile?.avatar_base64 || getStoredAvatar(profile?.correo));
  const [coverUrl, setCoverUrl] = useState(() => profile?.portada_base64 || getStoredCover(profile?.correo));
  const [coverPosY, setCoverPosY] = useState(() =>
    typeof profile?.portada_pos_y === "number" ? profile.portada_pos_y : getStoredCoverPosition(profile?.correo)
  );
  const [repositioning, setRepositioning] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [previewImg, setPreviewImg] = useState(null); // { type, src, alt }

  const meta = getRoleProfileMeta(profile?.rol);
  const isActive = profile?.activo !== false;
  const gradId = `eco-sky-${layout}-${(profile?.rol || "user").replace(/\W+/g, "")}`;
  const isHero = layout === "hero";

  useEffect(() => {
    if (!previewImg) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setPreviewImg(null);
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [previewImg]);

  const lightboxPortal =
    previewImg &&
    createPortal(
      <div
        className="fixed inset-0 z-[120] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) setPreviewImg(null);
        }}
      >
        <div className="relative max-w-4xl max-h-[90vh]">
          <button
            type="button"
            onClick={() => setPreviewImg(null)}
            aria-label="Cerrar imagen"
            className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-white text-slate-800 shadow-lg flex items-center justify-center hover:bg-slate-100 cursor-pointer z-10"
          >
            <X className="w-4 h-4" />
          </button>
          {previewImg.type === "default-avatar" ? (
            <div className="w-72 h-72 sm:w-96 sm:h-96 rounded-3xl overflow-hidden shadow-2xl border-4 border-white/20">
              <svg viewBox="0 0 96 96" className="w-full h-full" aria-label="Avatar por defecto">
                <rect width="96" height="96" fill={meta.avatarBg} />
                <circle cx="48" cy="36" r="16" fill={meta.avatarAccent} fillOpacity="0.92" />
                <path
                  d="M18 88 C 18 65, 32 56, 48 56 C 64 56, 78 65, 78 88 Z"
                  fill={meta.avatarAccent}
                  fillOpacity="0.72"
                />
              </svg>
            </div>
          ) : previewImg.type === "default-cover" ? (
            <div className="w-[88vw] max-w-4xl aspect-[16/6] rounded-2xl overflow-hidden shadow-2xl border-2 border-white/20">
              <svg viewBox="0 0 1200 450" preserveAspectRatio="none" className="w-full h-full" aria-label="Fondo por defecto">
                <defs>
                  <linearGradient id={`${gradId}-full`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={meta.sky} />
                    <stop offset="55%" stopColor={meta.hillBack} stopOpacity="0.45" />
                    <stop offset="100%" stopColor={meta.hillFront} stopOpacity="0.85" />
                  </linearGradient>
                </defs>
                <rect width="1200" height="450" fill={`url(#${gradId}-full)`} />
                <circle cx="990" cy="120" r="110" fill={meta.sun} fillOpacity="0.2" />
                <circle cx="990" cy="120" r="58" fill={meta.sun} fillOpacity="0.72" />
                <g stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1.8" fill="none">
                  <path d="M-40 100 Q 260 30, 560 115 T 1240 80" />
                  <path d="M-40 180 Q 300 95, 620 195 T 1240 155" />
                </g>
                <path
                  d="M0 280 Q 210 150, 460 250 T 960 210 T 1200 245 L 1200 450 L 0 450 Z"
                  fill={meta.hillBack}
                  fillOpacity="0.45"
                />
                <path
                  d="M0 325 Q 280 215, 580 305 T 1200 265 L 1200 450 L 0 450 Z"
                  fill={meta.hillBack}
                  fillOpacity="0.75"
                />
                <path
                  d="M0 375 Q 340 285, 700 360 T 1200 320 L 1200 450 L 0 450 Z"
                  fill={meta.hillFront}
                  fillOpacity="0.92"
                />
              </svg>
            </div>
          ) : (
            <img
              src={previewImg.src}
              alt={previewImg.alt}
              className="max-w-full max-h-[85vh] rounded-2xl shadow-2xl object-contain bg-slate-900"
            />
          )}
        </div>
      </div>,
      document.body
    );

  const handleCopyCode = () => {
    if (!profile?.codigo_usuario) return;
    navigator.clipboard?.writeText(profile.codigo_usuario).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  useEffect(() => {
    setAvatarUrl(getStoredAvatar(profile?.correo));
    setCoverUrl(getStoredCover(profile?.correo));
    setCoverPosY(getStoredCoverPosition(profile?.correo));
    setRepositioning(false);
    const onAvatarUpdate = (e) => {
      if (!e.detail?.correo || e.detail.correo === profile?.correo) {
        setAvatarUrl(getStoredAvatar(profile?.correo));
      }
    };
    const onCoverUpdate = (e) => {
      if (!e.detail?.correo || e.detail.correo === profile?.correo) {
        setCoverUrl(getStoredCover(profile?.correo));
        setCoverPosY(getStoredCoverPosition(profile?.correo));
      }
    };
    window.addEventListener("ecovision-avatar-updated", onAvatarUpdate);
    window.addEventListener("ecovision-cover-updated", onCoverUpdate);
    return () => {
      window.removeEventListener("ecovision-avatar-updated", onAvatarUpdate);
      window.removeEventListener("ecovision-cover-updated", onCoverUpdate);
    };
  }, [profile?.correo]);

  const persistMedia = async (body) => {
    try {
      const updated = await apiRequest("/api/v1/auth/me/media", { method: "PATCH", body });
      if (updated) setUser?.(updated);
    } catch {
      // Mantiene copia local en caché si hay error temporal de red
    }
  };

  const handleCoverChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("Selecciona un archivo de imagen para la portada (JPG, PNG o WebP).");
      return;
    }
    try {
      setPhotoError("");
      const dataUrl = await resizeImageToDataUrl(file, 1600);
      setStoredCover(profile?.correo, dataUrl);
      setCoverUrl(dataUrl);
      await persistMedia({ portada_base64: dataUrl });
    } catch (err) {
      setPhotoError(err.message || "No se pudo cargar la foto de portada.");
    }
  };

  const handleRemoveCover = () => {
    setStoredCover(profile?.correo, null);
    setCoverUrl(null);
    setPhotoError("");
    persistMedia({ portada_base64: null });
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("Selecciona un archivo de imagen (JPG, PNG o WebP).");
      return;
    }
    try {
      setPhotoError("");
      const dataUrl = await resizeImageToDataUrl(file, 640);
      setStoredAvatar(profile?.correo, dataUrl);
      setAvatarUrl(dataUrl);
      await persistMedia({ avatar_base64: dataUrl });
    } catch (err) {
      setPhotoError(err.message || "No se pudo cargar la foto.");
    }
  };

  const handleRemovePhoto = () => {
    setStoredAvatar(profile?.correo, null);
    setAvatarUrl(null);
    setPhotoError("");
    persistMedia({ avatar_base64: null });
  };

  if (isHero) {
    return (
      <div className="bg-white rounded-3xl border border-border-subtle overflow-hidden shadow-md">
        {/* Banner panorámico amplio (foto personalizada de borde a borde o paisaje EcoVision) */}
        <div
          className={`relative w-full overflow-hidden select-none ${
            coverUrl ? "h-52 sm:h-64 lg:h-72" : "h-44"
          }`}
        >
          {coverUrl ? (
            <>
              <img
                src={coverUrl}
                alt="Fondo de perfil"
                onClick={() => {
                  if (!repositioning) {
                    setPreviewImg({ src: coverUrl, alt: `Fondo de ${profile?.nombre_completo || "perfil"}` });
                  }
                }}
                title={repositioning ? "Usa el control inferior para encuadrar" : "Haz clic para ver el fondo en tamaño completo"}
                style={{ objectPosition: `50% ${coverPosY}%` }}
                className={`w-full h-full object-cover ${
                  repositioning ? "cursor-ns-resize" : "cursor-zoom-in"
                }`}
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-900/15 via-transparent to-slate-900/25" />
            </>
          ) : (
            <svg
              onClick={() => setPreviewImg({ type: "default-cover" })}
              className="w-full h-full cursor-zoom-in"
              viewBox="0 0 1200 200"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor={meta.sky} />
                  <stop offset="55%" stopColor={meta.hillBack} stopOpacity="0.45" />
                  <stop offset="100%" stopColor={meta.hillFront} stopOpacity="0.85" />
                </linearGradient>
              </defs>
              <rect width="1200" height="200" fill={`url(#${gradId})`} />
              <circle cx="1010" cy="56" r="64" fill={meta.sun} fillOpacity="0.2" />
              <circle cx="1010" cy="56" r="34" fill={meta.sun} fillOpacity="0.72" />
              <g stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1.2" fill="none">
                <path d="M-40 46 Q 260 10, 560 52 T 1240 36" />
                <path d="M-40 82 Q 300 44, 620 88 T 1240 70" />
              </g>
              <path
                d="M0 126 Q 210 66, 460 112 T 960 94 T 1200 110 L 1200 200 L 0 200 Z"
                fill={meta.hillBack}
                fillOpacity="0.45"
              />
              <path
                d="M0 146 Q 280 96, 580 136 T 1200 118 L 1200 200 L 0 200 Z"
                fill={meta.hillBack}
                fillOpacity="0.75"
              />
              <path
                d="M0 166 Q 340 128, 700 160 T 1200 144 L 1200 200 L 0 200 Z"
                fill={meta.hillFront}
                fillOpacity="0.92"
              />
            </svg>
          )}

          <div className="absolute top-4 right-5 z-[2] flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-sm border shadow-xs ${
                isActive
                  ? "bg-white/95 text-primary border-emerald/30"
                  : "bg-white/95 text-critical border-critical/30"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isActive ? "bg-emerald animate-pulse" : "bg-critical"
                }`}
              />
              {isActive ? "Cuenta activa" : "Inactiva"}
            </span>
          </div>

          {editable && (
            <>
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                onChange={handleCoverChange}
                className="hidden"
              />
              {repositioning && coverUrl && (
                <div
                  onMouseDown={(e) => e.stopPropagation()}
                  className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-[3] flex items-center gap-3 px-4 py-2 rounded-2xl bg-slate-900/85 text-white backdrop-blur-md shadow-xl border border-white/15"
                >
                  <MoveVertical className="w-3.5 h-3.5 text-emerald shrink-0" />
                  <span className="text-[11px] font-medium whitespace-nowrap">Encuadre</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={coverPosY}
                    onChange={(e) => setCoverPosY(Number(e.target.value))}
                    aria-label="Posición vertical del fondo"
                    className="w-32 sm:w-40 accent-emerald cursor-pointer"
                  />
                  <span className="font-mono text-[10px] text-emerald-200 w-7 text-right tabular-nums">
                    {coverPosY}%
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setStoredCoverPosition(profile?.correo, coverPosY);
                      setRepositioning(false);
                      persistMedia({ portada_pos_y: coverPosY });
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald text-white text-[11px] font-semibold hover:bg-emerald-hover transition cursor-pointer"
                  >
                    Listo
                  </button>
                </div>
              )}
              <div className="absolute top-3 left-3 sm:top-auto sm:left-auto sm:bottom-3.5 sm:right-5 z-[2] flex items-center gap-1.5 sm:gap-2">
                {coverUrl && !repositioning && (
                  <button
                    type="button"
                    onClick={() => setRepositioning(true)}
                    title="Ajustar encuadre vertical del fondo"
                    className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/90 hover:bg-white text-slate-700 hover:text-primary text-xs font-semibold shadow-sm backdrop-blur-sm border border-white/60 transition cursor-pointer"
                  >
                    <MoveVertical className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Encuadrar</span>
                  </button>
                )}
                {coverUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveCover}
                    title="Quitar fondo y restaurar paisaje"
                    className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/90 hover:bg-white text-slate-700 hover:text-critical text-xs font-semibold shadow-sm backdrop-blur-sm border border-white/60 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Quitar fondo</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  title="Cambiar foto de fondo"
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/90 hover:bg-white text-primary text-xs font-semibold shadow-sm backdrop-blur-sm border border-white/60 transition cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{coverUrl ? "Cambiar fondo" : "Añadir fondo"}</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Contenido principal del Hero: solo el avatar sube sobre el banner; el texto va 100% en blanco */}
        <div className="px-6 sm:px-8 pb-7">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            {/* Avatar superpuesto únicamente él al banner */}
            <div className="relative -mt-12 sm:-mt-14 self-start shrink-0 z-10">
              <div className="p-1.5 rounded-full bg-white shadow-xl ring-2 ring-emerald/35">
                <div
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden flex items-center justify-center"
                  style={avatarUrl ? undefined : { backgroundColor: meta.avatarBg }}
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={profile?.nombre_completo || "Foto de perfil"}
                      onClick={() => setPreviewImg({ src: avatarUrl, alt: profile?.nombre_completo || "Foto de perfil" })}
                      title="Haz clic para ver el avatar en tamaño completo"
                      className="w-full h-full object-cover cursor-zoom-in"
                    />
                  ) : (
                    <svg
                      onClick={() => setPreviewImg({ type: "default-avatar" })}
                      viewBox="0 0 96 96"
                      className="w-full h-full cursor-zoom-in"
                      aria-hidden="true"
                    >
                      <rect width="96" height="96" fill={meta.avatarBg} />
                      <circle cx="48" cy="36" r="16" fill={meta.avatarAccent} fillOpacity="0.92" />
                      <path
                        d="M18 88 C 18 65, 32 56, 48 56 C 64 56, 78 65, 78 88 Z"
                        fill={meta.avatarAccent}
                        fillOpacity="0.72"
                      />
                    </svg>
                  )}
                </div>
              </div>

              {editable && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Cambiar foto de perfil"
                    className="absolute bottom-1 right-1 w-9 h-9 rounded-full bg-primary text-white ring-2 ring-white shadow-md hover:bg-emerald-hover hover:scale-105 flex items-center justify-center transition-all cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      title="Quitar foto"
                      className="absolute bottom-1 -left-1 w-8 h-8 rounded-full bg-white text-slate-500 hover:text-critical ring-2 ring-white shadow-md flex items-center justify-center transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Bloque de identidad limpio sobre fondo blanco */}
            <div className="pt-3 sm:pt-4 space-y-2 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="font-display font-extrabold text-2xl text-on-surface tracking-tight">
                  {profile?.nombre_completo || "Usuario EcoVision"}
                </h3>
                <span
                  className={`inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-semibold border ${meta.badgeClass}`}
                >
                  <Shield className="w-3 h-3" />
                  {formatRoleLabel(profile?.rol)}
                </span>
                {profile?.codigo_usuario && (
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    title="Copiar código de usuario"
                    className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-mono font-semibold bg-surface text-on-surface border border-border-subtle hover:border-emerald/60 hover:bg-mint-soft/40 transition cursor-pointer"
                  >
                    <Hash className="w-3 h-3 text-primary" />
                    <span>{copiedCode ? "¡Copiado!" : profile.codigo_usuario}</span>
                    {copiedCode ? (
                      <Check className="w-3 h-3 text-emerald" />
                    ) : (
                      <Copy className="w-3 h-3 text-on-surface-muted" />
                    )}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-on-surface-muted">
                <span className="font-mono inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-primary/70" />
                  {profile?.correo}
                </span>
                <span className="hidden sm:inline text-slate-300">•</span>
                <span>{meta.subtitle}</span>
              </div>
            </div>
          </div>

          {photoError && <p className="text-[11px] text-critical mt-2">{photoError}</p>}

          {/* Fila simétrica de 3 tarjetas: Zona, Términos y Modo Oscuro */}
          <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-2xl bg-surface border border-border-subtle px-4 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-mint-soft text-primary flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] text-on-surface-muted uppercase font-semibold tracking-wide">Zona Asignada</p>
                <p
                  title={
                    profile?.departamento_nombre
                      ? `${profile.departamento_nombre}${profile.reserva_nombre ? ` · ${profile.reserva_nombre}` : ""}`
                      : "Huila · Piloto"
                  }
                  className="font-semibold text-on-surface truncate mt-0.5"
                >
                  {profile?.departamento_nombre
                    ? `${profile.departamento_nombre}${profile.reserva_nombre ? ` · ${profile.reserva_nombre}` : ""}`
                    : "Huila · Piloto"}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-surface border border-border-subtle px-4 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-mint-soft/80 text-emerald flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] text-on-surface-muted uppercase font-semibold tracking-wide">Términos</p>
                <p className="font-semibold text-on-surface truncate mt-0.5">
                  {profile?.acepto_terminos === false ? "Pendiente" : "Aceptados"}
                </p>
              </div>
            </div>

            {editable ? (
              <button
                type="button"
                onClick={toggleTheme}
                role="switch"
                aria-checked={isDark}
                className="rounded-2xl bg-surface border border-border-subtle hover:border-emerald/50 px-4 py-3 flex items-center justify-between gap-3 transition cursor-pointer text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      isDark ? "bg-emerald/20 text-emerald" : "bg-mint-soft text-primary"
                    }`}
                  >
                    {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] text-on-surface-muted uppercase font-semibold tracking-wide">Apariencia</p>
                    <p className="font-semibold text-on-surface truncate mt-0.5">
                      {isDark ? "Modo oscuro" : "Modo claro"}
                    </p>
                  </div>
                </div>
                <span
                  className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full transition-colors ${
                    isDark ? "bg-emerald" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                      isDark ? "translate-x-5" : "translate-x-1"
                    }`}
                  />
                </span>
              </button>
            ) : (
              <div className="rounded-2xl bg-surface border border-border-subtle px-4 py-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-mint-soft text-primary flex items-center justify-center shrink-0">
                  <Shield className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-on-surface-muted uppercase font-semibold tracking-wide">Perfil</p>
                  <p className="font-semibold text-on-surface truncate mt-0.5">{formatRoleLabel(profile?.rol)}</p>
                </div>
              </div>
            )}
          </div>

          {/* 4 Capacidades alineadas en una sola fila uniforme */}
          {showPermissions && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {meta.permissions.map((perm) => (
                <div
                  key={perm}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface/80 border border-border-subtle/80 text-[11px] font-medium text-on-surface"
                >
                  <Check className="w-3.5 h-3.5 text-emerald shrink-0" />
                  <span className="truncate">{perm}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        {lightboxPortal}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl border border-border-subtle overflow-hidden shadow-md">
      {/* Banner ilustrado o foto personalizada de borde a borde (modal compacto) */}
      <div className={`relative ${compact ? "h-36" : "h-44"} w-full overflow-hidden select-none`}>
        {coverUrl ? (
          <>
            <img
              src={coverUrl}
              alt="Fondo de perfil"
              onClick={() => setPreviewImg({ src: coverUrl, alt: `Fondo de ${profile?.nombre_completo || "perfil"}` })}
              title="Haz clic para ver el fondo en tamaño completo"
              style={{ objectPosition: `50% ${coverPosY}%` }}
              className="w-full h-full object-cover cursor-zoom-in"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-900/15 via-transparent to-slate-900/25" />
          </>
        ) : (
          <svg
            onClick={() => setPreviewImg({ type: "default-cover" })}
            className="w-full h-full cursor-zoom-in"
            viewBox="0 0 480 170"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={meta.sky} />
                <stop offset="100%" stopColor={meta.hillBack} stopOpacity="0.65" />
              </linearGradient>
            </defs>
            <rect width="480" height="170" fill={`url(#${gradId})`} />
            <circle cx="388" cy="48" r="44" fill={meta.sun} fillOpacity="0.22" />
            <circle cx="388" cy="48" r="24" fill={meta.sun} fillOpacity="0.72" />
            <g stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1" fill="none">
              <path d="M-20 42 Q 110 14, 240 46 T 500 32" />
              <path d="M-20 68 Q 130 38, 260 72 T 500 58" />
            </g>
            <path
              d="M0 108 Q 90 66, 200 98 T 480 86 L 480 170 L 0 170 Z"
              fill={meta.hillBack}
              fillOpacity="0.45"
            />
            <path
              d="M0 124 Q 130 78, 265 114 T 480 104 L 480 170 L 0 170 Z"
              fill={meta.hillBack}
              fillOpacity="0.72"
            />
            <path
              d="M0 142 Q 160 108, 320 138 T 480 124 L 480 170 L 0 170 Z"
              fill={meta.hillFront}
              fillOpacity="0.88"
            />
          </svg>
        )}

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar perfil"
            className="absolute top-3 left-3 z-[2] w-8 h-8 rounded-full bg-white/85 hover:bg-white text-slate-700 flex items-center justify-center shadow-sm transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <div className="absolute top-3 right-3 z-[2]">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold backdrop-blur-sm border shadow-xs ${
              isActive
                ? "bg-white/95 text-primary border-emerald/30"
                : "bg-white/95 text-critical border-critical/30"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isActive ? "bg-emerald animate-pulse" : "bg-critical"
              }`}
            />
            {isActive ? "Cuenta activa" : "Inactiva"}
          </span>
        </div>

        {editable && (
          <>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              onChange={handleCoverChange}
              className="hidden"
            />
            <div className="absolute bottom-2.5 right-3 z-[2] flex items-center gap-1.5">
              {coverUrl && (
                <button
                  type="button"
                  onClick={handleRemoveCover}
                  title="Quitar fondo"
                  className="w-7 h-7 rounded-full bg-white/90 hover:bg-white text-slate-600 hover:text-critical shadow flex items-center justify-center transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                title={coverUrl ? "Cambiar foto de fondo" : "Añadir foto de fondo"}
                className="w-7 h-7 rounded-full bg-white/90 hover:bg-white text-primary shadow flex items-center justify-center transition cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
              </button>
            </div>
          </>
        )}
      </div>

      {/* Avatar circular superpuesto con doble anillo */}
      <div className="px-6 pb-6">
        <div className="relative -mt-14 z-10 flex justify-center">
          <div className="relative group">
            <div className="p-1 rounded-full bg-white shadow-lg ring-2 ring-emerald/30">
              <div
                className="w-24 h-24 rounded-full overflow-hidden flex items-center justify-center"
                style={avatarUrl ? undefined : { backgroundColor: meta.avatarBg }}
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={profile?.nombre_completo || "Foto de perfil"}
                    onClick={() => setPreviewImg({ src: avatarUrl, alt: profile?.nombre_completo || "Foto de perfil" })}
                    title="Haz clic para ver el avatar en tamaño completo"
                    className="w-full h-full object-cover cursor-zoom-in"
                  />
                ) : (
                  <svg
                    onClick={() => setPreviewImg({ type: "default-avatar" })}
                    viewBox="0 0 96 96"
                    className="w-full h-full cursor-zoom-in"
                    aria-hidden="true"
                  >
                    <rect width="96" height="96" fill={meta.avatarBg} />
                    <circle cx="48" cy="36" r="16" fill={meta.avatarAccent} fillOpacity="0.92" />
                    <path
                      d="M18 88 C 18 65, 32 56, 48 56 C 64 56, 78 65, 78 88 Z"
                      fill={meta.avatarAccent}
                      fillOpacity="0.72"
                    />
                  </svg>
                )}
              </div>
            </div>

            {editable && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Cambiar foto de perfil"
                  className="absolute bottom-0.5 right-0.5 w-8 h-8 rounded-full bg-primary text-white ring-2 ring-white shadow-md hover:bg-emerald-hover hover:scale-105 flex items-center justify-center transition-all cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    title="Quitar foto"
                    className="absolute bottom-0.5 -left-0.5 w-7 h-7 rounded-full bg-white text-slate-500 hover:text-critical ring-2 ring-white shadow-md flex items-center justify-center transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {photoError && <p className="text-[11px] text-critical text-center mt-2">{photoError}</p>}

        {/* Nombre, rol, código copiable y correo centrados */}
        <div className="text-center mt-3.5 space-y-2">
          <h3 className="font-display font-bold text-xl text-on-surface tracking-tight">
            {profile?.nombre_completo || "Usuario EcoVision"}
          </h3>

          <div className="flex items-center justify-center gap-2 flex-wrap">
            <span
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold border ${meta.badgeClass}`}
            >
              <Shield className="w-3 h-3" />
              {formatRoleLabel(profile?.rol)}
            </span>
            {profile?.codigo_usuario && (
              <button
                type="button"
                onClick={handleCopyCode}
                title="Copiar código de usuario"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-semibold bg-surface text-on-surface border border-border-subtle hover:border-emerald/60 hover:bg-mint-soft/40 transition cursor-pointer"
              >
                <Hash className="w-3 h-3 text-primary" />
                <span>{copiedCode ? "¡Copiado!" : profile.codigo_usuario}</span>
                {copiedCode ? (
                  <Check className="w-3 h-3 text-emerald" />
                ) : (
                  <Copy className="w-3 h-3 text-on-surface-muted" />
                )}
              </button>
            )}
          </div>

          <p className="text-xs text-on-surface-muted font-mono flex items-center justify-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-slate-400" />
            {profile?.correo}
          </p>

          <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
            {meta.subtitle}
          </p>
        </div>

        {/* Metadatos rápidos */}
        <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-2xl bg-surface border border-border-subtle/70 px-3.5 py-2.5 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-mint-soft text-primary flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] text-on-surface-muted uppercase font-semibold tracking-wide">Zona Asignada</p>
              <p
                title={
                  profile?.departamento_nombre
                    ? `${profile.departamento_nombre}${profile.reserva_nombre ? ` · ${profile.reserva_nombre}` : ""}`
                    : "Huila · Piloto"
                }
                className="font-semibold text-on-surface truncate"
              >
                {profile?.departamento_nombre
                  ? `${profile.departamento_nombre}${profile.reserva_nombre ? ` · ${profile.reserva_nombre}` : ""}`
                  : "Huila · Piloto"}
              </p>
            </div>
          </div>
          <div className="rounded-2xl bg-surface border border-border-subtle/70 px-3.5 py-2.5 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-mint-soft/80 text-emerald flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] text-on-surface-muted uppercase font-semibold tracking-wide">Términos</p>
              <p className="font-semibold text-on-surface truncate">
                {profile?.acepto_terminos === false ? "Pendiente" : "Aceptados"}
              </p>
            </div>
          </div>
        </div>

        {/* Permisos del rol con check esmeralda */}
        {showPermissions && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-muted mb-2.5 flex items-center justify-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald" />
              Capacidades del perfil
            </p>
            <div className="flex flex-wrap justify-center gap-1.5">
              {meta.permissions.map((perm) => (
                <span
                  key={perm}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-surface text-slate-700 border border-slate-200/80"
                >
                  <Check className="w-3 h-3 text-emerald shrink-0" />
                  {perm}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Preferencia persistente de Modo Oscuro / Modo Claro */}
        {editable && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={toggleTheme}
              role="switch"
              aria-checked={isDark}
              className="w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl bg-surface border border-border-subtle hover:border-emerald/50 transition cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-left min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    isDark ? "bg-emerald/20 text-emerald" : "bg-mint-soft text-primary"
                  }`}
                >
                  {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-on-surface">Apariencia · Modo oscuro</p>
                  <p className="text-[11px] text-on-surface-muted">
                    {isDark ? "Activado para tu cuenta" : "Desactivado · Tema claro activo"}
                  </p>
                </div>
              </div>
              <span
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  isDark ? "bg-emerald" : "bg-slate-300"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    isDark ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </span>
            </button>
          </div>
        )}

        {footerAction && <div className="mt-5">{footerAction}</div>}
      </div>
      {lightboxPortal}
    </div>
  );
}
