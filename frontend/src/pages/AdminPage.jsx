import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MapPin,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useTerritory } from "../context/TerritoryContext";
import { formatRoleLabel } from "../utils/roleLabel";
import ProfileCard, { UserAvatar } from "../components/ProfileCard";
import ProfileModal from "../components/ProfileModal";

function getMissingPwdCriteria(pwd) {
  const missing = [];
  if (pwd.length < 8) missing.push("mín. 8 caracteres");
  if (!/[A-Z]/.test(pwd)) missing.push("1 mayúscula");
  if (!/\d/.test(pwd)) missing.push("1 número");
  if (!/[^A-Za-z0-9\s]/.test(pwd)) missing.push("1 carácter especial");
  return missing;
}

export default function AdminPage() {
  const { user } = useAuth();
  const { pushToast } = useTerritory();
  const navigate = useNavigate();
  const rbacRef = useRef(null);
  const isAdmin = user?.rol === "Administrador";

  const [usuarios, setUsuarios] = useState([]);
  const [roles, setRoles] = useState([]);
  const [auditoria, setAuditoria] = useState([]);
  const [kpis, setKpis] = useState(null);
  const [selectedProfile, setSelectedProfile] = useState(null);

  const [pwdForm, setPwdForm] = useState({
    password_actual: "",
    nueva_password: "",
    confirmar_password: "",
  });
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwdError, setPwdError] = useState("");
  const [confirmError, setConfirmError] = useState("");

  const pwdStrengthScore = (() => {
    const p = pwdForm.nueva_password;
    if (!p) return 0;
    let score = 0;
    if (p.length >= 8) score++;
    if (/[A-Z]/.test(p)) score++;
    if (/\d/.test(p)) score++;
    if (/[^A-Za-z0-9\s]/.test(p)) score++;
    return score;
  })();

  const loadAdmin = () => {
    if (!isAdmin) return;
    apiRequest("/api/v1/admin/usuarios").then(setUsuarios).catch(() => {});
    apiRequest("/api/v1/admin/roles").then(setRoles).catch(() => {});
    apiRequest("/api/v1/admin/auditoria?limit=40").then(setAuditoria).catch(() => {});
    apiRequest("/api/v1/admin/kpis").then(setKpis).catch(() => {});
  };

  useEffect(() => {
    loadAdmin();
  }, [isAdmin]);

  const updateUser = async (id, patch) => {
    try {
      await apiRequest(`/api/v1/admin/usuarios/${id}`, { method: "PATCH", body: patch });
      pushToast("Usuario actualizado", "Cambios guardados y registrados en auditoría", "success");
      loadAdmin();
    } catch (err) {
      pushToast("Error", err.message, "critical");
    }
  };

  const handleChangePwd = async (e) => {
    e.preventDefault();
    setPwdError("");
    setConfirmError("");

    const missing = getMissingPwdCriteria(pwdForm.nueva_password);
    if (missing.length > 0) {
      setPwdError(`Falta: ${missing.join(", ")}.`);
      return;
    }
    if (pwdForm.nueva_password !== pwdForm.confirmar_password) {
      setConfirmError("Las contraseñas no coinciden.");
      return;
    }

    try {
      await apiRequest("/api/v1/auth/change-password", {
        method: "PUT",
        body: {
          password_actual: pwdForm.password_actual,
          nueva_password: pwdForm.nueva_password,
        },
      });
      pushToast("Contraseña actualizada", "Sus credenciales han sido actualizadas", "success");
      setPwdForm({ password_actual: "", nueva_password: "", confirmar_password: "" });
    } catch (err) {
      pushToast("Error", err.message, "critical");
    }
  };

  const resolveRoleName = (u) =>
    u.rol || roles.find((r) => r.id_rol === u.id_rol)?.nombre || "";

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-mint-soft text-primary flex items-center justify-center shrink-0">
          <Settings className="w-5 h-5" />
        </div>
        <div>
          <h2 className="font-display font-bold text-2xl text-on-surface tracking-tight">
            {isAdmin ? "Administración, Perfil y Auditoría" : "Mi Perfil y Seguridad"}
          </h2>
          <p className="text-xs text-on-surface-muted mt-0.5">
            Gestiona tu identidad visual, foto de perfil y seguridad de acceso en EcoVision.
          </p>
        </div>
      </div>

      {/* Perfil panorámico Hero */}
      <ProfileCard profile={user} editable layout="hero" />

      {/* Seguridad y Cambio de Contraseña en diseño equilibrado de 2 columnas */}
      <form
        onSubmit={handleChangePwd}
        className="bg-white rounded-3xl p-6 border border-border-subtle shadow-sm space-y-5 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-mint-soft text-primary flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-on-surface">
                Cambiar Contraseña
              </h3>
              <p className="text-[11px] text-on-surface-muted">
                Actualiza tu clave de acceso (mín. 8 caracteres, 1 mayúscula, 1 número y 1 carácter especial).
              </p>
            </div>
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-primary to-emerald text-white font-semibold hover:brightness-105 shadow-sm transition cursor-pointer"
          >
            Guardar Contraseña
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
          <div>
            <label className="font-semibold text-slate-700 block mb-1.5">Contraseña actual</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showCurrent ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={pwdForm.password_actual}
                onChange={(e) => setPwdForm({ ...pwdForm, password_actual: e.target.value })}
                className="w-full h-10 rounded-xl border border-slate-200 pl-9 pr-10 text-xs focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showCurrent ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1.5">Nueva contraseña</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showNew ? "text" : "password"}
                required
                autoComplete="new-password"
                placeholder="••••••••"
                value={pwdForm.nueva_password}
                onChange={(e) => {
                  setPwdForm({ ...pwdForm, nueva_password: e.target.value });
                  if (pwdError) setPwdError("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    const missing = getMissingPwdCriteria(pwdForm.nueva_password);
                    if (missing.length > 0) {
                      e.preventDefault();
                      setPwdError(`Falta: ${missing.join(", ")}.`);
                    }
                  }
                }}
                className={`w-full h-10 rounded-xl border pl-9 pr-10 text-xs focus:outline-none focus:ring-2 ${
                  pwdError
                    ? "border-critical focus:border-critical focus:ring-critical/15"
                    : "border-slate-200 focus:border-primary focus:ring-primary/15"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showNew ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </div>
            {pwdForm.nueva_password && (
              <div className="mt-2 space-y-1">
                <div className="grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((level) => (
                    <span
                      key={level}
                      className={`h-1.5 rounded-full transition-colors ${
                        pwdStrengthScore >= level
                          ? pwdStrengthScore <= 1
                            ? "bg-critical"
                            : pwdStrengthScore === 2
                            ? "bg-warning"
                            : pwdStrengthScore === 3
                            ? "bg-emerald/70"
                            : "bg-emerald"
                          : "bg-slate-200"
                      }`}
                    />
                  ))}
                </div>
                <p className="text-[10px] text-on-surface-muted">
                  Seguridad:{" "}
                  <strong className="text-on-surface">
                    {pwdStrengthScore <= 1
                      ? "Débil"
                      : pwdStrengthScore === 2
                      ? "Media"
                      : pwdStrengthScore === 3
                      ? "Fuerte"
                      : "Muy segura"}
                  </strong>
                </p>
              </div>
            )}
            {pwdError && <p className="text-[11px] text-critical mt-1">{pwdError}</p>}
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1.5">Confirmar nueva contraseña</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showConfirm ? "text" : "password"}
                required
                autoComplete="new-password"
                placeholder="••••••••"
                value={pwdForm.confirmar_password}
                onChange={(e) => {
                  setPwdForm({ ...pwdForm, confirmar_password: e.target.value });
                  if (confirmError) setConfirmError("");
                }}
                className={`w-full h-10 rounded-xl border pl-9 pr-10 text-xs focus:outline-none focus:ring-2 ${
                  confirmError
                    ? "border-critical focus:border-critical focus:ring-critical/15"
                    : "border-slate-200 focus:border-primary focus:ring-primary/15"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showConfirm ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </div>
            {confirmError && <p className="text-[11px] text-critical mt-1">{confirmError}</p>}
          </div>
        </div>
      </form>

      {/* KPIs Ejecutivos (HU64) — interactivos */}
      {isAdmin && kpis && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => navigate("/mediciones")}
            className="group relative text-left bg-white p-4 rounded-2xl border border-border-subtle shadow-sm hover:border-primary/50 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer flex items-center gap-3.5"
          >
            <div className="w-10 h-10 rounded-xl bg-mint-soft text-primary group-hover:bg-primary group-hover:text-white transition-colors flex items-center justify-center shrink-0">
              <Activity className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-on-surface-muted">Total Mediciones</p>
              <p className="text-2xl font-display font-bold text-primary tabular-nums">{kpis.total_mediciones}</p>
              <p className="text-[11px] text-primary font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                Ver mediciones
              </p>
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-primary transition-colors absolute top-3 right-3" />
          </button>

          <button
            type="button"
            onClick={() => navigate("/alertas?origen=IA_Anomalia")}
            className="group relative text-left bg-white p-4 rounded-2xl border border-border-subtle shadow-sm hover:border-critical/60 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer flex items-center gap-3.5"
          >
            <div className="w-10 h-10 rounded-xl bg-critical-container text-critical group-hover:bg-critical group-hover:text-white transition-colors flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-on-surface-muted">Anomalías IA</p>
              <p className="text-2xl font-display font-bold text-critical tabular-nums">{kpis.anomalias_ia_detectadas}</p>
              <p className="text-[11px] text-critical font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                Ver anomalías
              </p>
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-critical transition-colors absolute top-3 right-3" />
          </button>

          <button
            type="button"
            onClick={() => navigate("/alertas?estado=Resuelta")}
            className="group relative text-left bg-white p-4 rounded-2xl border border-border-subtle shadow-sm hover:border-emerald/60 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer flex items-center gap-3.5"
          >
            <div className="w-10 h-10 rounded-xl bg-mint-soft text-emerald group-hover:bg-emerald group-hover:text-white transition-colors flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-on-surface-muted">Alertas Resueltas</p>
              <p className="text-2xl font-display font-bold text-emerald tabular-nums">{kpis.alertas_resueltas}</p>
              <p className="text-[11px] text-emerald-hover font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                Ir a alertas
              </p>
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-emerald transition-colors absolute top-3 right-3" />
          </button>

          <button
            type="button"
            onClick={() => navigate("/admin/solicitudes?tab=Activo")}
            className="group relative text-left bg-white p-4 rounded-2xl border border-border-subtle shadow-sm hover:border-primary/50 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer flex items-center gap-3.5"
          >
            <div className="w-10 h-10 rounded-xl bg-surface text-on-surface group-hover:bg-primary group-hover:text-white transition-colors flex items-center justify-center shrink-0 border border-border-subtle">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-on-surface-muted">Usuarios Activos</p>
              <p className="text-2xl font-display font-bold text-on-surface tabular-nums">{kpis.total_usuarios}</p>
              <p className="text-[11px] text-primary font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                Abrir usuarios activos
              </p>
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-primary transition-colors absolute top-3 right-3" />
          </button>
        </div>
      )}

      {/* Gestión de Usuarios RBAC (HU57, HU58) */}
      {isAdmin && (
        <div ref={rbacRef} className="bg-white rounded-2xl border border-border-subtle overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-border-subtle flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              <h3 className="font-display font-bold text-sm">Gestión de Usuarios y Roles (RBAC)</h3>
            </div>
            <span className="text-[11px] text-on-surface-muted">
              Haz clic en un usuario para ver su tarjeta de perfil
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface border-b border-border-subtle text-on-surface-muted uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-2.5">Código</th>
                  <th className="px-4 py-2.5">Usuario</th>
                  <th className="px-4 py-2.5">Correo</th>
                  <th className="px-4 py-2.5">Rol</th>
                  <th className="px-4 py-2.5">Zona Asignada</th>
                  <th className="px-4 py-2.5">Términos</th>
                  <th className="px-4 py-2.5">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usuarios.map((u) => {
                  const roleName = resolveRoleName(u);
                  return (
                    <tr key={u.id_usuario} className="hover:bg-surface/60 transition">
                      <td className="px-4 py-2.5">
                        <span className="inline-flex px-2 py-0.5 rounded-md bg-surface border border-border-subtle font-mono text-[11px] font-semibold text-primary">
                          {u.codigo_usuario || "—"}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedProfile({
                              ...u,
                              rol: roleName,
                            })
                          }
                          className="flex items-center gap-2.5 text-left group cursor-pointer"
                        >
                          <UserAvatar
                            nombre={u.nombre_completo}
                            correo={u.correo}
                            rol={roleName}
                            size="xs"
                          />
                          <span className="font-semibold text-on-surface group-hover:text-primary transition">
                            {u.nombre_completo}
                          </span>
                        </button>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-600">{u.correo}</td>
                      <td className="px-4 py-2.5">
                        <select
                          value={u.id_rol}
                          disabled={roleName === "Administrador"}
                          title={
                            roleName === "Administrador"
                              ? "Los perfiles de Administrador están protegidos"
                              : "Cambiar rol del usuario"
                          }
                          onChange={(e) => updateUser(u.id_usuario, { id_rol: Number(e.target.value) })}
                          className="rounded-lg border border-border-subtle px-2 py-1 text-xs bg-white disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                          {roles.map((r) => (
                            <option key={r.id_rol} value={r.id_rol}>
                              {formatRoleLabel(r.nombre)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-2.5">
                        {u.departamento_nombre ? (
                          <div className="flex items-start gap-1">
                            <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                            <div>
                              <p className="font-semibold text-on-surface">{u.departamento_nombre}</p>
                              {u.reserva_nombre && (
                                <p className="text-[10px] text-on-surface-muted">{u.reserva_nombre}</p>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-on-surface-muted text-[11px]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-emerald">
                        {u.acepto_terminos ? "Aceptado" : "Pendiente"}
                      </td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          disabled={roleName === "Administrador"}
                          title={
                            roleName === "Administrador"
                              ? "No se puede inactivar un perfil Administrador"
                              : u.activo
                              ? "Desactivar cuenta"
                              : "Activar cuenta"
                          }
                          onClick={() => updateUser(u.id_usuario, { activo: !u.activo })}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            roleName === "Administrador"
                              ? "bg-mint-pill text-primary opacity-75 cursor-not-allowed"
                              : u.activo
                              ? "bg-mint-pill text-primary cursor-pointer"
                              : "bg-critical-container text-critical cursor-pointer"
                          }`}
                        >
                          {u.activo ? "Activo" : "Inactivo"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Bitácora de Auditoría Inmutable (HU63) */}
      {isAdmin && (
        <div className="bg-white rounded-2xl border border-border-subtle overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border-subtle flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary" />
            <h3 className="font-display font-bold text-sm">Bitácora de Auditoría Inmutable (UTC)</h3>
          </div>
          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface border-b border-border-subtle text-on-surface-muted uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-2.5">Fecha UTC</th>
                  <th className="px-4 py-2.5">Usuario</th>
                  <th className="px-4 py-2.5">Acción</th>
                  <th className="px-4 py-2.5">Entidad</th>
                  <th className="px-4 py-2.5">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditoria.map((a) => (
                  <tr key={a.id_auditoria}>
                    <td className="px-4 py-2 font-mono text-[11px]">{new Date(a.fecha_hora_utc).toLocaleString()}</td>
                    <td className="px-4 py-2 font-medium">
                      <div>{a.usuario}</div>
                      {a.usuario_codigo && (
                        <div className="font-mono text-[10px] text-primary">{a.usuario_codigo}</div>
                      )}
                    </td>
                    <td className="px-4 py-2 font-mono font-semibold text-primary">{a.accion}</td>
                    <td className="px-4 py-2">{a.entidad_afectada}</td>
                    <td className="px-4 py-2 font-mono text-[11px] text-on-surface-muted max-w-xs truncate">
                      {a.detalle_json || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ProfileModal
        profile={selectedProfile}
        editable={selectedProfile?.correo === user?.correo}
        onClose={() => setSelectedProfile(null)}
      />
    </div>
  );
}
