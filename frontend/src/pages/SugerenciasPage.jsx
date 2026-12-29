import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Bug,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Hash,
  ImagePlus,
  Inbox,
  Lightbulb,
  Lock,
  MessageSquare,
  MessageSquarePlus,
  Radio,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useTerritory } from "../context/TerritoryContext";
import { formatRoleLabel } from "../utils/roleLabel";
import { resizeImageToDataUrl } from "../utils/profileStorage";
import { UserAvatar } from "../components/ProfileCard";

const CATEGORIAS = [
  { value: "Mejora", label: "Mejora", icon: Sparkles },
  { value: "Nueva Funcionalidad", label: "Nueva Función", icon: Lightbulb },
  { value: "Reporte de Error", label: "Error / Bug", icon: Bug },
  { value: "Territorio / Sensores", label: "Territorio / IoT", icon: Radio },
  { value: "Otro", label: "Otro", icon: MessageSquare },
];

const ESTADOS = ["Nueva", "En Revision", "Implementada", "Descartada"];
const MIN_ASUNTO = 3;
const MIN_MENSAJE = 10;

function formatColombiaDateTime(isoUtc) {
  if (!isoUtc) return "—";
  try {
    const d = new Date(isoUtc);
    const parts = new Intl.DateTimeFormat("es-CO", {
      timeZone: "America/Bogota",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).formatToParts(d);
    const get = (t) => parts.find((p) => p.type === t)?.value || "";
    const dayPeriod = get("dayPeriod").replace(/\s+/g, "").toLowerCase();
    return `${get("day")}/${get("month")}/${get("year")} ${get("hour")}:${get("minute")} ${dayPeriod}`;
  } catch {
    return new Date(isoUtc).toLocaleString();
  }
}

function estadoBadgeClass(estado) {
  if (estado === "Nueva") return "bg-mint-soft text-primary border-emerald/30";
  if (estado === "En Revision") return "bg-warning-container text-amber-800 border-warning/30";
  if (estado === "Implementada") return "bg-emerald/15 text-emerald border-emerald/30";
  return "bg-inactive-container text-on-surface-muted border-border-subtle";
}

function estadoLeftBorder(estado) {
  if (estado === "Nueva") return "border-l-emerald";
  if (estado === "En Revision") return "border-l-warning";
  if (estado === "Implementada") return "border-l-primary";
  return "border-l-slate-400";
}

function getCategoryIcon(cat) {
  return CATEGORIAS.find((c) => c.value === cat)?.icon || MessageSquare;
}

export default function SugerenciasPage() {
  const { user } = useAuth();
  const { pushToast, setNewSuggestionsCount, lastWsEvent } = useTerritory();
  const isAdmin = user?.rol === "Administrador";

  // Formulario de envío (disponible para todos los roles)
  const [categoria, setCategoria] = useState("Mejora");
  const [asunto, setAsunto] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [imagenBase64, setImagenBase64] = useState(null);
  const [imagenNombre, setImagenNombre] = useState("");
  const [imagenError, setImagenError] = useState("");
  const fileInputRef = useRef(null);
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState("");

  // Listado (Administrador ve todas; otros roles ven solo las suyas)
  const [items, setItems] = useState([]);
  const [contadores, setContadores] = useState({
    Total: 0,
    Nueva: 0,
    "En Revision": 0,
    Implementada: 0,
    Descartada: 0,
  });
  // Pestaña activa: Admin entra a la Bandeja; otros roles entran directo a Enviar Sugerencia
  const [viewTab, setViewTab] = useState(isAdmin ? "bandeja" : "nueva");
  const [estadoFilter, setEstadoFilter] = useState("Todas");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  // Modal de gestión (solo Administrador) y vista ampliada de imagen
  const [activeSug, setActiveSug] = useState(null);
  const [nextEstado, setNextEstado] = useState("En Revision");
  const [respuestaAdmin, setRespuestaAdmin] = useState("");
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);

  const asuntoLen = asunto.trim().length;
  const mensajeLen = mensaje.trim().length;
  const asuntoValid = asuntoLen >= MIN_ASUNTO;
  const mensajeValid = mensajeLen >= MIN_MENSAJE;
  const canSubmit = asuntoValid && mensajeValid && !sending;

  const loadSugerencias = async (estado = estadoFilter, silent = false) => {
    if (!silent) setLoading(true);
    try {
      if (isAdmin) {
        const qs = estado && estado !== "Todas" ? `?estado=${encodeURIComponent(estado)}` : "";
        const data = await apiRequest(`/api/v1/sugerencias${qs}`);
        setItems(data.items || []);
        setContadores(
          data.contadores || { Total: 0, Nueva: 0, "En Revision": 0, Implementada: 0, Descartada: 0 }
        );
        setNewSuggestionsCount(data.nuevas_count || 0);
      } else {
        const data = await apiRequest("/api/v1/sugerencias/mias");
        const list = data.items || [];
        setItems(list);
        setContadores({
          Total: list.length,
          Nueva: list.filter((s) => s.estado === "Nueva").length,
          "En Revision": list.filter((s) => s.estado === "En Revision").length,
          Implementada: list.filter((s) => s.estado === "Implementada").length,
          Descartada: list.filter((s) => s.estado === "Descartada").length,
        });
      }
    } catch (err) {
      if (!silent) pushToast("Error", err.message || "No se pudieron cargar las sugerencias", "critical");
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    if (!user?.id_usuario) return;
    loadSugerencias(estadoFilter);
  }, [user?.id_usuario, isAdmin, estadoFilter, viewTab]);

  // Actualización en vivo por WebSocket sin recargar la página
  useEffect(() => {
    if (!lastWsEvent) return;
    if (lastWsEvent.type === "new_suggestion" || lastWsEvent.type === "suggestion_updated") {
      loadSugerencias(estadoFilter, true);
    }
  }, [lastWsEvent]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        if (lightboxImage) {
          setLightboxImage(null);
          return;
        }
        setActiveSug(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [lightboxImage]);

  const handleImageSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImagenError("");
    if (!file.type.startsWith("image/")) {
      setImagenError("Solo se permiten archivos de imagen (JPG, PNG o WebP).");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setImagenError("La imagen no debe superar los 8 MB.");
      return;
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file, 1200);
      setImagenBase64(dataUrl);
      setImagenNombre(file.name);
    } catch (err) {
      setImagenError(err.message || "No se pudo procesar la imagen.");
    }
  };

  const handleRemoveImage = () => {
    setImagenBase64(null);
    setImagenNombre("");
    setImagenError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!asuntoValid) {
      setFormError(`El asunto debe tener al menos ${MIN_ASUNTO} caracteres.`);
      return;
    }
    if (!mensajeValid) {
      setFormError(`La descripción debe tener al menos ${MIN_MENSAJE} caracteres.`);
      return;
    }
    setSending(true);
    try {
      await apiRequest("/api/v1/sugerencias", {
        method: "POST",
        body: {
          categoria,
          asunto: asunto.trim(),
          mensaje: mensaje.trim(),
          imagen_base64: imagenBase64,
        },
      });
      pushToast(
        "Sugerencia enviada",
        "Tu mensaje fue registrado correctamente y será revisado por los administradores.",
        "success"
      );
      setAsunto("");
      setMensaje("");
      setCategoria("Mejora");
      setImagenBase64(null);
      setImagenNombre("");
      setImagenError("");
      loadSugerencias(estadoFilter);
      setViewTab("bandeja");
    } catch (err) {
      setFormError(err.message || "No se pudo enviar la sugerencia.");
    } finally {
      setSending(false);
    }
  };

  const openManageModal = (sug) => {
    setActiveSug(sug);
    setNextEstado(sug.estado === "Nueva" ? "En Revision" : sug.estado);
    setRespuestaAdmin(sug.respuesta_admin || "");
  };

  const handleAdminUpdate = async (e) => {
    e.preventDefault();
    if (!activeSug) return;
    setSavingAdmin(true);
    try {
      await apiRequest(`/api/v1/sugerencias/${activeSug.id_sugerencia}`, {
        method: "PATCH",
        body: {
          estado: nextEstado,
          respuesta_admin: respuestaAdmin.trim() || null,
        },
      });
      pushToast("Sugerencia actualizada", `Estado cambiado a "${nextEstado}".`, "success");
      setActiveSug(null);
      loadSugerencias(estadoFilter);
    } catch (err) {
      pushToast("Error", err.message, "critical");
    } finally {
      setSavingAdmin(false);
    }
  };

  const filteredItems = useMemo(() => {
    const base =
      !isAdmin && estadoFilter !== "Todas"
        ? items.filter((s) => s.estado === estadoFilter)
        : items;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (s) =>
        (s.asunto || "").toLowerCase().includes(q) ||
        (s.mensaje || "").toLowerCase().includes(q) ||
        (s.categoria || "").toLowerCase().includes(q) ||
        (s.autor_nombre || "").toLowerCase().includes(q) ||
        (s.autor_codigo || "").toLowerCase().includes(q)
    );
  }, [items, search, isAdmin, estadoFilter]);

  const filterTabs = [
    { key: "Todas", label: "Todas", count: contadores.Total },
    { key: "Nueva", label: isAdmin ? "Nuevas" : "En Espera", count: contadores.Nueva },
    { key: "En Revision", label: "En Revisión", count: contadores["En Revision"] },
    { key: "Implementada", label: "Implementadas", count: contadores.Implementada },
    { key: "Descartada", label: "Descartadas", count: contadores.Descartada },
  ];

  return (
    <div className="space-y-6">
      {/* Encabezado unificado + Selector de vista a ancho completo */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-mint-soft text-primary flex items-center justify-center shrink-0">
            <MessageSquarePlus className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-2xl text-on-surface tracking-tight">
              Sugerencias y Mejoras
            </h2>
            <p className="text-xs text-on-surface-muted mt-0.5">
              {isAdmin
                ? "Gestiona las propuestas del equipo o envía una nueva sugerencia."
                : "Comparte ideas, reportes o mejoras para EcoVision."}
            </p>
          </div>
        </div>

        <div className="flex w-full sm:w-auto sm:inline-flex bg-white p-1.5 rounded-2xl border border-border-subtle shadow-xs gap-1.5 [&>button]:flex-1 sm:[&>button]:flex-none [&>button]:justify-center">
          <button
            type="button"
            onClick={() => setViewTab("nueva")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              viewTab === "nueva"
                ? "bg-primary text-white shadow-sm"
                : "text-on-surface-muted hover:text-on-surface hover:bg-surface"
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            Nueva Sugerencia
          </button>
          <button
            type="button"
            onClick={() => setViewTab("bandeja")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              viewTab === "bandeja"
                ? "bg-primary text-white shadow-sm"
                : "text-on-surface-muted hover:text-on-surface hover:bg-surface"
            }`}
          >
            {isAdmin ? <ShieldCheck className="w-3.5 h-3.5" /> : <Inbox className="w-3.5 h-3.5" />}
            <span>{isAdmin ? "Bandeja Global" : "Mis Sugerencias"}</span>
            <span
              className={`px-1.5 py-0.2 rounded-full font-mono text-[10px] ${
                viewTab === "bandeja" ? "bg-white/20 text-white" : "bg-mint-soft text-primary"
              }`}
            >
              {isAdmin ? contadores.Total : items.length}
            </span>
          </button>
        </div>
      </div>

      {/* VISTA 1: FORMULARIO CENTRADO Y ESPACIOSO */}
      {viewTab === "nueva" && (
        <div className="max-w-2xl mx-auto">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-3xl border border-border-subtle p-6 sm:p-8 shadow-md space-y-5 text-xs"
          >
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-mint-soft text-primary flex items-center justify-center shrink-0">
                  <Send className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-on-surface">
                    Enviar nueva sugerencia
                  </h3>
                  <p className="text-[11px] text-on-surface-muted">
                    Enviando como <strong className="text-on-surface">{user?.nombre_completo}</strong> ({formatRoleLabel(user?.rol)})
                  </p>
                </div>
              </div>
              {!isAdmin && (
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] text-on-surface-muted bg-surface px-2.5 py-1 rounded-full border border-border-subtle">
                  <Lock className="w-3 h-3 text-primary" /> Privado · Solo Admin
                </span>
              )}
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-critical-container text-critical border border-critical/30 text-xs font-medium">
                {formError}
              </div>
            )}

            {/* Selector visual de categoría con píldoras e íconos */}
            <div>
              <label className="font-semibold text-on-surface block mb-2">Categoría</label>
              <div className="flex flex-wrap gap-2">
                {CATEGORIAS.map((cat) => {
                  const Icon = cat.icon;
                  const selected = categoria === cat.value;
                  return (
                    <button
                      key={cat.value}
                      type="button"
                      onClick={() => setCategoria(cat.value)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                        selected
                          ? "bg-mint-soft text-primary border-emerald/50 shadow-xs"
                          : "bg-surface text-on-surface-muted border-border-subtle hover:text-on-surface"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-semibold text-on-surface">Asunto *</label>
                <span
                  className={`font-mono text-[10px] ${
                    asunto.length > 0 && !asuntoValid ? "text-critical font-semibold" : "text-on-surface-muted"
                  }`}
                >
                  {asuntoLen}/120
                </span>
              </div>
              <input
                type="text"
                required
                minLength={MIN_ASUNTO}
                maxLength={120}
                value={asunto}
                onChange={(e) => {
                  setAsunto(e.target.value);
                  if (formError) setFormError("");
                }}
                placeholder="Ej. Agregar filtro por ecosistema en el mapa"
                className={`w-full h-11 rounded-xl border px-3.5 text-xs focus:outline-none focus:ring-2 ${
                  asunto.length > 0 && !asuntoValid
                    ? "border-critical focus:border-critical focus:ring-critical/15"
                    : "border-border-subtle focus:border-primary focus:ring-primary/15"
                }`}
              />
              {asunto.length > 0 && !asuntoValid && (
                <p className="mt-1 text-[11px] text-critical font-medium">
                  Faltan {MIN_ASUNTO - asuntoLen} caracteres (mín. {MIN_ASUNTO}).
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-semibold text-on-surface">Descripción / Detalle *</label>
                <span
                  className={`font-mono text-[10px] ${
                    mensaje.length > 0 && !mensajeValid ? "text-critical font-semibold" : "text-on-surface-muted"
                  }`}
                >
                  {mensajeLen}/1500
                </span>
              </div>
              <textarea
                rows={5}
                required
                minLength={MIN_MENSAJE}
                maxLength={1500}
                value={mensaje}
                onChange={(e) => {
                  setMensaje(e.target.value);
                  if (formError) setFormError("");
                }}
                placeholder="Cuéntanos qué te gustaría mejorar o agregar en EcoVision (mín. 10 caracteres)..."
                className={`w-full rounded-xl border p-3.5 text-xs focus:outline-none focus:ring-2 ${
                  mensaje.length > 0 && !mensajeValid
                    ? "border-critical focus:border-critical focus:ring-critical/15"
                    : "border-border-subtle focus:border-primary focus:ring-primary/15"
                }`}
              />
              {mensaje.length > 0 && !mensajeValid && (
                <p className="mt-1 text-[11px] text-critical font-medium">
                  Faltan {MIN_MENSAJE - mensajeLen} caracteres (mín. {MIN_MENSAJE}).
                </p>
              )}
            </div>

            {/* Imagen adjunta opcional */}
            <div>
              <label className="font-semibold text-on-surface block mb-1.5">
                Imagen de referencia <span className="font-normal text-on-surface-muted">(opcional)</span>
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageSelect}
                className="hidden"
              />
              {!imagenBase64 ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-4 px-4 rounded-2xl border border-dashed border-border-subtle bg-surface/80 hover:border-emerald hover:bg-mint-soft/30 text-on-surface-muted hover:text-primary transition flex items-center justify-center gap-3 cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-xl bg-white border border-border-subtle flex items-center justify-center text-primary shrink-0">
                    <ImagePlus className="w-4 h-4" />
                  </span>
                  <div className="text-left">
                    <p className="font-semibold text-on-surface text-xs">Adjuntar captura o imagen</p>
                    <p className="text-[11px] text-on-surface-muted">JPG, PNG o WebP · máx. 8 MB</p>
                  </div>
                </button>
              ) : (
                <div className="rounded-2xl border border-border-subtle bg-surface p-3 flex items-center gap-3">
                  <img
                    src={imagenBase64}
                    alt="Vista previa"
                    onClick={() => setLightboxImage(imagenBase64)}
                    className="w-16 h-16 rounded-xl object-cover border border-border-subtle cursor-zoom-in shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-on-surface truncate">{imagenNombre || "Imagen adjunta"}</p>
                    <p className="text-[11px] text-on-surface-muted">Haz clic en la miniatura para ampliar</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    title="Quitar imagen"
                    className="p-2 rounded-xl text-on-surface-muted hover:text-critical hover:bg-critical-container/60 transition cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
              {imagenError && <p className="mt-1 text-[11px] text-critical font-medium">{imagenError}</p>}
            </div>

            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-[11px]">
                <span className={`inline-flex items-center gap-1 font-medium ${asuntoValid ? "text-emerald" : "text-on-surface-muted"}`}>
                  <Check className="w-3.5 h-3.5" /> Asunto ≥ {MIN_ASUNTO}
                </span>
                <span className={`inline-flex items-center gap-1 font-medium ${mensajeValid ? "text-emerald" : "text-on-surface-muted"}`}>
                  <Check className="w-3.5 h-3.5" /> Descripción ≥ {MIN_MENSAJE}
                </span>
              </div>

              <button
                type="submit"
                disabled={!canSubmit}
                className="px-6 h-11 rounded-xl bg-gradient-to-r from-primary to-emerald text-white font-semibold hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed shadow-sm transition inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {sending ? "Enviando..." : "Enviar Sugerencia"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* VISTA 2: BANDEJA A ANCHO COMPLETO */}
      {viewTab === "bandeja" && (
        <div className="space-y-5">
          {/* KPIs interactivos por estado para todos los roles */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              {
                key: "Todas",
                label: isAdmin ? "Total Recibidas" : "Total Enviadas",
                count: contadores.Total,
                icon: Inbox,
                iconBox: "bg-surface border border-border-subtle text-on-surface",
                numColor: "text-on-surface",
              },
              {
                key: "Nueva",
                label: isAdmin ? "Nuevas" : "En Espera",
                count: contadores.Nueva,
                icon: Sparkles,
                iconBox: "bg-mint-soft text-primary",
                numColor: "text-primary",
              },
              {
                key: "En Revision",
                label: "En Revisión",
                count: contadores["En Revision"],
                icon: Clock,
                iconBox: "bg-warning-container text-warning",
                numColor: "text-warning",
              },
              {
                key: "Implementada",
                label: "Implementadas",
                count: contadores.Implementada,
                icon: CheckCircle2,
                iconBox: "bg-mint-soft text-emerald",
                numColor: "text-emerald",
              },
              {
                key: "Descartada",
                label: "Descartadas",
                count: contadores.Descartada,
                icon: XCircle,
                iconBox: "bg-critical-container text-critical",
                numColor: "text-critical",
              },
            ].map((k) => {
              const Icon = k.icon;
              const active = estadoFilter === k.key;
              return (
                <button
                  key={k.key}
                  type="button"
                  onClick={() => setEstadoFilter(k.key)}
                  className={`text-left bg-white p-4 rounded-2xl border shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex items-center gap-3.5 ${
                    active ? "border-emerald ring-1 ring-emerald/30" : "border-border-subtle"
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${k.iconBox}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs text-on-surface-muted font-medium">{k.label}</p>
                    <p className={`text-2xl font-display font-bold tabular-nums ${k.numColor}`}>{k.count}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Barra de filtros y búsqueda */}
          <div className="bg-white rounded-2xl border border-border-subtle p-3.5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {filterTabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setEstadoFilter(t.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                    estadoFilter === t.key
                      ? "bg-primary text-white shadow-xs"
                      : "bg-surface text-on-surface-muted hover:text-on-surface"
                  }`}
                >
                  <span>{t.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full font-mono text-[10px] ${
                      estadoFilter === t.key ? "bg-white/20 text-white" : "bg-white text-on-surface"
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-3.5 h-3.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isAdmin ? "Buscar autor, código o tema..." : "Buscar en mis sugerencias..."}
                className="w-full h-9 rounded-xl border border-border-subtle pl-9 pr-3 text-xs focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {!isAdmin && (
            <p className="inline-flex items-center gap-1.5 text-[11px] text-on-surface-muted px-1">
              <Lock className="w-3 h-3 text-primary" />
              Aquí ves únicamente tus sugerencias enviadas y la respuesta del equipo administrador.
            </p>
          )}

          {/* Lista de tarjetas a ancho completo */}
          <div className="space-y-3">
            {loading ? (
              <div className="bg-white rounded-3xl border border-border-subtle p-10 text-center text-xs text-on-surface-muted">
                Cargando sugerencias...
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="bg-white rounded-3xl border border-border-subtle p-12 text-center space-y-3 shadow-sm">
                <div className="w-12 h-12 rounded-2xl bg-mint-soft/70 text-primary mx-auto flex items-center justify-center">
                  <Inbox className="w-6 h-6" />
                </div>
                <p className="text-sm font-display font-bold text-on-surface">
                  {isAdmin ? "Sin sugerencias en esta categoría" : "Aún no has enviado sugerencias"}
                </p>
                <p className="text-xs text-on-surface-muted max-w-sm mx-auto">
                  {isAdmin
                    ? "Cuando los usuarios envíen nuevas propuestas, aparecerán aquí para revisarlas y responderlas."
                    : "Haz clic en Nueva Sugerencia para compartir tu primera idea o reporte."}
                </p>
                <button
                  type="button"
                  onClick={() => setViewTab("nueva")}
                  className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-emerald-hover transition cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Enviar Sugerencia
                </button>
              </div>
            ) : (
              filteredItems.map((sug) => {
                const CatIcon = getCategoryIcon(sug.categoria);
                return (
                  <div
                    key={sug.id_sugerencia}
                    className={`bg-white rounded-2xl border border-border-subtle border-l-4 ${estadoLeftBorder(
                      sug.estado
                    )} p-5 shadow-sm hover:shadow-md transition-shadow space-y-3 text-xs`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <UserAvatar
                          nombre={sug.autor_nombre}
                          correo={sug.autor_correo}
                          rol={sug.autor_rol}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-on-surface">{sug.autor_nombre}</span>
                            {sug.autor_rol && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface border border-border-subtle text-on-surface-muted">
                                {formatRoleLabel(sug.autor_rol)}
                              </span>
                            )}
                            {sug.autor_codigo && (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-mint-soft text-primary font-mono text-[10px] font-bold">
                                <Hash className="w-2.5 h-2.5" />
                                {sug.autor_codigo}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-on-surface-muted flex items-center gap-1 mt-0.5 font-mono">
                            <CalendarClock className="w-3 h-3 text-primary" />
                            {formatColombiaDateTime(sug.creada_en)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-surface border border-border-subtle text-on-surface">
                          <CatIcon className="w-3 h-3 text-primary" />
                          {sug.categoria}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${estadoBadgeClass(
                            sug.estado
                          )}`}
                        >
                          {sug.estado === "Nueva"
                            ? isAdmin
                              ? "Nueva"
                              : "En Espera"
                            : sug.estado === "En Revision"
                            ? "En Revisión"
                            : sug.estado}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2 pl-0 sm:pl-12">
                      <h4 className="font-display font-bold text-base text-on-surface">{sug.asunto}</h4>
                      <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">{sug.mensaje}</p>
                      {sug.imagen_base64 && (
                        <div className="pt-1">
                          <img
                            src={sug.imagen_base64}
                            alt={`Adjunto de ${sug.asunto}`}
                            onClick={() => setLightboxImage(sug.imagen_base64)}
                            title="Haz clic para ver en tamaño completo"
                            className="max-h-60 rounded-xl border border-border-subtle object-contain bg-surface cursor-zoom-in hover:opacity-95 transition"
                          />
                        </div>
                      )}
                    </div>

                    {sug.respuesta_admin && (
                      <div className="sm:ml-12 rounded-2xl bg-mint-soft/60 border border-emerald/30 p-3.5 space-y-1">
                        <p className="text-[10px] font-bold uppercase text-primary flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald" />
                          Respuesta del Administrador
                          {sug.revisada_por ? ` · ${sug.revisada_por}` : ""}
                        </p>
                        <p className="text-xs text-on-surface leading-relaxed">{sug.respuesta_admin}</p>
                      </div>
                    )}

                    {isAdmin && (
                      <div className="pt-2 border-t border-slate-100 flex justify-end">
                        <button
                          type="button"
                          onClick={() => openManageModal(sug)}
                          className="px-4 py-1.5 rounded-xl bg-mint-soft text-primary border border-emerald/25 font-semibold text-xs hover:bg-primary hover:text-white transition cursor-pointer"
                        >
                          Gestionar / Responder
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Modal de gestión de sugerencia (solo Admin) */}
      {isAdmin &&
        activeSug &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-slate-900/55 backdrop-blur-[2px] flex items-center justify-center p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setActiveSug(null);
            }}
          >
            <form
              onSubmit={handleAdminUpdate}
              className="w-full max-w-md bg-white rounded-3xl border border-border-subtle shadow-2xl overflow-hidden text-xs"
            >
              <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between">
                <h3 className="font-display font-bold text-base text-on-surface">
                  Gestionar Sugerencia
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveSug(null)}
                  className="p-1.5 rounded-lg text-on-surface-muted hover:bg-surface cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
                <div className="p-3.5 rounded-2xl bg-surface border border-border-subtle space-y-1.5">
                  <p className="font-bold text-on-surface">{activeSug.asunto}</p>
                  <p className="text-[11px] text-on-surface-muted">
                    Por {activeSug.autor_nombre} ({activeSug.autor_codigo || formatRoleLabel(activeSug.autor_rol)})
                  </p>
                  <p className="text-slate-600 pt-1">{activeSug.mensaje}</p>
                  {activeSug.imagen_base64 && (
                    <img
                      src={activeSug.imagen_base64}
                      alt="Adjunto de sugerencia"
                      onClick={() => setLightboxImage(activeSug.imagen_base64)}
                      className="max-h-44 rounded-xl border border-border-subtle object-contain mt-2 cursor-zoom-in"
                    />
                  )}
                </div>

                <div>
                  <label className="font-semibold text-on-surface block mb-1">Estado</label>
                  <select
                    value={nextEstado}
                    onChange={(e) => setNextEstado(e.target.value)}
                    className="w-full h-10 rounded-xl border border-border-subtle px-3 text-xs bg-white"
                  >
                    {ESTADOS.map((est) => (
                      <option key={est} value={est}>
                        {est}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-on-surface block mb-1">
                    Respuesta al usuario <span className="font-normal text-on-surface-muted">(opcional)</span>
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={respuestaAdmin}
                    onChange={(e) => setRespuestaAdmin(e.target.value)}
                    placeholder="Ej. Excelente idea, la incorporaremos en la próxima actualización..."
                    className="w-full rounded-xl border border-border-subtle p-3 text-xs focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="px-5 py-3.5 bg-surface border-t border-border-subtle flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveSug(null)}
                  className="px-4 py-2 rounded-xl border border-border-subtle text-xs font-semibold text-on-surface-muted hover:bg-white cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingAdmin}
                  className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-emerald-hover disabled:opacity-60 transition cursor-pointer"
                >
                  {savingAdmin ? "Guardando..." : "Guardar Cambios"}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Lightbox para ver imagen adjunta en grande */}
      {lightboxImage &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setLightboxImage(null);
            }}
          >
            <div className="relative max-w-4xl max-h-[90vh]">
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                aria-label="Cerrar imagen"
                className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-white text-slate-800 shadow-lg flex items-center justify-center hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <img
                src={lightboxImage}
                alt="Imagen ampliada"
                className="max-w-full max-h-[85vh] rounded-2xl shadow-2xl object-contain bg-slate-900"
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
