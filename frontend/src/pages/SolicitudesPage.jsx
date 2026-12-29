import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Navigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Eye,
  Globe,
  Hash,
  MapPin,
  Pencil,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useTerritory } from "../context/TerritoryContext";
import { formatRoleLabel } from "../utils/roleLabel";
import { UserAvatar } from "../components/ProfileCard";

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

export default function SolicitudesPage() {
  const { user } = useAuth();
  const { departamentos, pushToast, setPendingSolicitudesCount } = useTerritory();
  const isAdmin = user?.rol === "Administrador";

  const [searchParams] = useSearchParams();
  const initialTab = ["Pendiente", "Activo", "Rechazado"].includes(searchParams.get("tab"))
    ? searchParams.get("tab")
    : "Pendiente";
  const [activeTab, setActiveTab] = useState(initialTab);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [contadores, setContadores] = useState({
    Pendiente: 0,
    Activo: 0,
    Rechazado: 0,
    pendientes_count: 0,
  });
  const [proximoCodigo, setProximoCodigo] = useState({});
  const [roles, setRoles] = useState([]);

  // Modal de Aprobación / Edición de Usuario Aprobado
  const [approveTarget, setApproveTarget] = useState(null);
  const [modalMode, setModalMode] = useState("approve"); // approve | edit
  const [approveRolId, setApproveRolId] = useState("");
  const [approveDeptoId, setApproveDeptoId] = useState("");
  const [approveDeptoOpen, setApproveDeptoOpen] = useState(false);
  const [approveDeptoSearch, setApproveDeptoSearch] = useState("");
  const approveDeptoRef = useRef(null);
  const [approveReservaId, setApproveReservaId] = useState("");
  const [editActivo, setEditActivo] = useState(true);
  const [reservasDepto, setReservasDepto] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // Modal de Rechazo
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectMotivo, setRejectMotivo] = useState("");
  const [rejectError, setRejectError] = useState("");

  // Modal de Detalle y confirmación de reconsideración
  const [detailTarget, setDetailTarget] = useState(null);
  const [reconsiderTarget, setReconsiderTarget] = useState(null);

  const loadSolicitudes = async (estado = activeTab) => {
    setLoading(true);
    try {
      const data = await apiRequest(`/api/v1/admin/solicitudes?estado=${estado}`);
      setItems(data.items || []);
      setContadores(
        data.contadores || { Pendiente: 0, Activo: 0, Rechazado: 0, pendientes_count: 0 }
      );
      setProximoCodigo(data.proximo_codigo_por_rol || {});
      setPendingSolicitudesCount(data.pendientes_count || 0);
    } catch (err) {
      pushToast("Error", err.message || "No se pudieron cargar las solicitudes", "critical");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    apiRequest("/api/v1/admin/roles").then(setRoles).catch(() => {});
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    loadSolicitudes(activeTab);
  }, [isAdmin, activeTab]);

  // Cargar reservas en cascada al cambiar departamento en el modal de aprobación
  useEffect(() => {
    if (!approveDeptoId) {
      setReservasDepto([]);
      setApproveReservaId("");
      return;
    }
    apiRequest(`/api/v1/territorio/reservas?id_departamento=${approveDeptoId}`)
      .then((list) => {
        setReservasDepto(list || []);
        setApproveReservaId((prev) =>
          list?.some((r) => String(r.id_reserva) === String(prev)) ? prev : ""
        );
      })
      .catch(() => setReservasDepto([]));
  }, [approveDeptoId]);

  // Cerrar dropdown de departamento al hacer clic afuera
  useEffect(() => {
    if (!approveDeptoOpen) return;
    const onMouseDown = (e) => {
      if (approveDeptoRef.current && !approveDeptoRef.current.contains(e.target)) {
        setApproveDeptoOpen(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [approveDeptoOpen]);

  // Cerrar modales con Escape (si el dropdown está abierto, cierra primero el dropdown)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        if (approveDeptoOpen) {
          setApproveDeptoOpen(false);
          return;
        }
        setApproveTarget(null);
        setRejectTarget(null);
        setDetailTarget(null);
        setReconsiderTarget(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [approveDeptoOpen]);

  if (!isAdmin) {
    return <Navigate to="/mapa" replace />;
  }

  const openApproveModal = (sol) => {
    setModalMode("approve");
    setApproveTarget(sol);
    setApproveRolId(String(sol.id_rol || roles[0]?.id_rol || ""));
    const huila = departamentos.find((d) => d.activo) || departamentos[0];
    setApproveDeptoId(String(sol.id_departamento || huila?.id_departamento || ""));
    setApproveDeptoOpen(false);
    setApproveDeptoSearch("");
    setApproveReservaId(sol.id_reserva ? String(sol.id_reserva) : "");
    setEditActivo(true);
  };

  const openEditUserModal = (sol) => {
    setModalMode("edit");
    setApproveTarget(sol);
    setApproveRolId(String(sol.id_rol || roles[0]?.id_rol || ""));
    setApproveDeptoId(sol.id_departamento ? String(sol.id_departamento) : "");
    setApproveDeptoOpen(false);
    setApproveDeptoSearch("");
    setApproveReservaId(sol.id_reserva ? String(sol.id_reserva) : "");
    setEditActivo(sol.activo !== false);
  };

  const filteredApproveDeptos = useMemo(() => {
    const normalize = (str) =>
      (str || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    const q = normalize(approveDeptoSearch.trim());
    if (!q) return departamentos;
    return departamentos
      .filter((d) => normalize(d.nombre).includes(q))
      .sort((a, b) => {
        const na = normalize(a.nombre);
        const nb = normalize(b.nombre);
        const ia = na.indexOf(q);
        const ib = nb.indexOf(q);
        if (ia !== ib) return ia - ib;
        return na.localeCompare(nb);
      });
  }, [departamentos, approveDeptoSearch]);

  const selectedApproveDepto = useMemo(
    () => departamentos.find((d) => String(d.id_departamento) === String(approveDeptoId)) || null,
    [departamentos, approveDeptoId]
  );

  const openRejectModal = (sol) => {
    setRejectTarget(sol);
    setRejectMotivo("");
    setRejectError("");
  };

  const handleConfirmApprove = async (e) => {
    e.preventDefault();
    if (!approveTarget || !approveRolId) return;
    if (modalMode === "approve" && !approveDeptoId) return;
    setSubmitting(true);
    try {
      if (modalMode === "edit") {
        const res = await apiRequest(`/api/v1/admin/usuarios/${approveTarget.id_usuario}`, {
          method: "PATCH",
          body: {
            id_rol: Number(approveRolId),
            id_departamento: approveDeptoId ? Number(approveDeptoId) : null,
            id_reserva: approveDeptoId && approveReservaId ? Number(approveReservaId) : null,
            activo: editActivo,
          },
        });
        pushToast(
          "Usuario actualizado",
          `${approveTarget.nombre_completo} actualizado (${formatRoleLabel(res.rol)}${
            res.departamento_nombre ? ` · ${res.departamento_nombre}` : ""
          }).`,
          "success"
        );
      } else {
        const res = await apiRequest(`/api/v1/admin/solicitudes/${approveTarget.id_usuario}/aprobar`, {
          method: "POST",
          body: {
            id_rol: Number(approveRolId),
            id_departamento: Number(approveDeptoId),
            id_reserva: approveReservaId ? Number(approveReservaId) : null,
          },
        });
        pushToast(
          "Solicitud aprobada",
          `${approveTarget.nombre_completo} activado con código ${res.codigo_usuario} en ${res.departamento_nombre}${
            res.reserva_nombre ? ` (${res.reserva_nombre})` : ""
          }.`,
          "success"
        );
      }
      setApproveTarget(null);
      loadSolicitudes(activeTab);
    } catch (err) {
      pushToast(modalMode === "edit" ? "Error al actualizar" : "Error al aprobar", err.message, "critical");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    const motivo = rejectMotivo.trim();
    if (motivo.length < 10) {
      setRejectError("El motivo de rechazo debe tener al menos 10 caracteres.");
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest(`/api/v1/admin/solicitudes/${rejectTarget.id_usuario}/rechazar`, {
        method: "POST",
        body: { motivo_rechazo: motivo },
      });
      pushToast(
        "Solicitud rechazada",
        `Se registró el rechazo para ${rejectTarget.nombre_completo} en la bitácora.`,
        "warning"
      );
      setRejectTarget(null);
      loadSolicitudes(activeTab);
    } catch (err) {
      pushToast("Error al rechazar", err.message, "critical");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (s) =>
        (s.nombre_completo || "").toLowerCase().includes(q) ||
        (s.correo || "").toLowerCase().includes(q) ||
        (s.ip_solicitud || "").toLowerCase().includes(q) ||
        (s.codigo_usuario || "").toLowerCase().includes(q)
    );
  }, [items, search]);

  const selectedApproveRoleName =
    roles.find((r) => String(r.id_rol) === String(approveRolId))?.nombre || approveTarget?.rol || "";
  const previewNextCode = proximoCodigo[selectedApproveRoleName] || "USR-BIO-001";

  const tabs = [
    { key: "Pendiente", label: "Pendientes", count: contadores.Pendiente, pillClass: "bg-warning text-white" },
    { key: "Activo", label: "Aprobadas", count: contadores.Activo, pillClass: "bg-mint-soft text-primary" },
    { key: "Rechazado", label: "Rechazadas", count: contadores.Rechazado, pillClass: "bg-critical-container text-critical" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-mint-soft text-primary flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-2xl text-on-surface tracking-tight">
              Solicitudes de Usuarios
            </h2>
            <p className="text-xs text-on-surface-muted mt-0.5">
              Aprueba perfiles, asigna zonas territoriales y controla el límite de 3 solicitudes por día por dirección IP.
            </p>
          </div>
        </div>
      </div>

      {/* Pestañas + Buscador */}
      <div className="bg-white rounded-2xl border border-border-subtle p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                activeTab === t.key
                  ? "bg-primary text-white shadow-sm"
                  : "bg-surface text-on-surface-muted hover:text-on-surface"
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                  activeTab === t.key ? "bg-white/20 text-white" : t.pillClass
                }`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, correo o IP..."
            className="w-full h-9 rounded-xl border border-border-subtle pl-9 pr-3 text-xs focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      {/* Tabla responsiva de solicitudes */}
      <div className="bg-white rounded-2xl border border-border-subtle overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface border-b border-border-subtle text-on-surface-muted uppercase text-[11px]">
              <tr>
                <th className="px-4 py-3">Solicitante</th>
                <th className="px-4 py-3">Rol y Código</th>
                <th className="px-4 py-3">Fecha y Hora</th>
                <th className="px-4 py-3">IP y Seguridad</th>
                <th className="px-4 py-3">Zona Asignada</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-on-surface-muted">
                    Cargando solicitudes...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-on-surface-muted">
                    No hay solicitudes en esta categoría.
                  </td>
                </tr>
              ) : (
                filteredItems.map((sol) => (
                  <tr key={sol.id_usuario} className="hover:bg-surface/60 transition align-top">
                    {/* 1. Solicitante */}
                    <td className="px-4 py-3">
                      <div className="flex items-start gap-2.5">
                        <UserAvatar
                          nombre={sol.nombre_completo}
                          correo={sol.correo}
                          rol={sol.rol}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-on-surface">{sol.nombre_completo}</p>
                          <p className="font-mono text-[11px] text-on-surface-muted">{sol.correo}</p>
                          {sol.nota_solicitud && (
                            <p className="text-[11px] text-slate-600 mt-1 max-w-xs line-clamp-2 bg-surface px-2 py-1 rounded-md border border-border-subtle">
                              {sol.nota_solicitud}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* 2. Rol y Código */}
                    <td className="px-4 py-3 space-y-1.5">
                      <div>
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-surface border border-border-subtle text-on-surface">
                          {formatRoleLabel(sol.rol)}
                        </span>
                      </div>
                      <div>
                        {sol.codigo_usuario ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-mint-soft text-primary font-mono text-[11px] font-bold">
                            <Hash className="w-3 h-3" />
                            {sol.codigo_usuario}
                          </span>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 rounded-md bg-inactive-container text-on-surface-muted font-mono text-[10px]">
                            Sin asignar
                          </span>
                        )}
                      </div>
                    </td>

                    {/* 3. Fecha y Hora de Solicitud */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-mono text-[11px] text-on-surface">
                        <CalendarClock className="w-3.5 h-3.5 text-primary shrink-0" />
                        <span>{formatColombiaDateTime(sol.fecha_solicitud)}</span>
                      </div>
                      {sol.fecha_revision && (
                        <p className="text-[10px] text-on-surface-muted mt-1">
                          Rev: {formatColombiaDateTime(sol.fecha_revision)}
                        </p>
                      )}
                    </td>

                    {/* 4. IP y Seguridad */}
                    <td className="px-4 py-3 space-y-1.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-on-surface bg-surface px-2 py-0.5 rounded-md border border-border-subtle">
                          <Globe className="w-3 h-3 text-on-surface-muted" />
                          {sol.ip_solicitud || "Local / Semilla"}
                        </span>
                        {sol.ip_solicitudes_24h >= 2 && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              sol.ip_solicitudes_24h >= 3
                                ? "bg-critical-container text-critical"
                                : "bg-warning-container text-warning"
                            }`}
                          >
                            <AlertTriangle className="w-3 h-3" />
                            {sol.ip_solicitudes_24h}/3 hoy
                          </span>
                        )}
                      </div>
                      {sol.acepto_terminos && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Términos Ley 1581
                        </span>
                      )}
                    </td>

                    {/* 5. Zona Asignada */}
                    <td className="px-4 py-3">
                      {sol.departamento_nombre ? (
                        <div className="space-y-0.5">
                          <p className="font-semibold text-on-surface flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                            {sol.departamento_nombre}
                          </p>
                          <p className="text-[11px] text-on-surface-muted pl-4">
                            {sol.reserva_nombre || "Cobertura departamental"}
                          </p>
                        </div>
                      ) : sol.estado_cuenta === "Pendiente" ? (
                        <button
                          type="button"
                          onClick={() => openApproveModal(sol)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-mint-soft/70 text-primary border border-emerald/30 text-[11px] font-semibold hover:bg-mint-soft transition cursor-pointer"
                        >
                          <MapPin className="w-3 h-3" />
                          Asignar zona y rol
                        </button>
                      ) : (
                        <span className="text-on-surface-muted text-[11px]">Sin asignar</span>
                      )}
                    </td>

                    {/* 6. Acciones */}
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {sol.estado_cuenta === "Pendiente" ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openApproveModal(sol)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald text-white text-xs font-semibold hover:bg-emerald-hover transition cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            Asignar y Aprobar
                          </button>
                          <button
                            type="button"
                            onClick={() => openRejectModal(sol)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-critical-container text-critical text-xs font-semibold hover:bg-critical hover:text-white transition cursor-pointer"
                          >
                            <UserX className="w-3.5 h-3.5" />
                            Rechazar
                          </button>
                        </div>
                      ) : sol.estado_cuenta === "Rechazado" ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setReconsiderTarget(sol)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald text-white text-xs font-semibold hover:bg-emerald-hover transition cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            Reconsiderar y Aprobar
                          </button>
                          <button
                            type="button"
                            onClick={() => setDetailTarget(sol)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface border border-border-subtle text-on-surface text-xs font-semibold hover:border-primary/50 transition cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-primary" />
                            Ver detalle
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditUserModal(sol)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-mint-soft text-primary border border-emerald/30 text-xs font-semibold hover:bg-emerald hover:text-white transition cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => setDetailTarget(sol)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface border border-border-subtle text-on-surface text-xs font-semibold hover:border-primary/50 transition cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-primary" />
                            Ver detalle
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL DE APROBACIÓN */}
      {approveTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-slate-900/55 backdrop-blur-[2px] flex items-center justify-center p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setApproveTarget(null);
            }}
          >
          <form
            onSubmit={handleConfirmApprove}
            className="w-full max-w-md bg-white rounded-2xl border border-border-subtle shadow-2xl overflow-visible"
          >
            <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between rounded-t-2xl">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" />
                <h3 className="font-display font-bold text-base text-on-surface">
                  {modalMode === "edit" ? "Editar Usuario y Zona" : "Aprobar y Asignar Zona"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setApproveTarget(null)}
                className="p-1.5 rounded-lg text-on-surface-muted hover:bg-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* Resumen del solicitante */}
              <div className="rounded-xl bg-surface p-3.5 border border-border-subtle space-y-1">
                <p className="font-bold text-sm text-on-surface">{approveTarget.nombre_completo}</p>
                <p className="font-mono text-[11px] text-on-surface-muted">{approveTarget.correo}</p>
                <p className="text-[11px] text-on-surface-muted flex items-center gap-1 pt-0.5">
                  <CalendarClock className="w-3.5 h-3.5 text-primary" />
                  Solicitado: {formatColombiaDateTime(approveTarget.fecha_solicitud)}
                </p>
                {approveTarget.nota_solicitud && (
                  <p className="text-[11px] text-slate-600 pt-1 italic">
                    “{approveTarget.nota_solicitud}”
                  </p>
                )}
              </div>

              {/* Rol final */}
              <div>
                <label className="font-semibold text-on-surface block mb-1">
                  Rol final
                  {modalMode === "edit" && approveTarget.rol === "Administrador" && (
                    <span className="ml-1.5 font-normal text-on-surface-muted">(protegido)</span>
                  )}
                </label>
                <select
                  required
                  disabled={modalMode === "edit" && approveTarget.rol === "Administrador"}
                  value={approveRolId}
                  onChange={(e) => setApproveRolId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-border-subtle px-3 text-xs bg-white disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {roles.map((r) => (
                    <option key={r.id_rol} value={r.id_rol}>
                      {formatRoleLabel(r.nombre)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Departamento con buscador filtrado */}
              <div ref={approveDeptoRef} className="relative">
                <label className="font-semibold text-on-surface block mb-1">Departamento asignado *</label>
                <button
                  type="button"
                  onClick={() => setApproveDeptoOpen((o) => !o)}
                  className="w-full h-10 rounded-xl border border-border-subtle px-3 text-xs bg-white hover:bg-surface flex items-center justify-between gap-2 transition cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <MapPin className="w-4 h-4 text-primary shrink-0" />
                    <span className="font-semibold text-on-surface truncate">
                      {selectedApproveDepto ? selectedApproveDepto.nombre : "Selecciona un departamento..."}
                    </span>
                    {selectedApproveDepto && (
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                          selectedApproveDepto.activo
                            ? "bg-mint-soft text-primary"
                            : "bg-inactive-container text-inactive"
                        }`}
                      >
                        {selectedApproveDepto.activo ? "Activo" : "Próximamente"}
                      </span>
                    )}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-on-surface-muted shrink-0 transition-transform ${
                      approveDeptoOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {approveDeptoOpen && (
                  <div className="absolute left-0 right-0 bottom-full mb-1.5 bg-white rounded-xl shadow-xl border border-border-subtle z-50 overflow-hidden">
                    <div className="p-2.5 border-b border-border-subtle flex items-center gap-2 bg-surface/60">
                      <Search className="w-4 h-4 text-on-surface-muted shrink-0" />
                      <input
                        type="text"
                        autoFocus
                        placeholder="Buscar departamento (33)..."
                        value={approveDeptoSearch}
                        onChange={(e) => setApproveDeptoSearch(e.target.value)}
                        className="w-full text-xs bg-transparent focus:outline-none !border-0"
                      />
                    </div>
                    <div className="max-h-44 overflow-y-auto divide-y divide-slate-100">
                      {filteredApproveDeptos.length === 0 ? (
                        <div className="px-3.5 py-3 text-center text-[11px] text-on-surface-muted">
                          No se encontraron departamentos
                        </div>
                      ) : (
                        filteredApproveDeptos.map((d) => (
                          <button
                            key={d.id_departamento}
                            type="button"
                            onClick={() => {
                              setApproveDeptoId(String(d.id_departamento));
                              setApproveDeptoOpen(false);
                              setApproveDeptoSearch("");
                            }}
                            className={`w-full px-3.5 py-2 flex items-center justify-between text-left text-xs hover:bg-surface transition cursor-pointer ${
                              String(approveDeptoId) === String(d.id_departamento)
                                ? "bg-mint-soft font-semibold"
                                : ""
                            }`}
                          >
                            <span className="text-on-surface">
                              {d.nombre}{" "}
                              <span className="font-mono text-[10px] text-on-surface-muted">
                                ({d.codigo_dane})
                              </span>
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                d.activo
                                  ? "bg-mint-soft text-primary"
                                  : "bg-inactive-container text-inactive"
                              }`}
                            >
                              {d.activo ? "Activo" : "Próximamente"}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Reserva Natural en cascada */}
              <div>
                <label className="font-semibold text-on-surface block mb-1">
                  Zona / Reserva Natural <span className="font-normal text-on-surface-muted">(opcional)</span>
                </label>
                <select
                  value={approveReservaId}
                  onChange={(e) => setApproveReservaId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-border-subtle px-3 text-xs bg-white"
                >
                  <option value="">Todas las reservas del departamento</option>
                  {reservasDepto.map((r) => (
                    <option key={r.id_reserva} value={r.id_reserva}>
                      {r.nombre} — {r.tipo_ecosistema}
                    </option>
                  ))}
                </select>
              </div>

              {/* Vista previa del código generado (solo al aprobar) o estado de cuenta (al editar) */}
              {modalMode === "approve" ? (
                <div className="rounded-xl bg-mint-soft/70 border border-emerald/30 px-3.5 py-2.5 flex items-center justify-between">
                  <span className="text-[11px] font-medium text-primary">
                    Código de usuario que se generará:
                  </span>
                  <span className="font-mono font-bold text-xs px-2.5 py-0.5 rounded-md bg-white text-primary border border-emerald/30">
                    {previewNextCode}
                  </span>
                </div>
              ) : (
                <div className="rounded-xl bg-surface border border-border-subtle px-3.5 py-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-on-surface">Estado de la cuenta</p>
                    <p className="text-[11px] text-on-surface-muted">
                      {approveTarget.rol === "Administrador"
                        ? "Protegido · No se puede inactivar un Administrador"
                        : editActivo
                        ? "Usuario activo con acceso a la plataforma"
                        : "Cuenta desactivada temporalmente"}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={approveTarget.rol === "Administrador"}
                    onClick={() => setEditActivo((v) => !v)}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                      approveTarget.rol === "Administrador"
                        ? "bg-mint-pill text-primary opacity-75 cursor-not-allowed"
                        : editActivo
                        ? "bg-mint-pill text-primary cursor-pointer"
                        : "bg-critical-container text-critical cursor-pointer"
                    }`}
                  >
                    {editActivo ? "Activo" : "Inactivo"}
                  </button>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-surface border-t border-border-subtle flex items-center justify-end gap-2 rounded-b-2xl">
              <button
                type="button"
                onClick={() => setApproveTarget(null)}
                className="px-4 py-2 rounded-xl border border-border-subtle text-xs font-semibold text-on-surface-muted hover:bg-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-emerald text-white text-xs font-semibold hover:bg-emerald-hover disabled:opacity-60 transition cursor-pointer"
              >
                {submitting
                  ? modalMode === "edit"
                    ? "Guardando..."
                    : "Aprobando..."
                  : modalMode === "edit"
                  ? "Guardar Cambios"
                  : "Aprobar y Asignar Zona"}
              </button>
            </div>
          </form>
        </div>,
          document.body
        )}

      {/* MODAL DE RECHAZO */}
      {rejectTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-slate-900/55 backdrop-blur-[2px] flex items-center justify-center p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setRejectTarget(null);
            }}
          >
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-md bg-white rounded-2xl border border-border-subtle shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserX className="w-5 h-5 text-critical" />
                <h3 className="font-display font-bold text-base text-on-surface">
                  Rechazar Solicitud
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1.5 rounded-lg text-on-surface-muted hover:bg-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <p className="text-on-surface-muted">
                Indica el motivo del rechazo para <strong className="text-on-surface">{rejectTarget.nombre_completo}</strong> ({rejectTarget.correo}). Este mensaje se mostrará si intenta iniciar sesión.
              </p>
              <div>
                <label className="font-semibold text-on-surface block mb-1">
                  Motivo de rechazo (mín. 10 caracteres) *
                </label>
                <textarea
                  rows={4}
                  required
                  value={rejectMotivo}
                  onChange={(e) => {
                    setRejectMotivo(e.target.value);
                    if (rejectError) setRejectError("");
                  }}
                  placeholder="Ej: No se pudo verificar la vinculación institucional con la reserva solicitada..."
                  className="w-full rounded-xl border border-border-subtle p-3 text-xs focus:outline-none focus:border-critical"
                />
                <div className="flex items-center justify-between mt-1">
                  {rejectError ? (
                    <span className="text-[11px] text-critical">{rejectError}</span>
                  ) : (
                    <span className="text-[11px] text-on-surface-muted">Se registrará en bitácora de auditoría.</span>
                  )}
                  <span className="font-mono text-[10px] text-on-surface-muted">
                    {rejectMotivo.trim().length}/10 min
                  </span>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-surface border-t border-border-subtle flex items-center justify-end gap-2 rounded-b-2xl">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-xl border border-border-subtle text-xs font-semibold text-on-surface-muted hover:bg-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-critical text-white text-xs font-semibold hover:opacity-90 disabled:opacity-60 transition cursor-pointer"
              >
                {submitting ? "Rechazando..." : "Confirmar Rechazo"}
              </button>
            </div>
          </form>
        </div>,
          document.body
        )}

      {/* MODAL DE DETALLE (APROBADAS / RECHAZADAS) */}
      {detailTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-slate-900/55 backdrop-blur-[2px] flex items-center justify-center p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setDetailTarget(null);
            }}
          >
          <div className="w-full max-w-md bg-white rounded-2xl border border-border-subtle shadow-2xl overflow-hidden text-xs">
            <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-on-surface">
                Detalle de Solicitud
              </h3>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="p-1.5 rounded-lg text-on-surface-muted hover:bg-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="flex items-center gap-3">
                <UserAvatar
                  nombre={detailTarget.nombre_completo}
                  correo={detailTarget.correo}
                  rol={detailTarget.rol}
                  size="md"
                />
                <div>
                  <p className="font-bold text-sm text-on-surface">{detailTarget.nombre_completo}</p>
                  <p className="font-mono text-[11px] text-on-surface-muted">{detailTarget.correo}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div className="p-2.5 rounded-xl bg-surface">
                  <p className="text-[10px] uppercase text-on-surface-muted font-semibold">Estado</p>
                  <p className="font-bold text-on-surface mt-0.5">{detailTarget.estado_cuenta}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-surface">
                  <p className="text-[10px] uppercase text-on-surface-muted font-semibold">Código</p>
                  <p className="font-mono font-bold text-primary mt-0.5">{detailTarget.codigo_usuario || "Sin asignar"}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-surface">
                  <p className="text-[10px] uppercase text-on-surface-muted font-semibold">Rol</p>
                  <p className="font-semibold text-on-surface mt-0.5">{formatRoleLabel(detailTarget.rol)}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-surface">
                  <p className="text-[10px] uppercase text-on-surface-muted font-semibold">IP Solicitud</p>
                  <p className="font-mono text-on-surface mt-0.5">{detailTarget.ip_solicitud || "—"}</p>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface space-y-1">
                <p className="text-[10px] uppercase text-on-surface-muted font-semibold">Zona Territorial</p>
                <p className="font-semibold text-on-surface">
                  {detailTarget.departamento_nombre
                    ? `${detailTarget.departamento_nombre}${detailTarget.reserva_nombre ? ` · ${detailTarget.reserva_nombre}` : ""}`
                    : "No asignada"}
                </p>
              </div>
              {detailTarget.nota_solicitud && (
                <div className="p-3 rounded-xl bg-surface space-y-1">
                  <p className="text-[10px] uppercase text-on-surface-muted font-semibold">Nota del Solicitante</p>
                  <p className="text-slate-600">{detailTarget.nota_solicitud}</p>
                </div>
              )}
              {detailTarget.motivo_rechazo && (
                <div className="p-3 rounded-xl bg-critical-container/70 border border-critical/30 space-y-1">
                  <p className="text-[10px] uppercase text-critical font-bold">Motivo de Rechazo</p>
                  <p className="text-critical">{detailTarget.motivo_rechazo}</p>
                </div>
              )}
              <div className="text-[11px] text-on-surface-muted pt-1 space-y-0.5">
                <p>Solicitud: {formatColombiaDateTime(detailTarget.fecha_solicitud)}</p>
                {detailTarget.fecha_revision && (
                  <p>
                    Revisión: {formatColombiaDateTime(detailTarget.fecha_revision)}
                    {detailTarget.aprobado_por ? ` por ${detailTarget.aprobado_por}` : ""}
                  </p>
                )}
              </div>
            </div>

            {detailTarget.estado_cuenta === "Activo" && (
              <div className="px-5 py-3.5 bg-surface border-t border-border-subtle flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDetailTarget(null)}
                  className="px-4 py-2 rounded-xl border border-border-subtle text-xs font-semibold text-on-surface-muted hover:bg-white cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = detailTarget;
                    setDetailTarget(null);
                    openEditUserModal(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-emerald-hover transition cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Editar rol / zona
                </button>
              </div>
            )}

            {detailTarget.estado_cuenta === "Rechazado" && (
              <div className="px-5 py-3.5 bg-surface border-t border-border-subtle flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDetailTarget(null)}
                  className="px-4 py-2 rounded-xl border border-border-subtle text-xs font-semibold text-on-surface-muted hover:bg-white cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = detailTarget;
                    setDetailTarget(null);
                    setReconsiderTarget(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald text-white text-xs font-semibold hover:bg-emerald-hover transition cursor-pointer"
                >
                  <UserCheck className="w-4 h-4" />
                  Reconsiderar y Aprobar
                </button>
              </div>
            )}
          </div>
        </div>,
          document.body
        )}

      {/* MODAL DE CONFIRMACIÓN DE RECONSIDERACIÓN */}
      {reconsiderTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-slate-900/55 backdrop-blur-[2px] flex items-center justify-center p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setReconsiderTarget(null);
            }}
          >
          <div className="w-full max-w-md bg-white rounded-2xl border border-border-subtle shadow-2xl overflow-hidden text-xs">
            <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-warning" />
                <h3 className="font-display font-bold text-base text-on-surface">
                  ¿Estás seguro de reconsiderar esta solicitud?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReconsiderTarget(null)}
                className="p-1.5 rounded-lg text-on-surface-muted hover:bg-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <p className="text-on-surface-muted leading-relaxed">
                Estás a punto de reconsiderar y aprobar la solicitud rechazada de{" "}
                <strong className="text-on-surface">{reconsiderTarget.nombre_completo}</strong> (
                <span className="font-mono">{reconsiderTarget.correo}</span>).
              </p>

              {reconsiderTarget.motivo_rechazo && (
                <div className="p-3 rounded-xl bg-critical-container/70 border border-critical/30 space-y-1">
                  <p className="text-[10px] uppercase text-critical font-bold">Motivo de rechazo anterior</p>
                  <p className="text-critical">{reconsiderTarget.motivo_rechazo}</p>
                </div>
              )}

              <p className="text-[11px] text-on-surface-muted">
                Si confirmas, pasarás a seleccionar su rol final y zona territorial para activar su cuenta.
              </p>
            </div>

            <div className="px-5 py-3.5 bg-surface border-t border-border-subtle flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setReconsiderTarget(null)}
                className="px-4 py-2 rounded-xl border border-border-subtle text-xs font-semibold text-on-surface-muted hover:bg-white cursor-pointer"
              >
                No, cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = reconsiderTarget;
                  setReconsiderTarget(null);
                  openApproveModal(target);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald text-white text-xs font-semibold hover:bg-emerald-hover transition cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                Sí, estoy seguro
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
}
