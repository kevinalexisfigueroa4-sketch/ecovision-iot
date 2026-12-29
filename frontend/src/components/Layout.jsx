import React, { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  LogOut,
  MapPin,
  Menu,
  MessageSquarePlus,
  Search,
  Settings,
  Thermometer,
  UserCheck,
  X,
  Zap,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTerritory } from "../context/TerritoryContext";
import EcoVisionLogo from "./EcoVisionLogo";
import ProfileModal from "./ProfileModal";
import { UserAvatar } from "./ProfileCard";
import SimulatorDrawer from "./SimulatorDrawer";
import ToastContainer from "./ToastContainer";
import { formatRoleLabel } from "../utils/roleLabel";

export default function Layout() {
  const { user, logout } = useAuth();
  const {
    departamentos,
    selectedDepto,
    setSelectedDepto,
    busStatus,
    openAlertsCount,
    pendingSolicitudesCount,
    newSuggestionsCount,
  } = useTerritory();
  const [deptoOpen, setDeptoOpen] = useState(false);
  const [deptoSearch, setDeptoSearch] = useState("");
  const deptoRef = useRef(null);
  const [simOpen, setSimOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileHeaderHidden, setMobileHeaderHidden] = useState(false);
  const mainRef = useRef(null);
  const lastScrollTopRef = useRef(0);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 1024px)").matches : true
  );
  const navigate = useNavigate();
  const location = useLocation();
  const isMapaPage = location.pathname === "/mapa" || location.pathname === "/";
  // En móvil/tablet el menú lateral siempre se muestra expandido dentro del drawer
  const expanded = isDesktop ? sidebarOpen : true;

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = (e) => {
      setIsDesktop(e.matches);
      if (e.matches) setMobileNavOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Cerrar el drawer móvil y volver suavemente arriba al navegar a otro módulo
  useEffect(() => {
    setMobileNavOpen(false);
    setMobileHeaderHidden(false);
    lastScrollTopRef.current = 0;
    if (mainRef.current && mainRef.current.scrollTop > 0) {
      mainRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [location.pathname, location.search]);

  const handleMainScroll = (e) => {
    if (isDesktop) return;
    const current = e.currentTarget.scrollTop;
    const delta = current - lastScrollTopRef.current;
    if (current <= 24) {
      setMobileHeaderHidden(false);
    } else if (delta > 8) {
      setMobileHeaderHidden(true);
    } else if (delta < -8) {
      setMobileHeaderHidden(false);
    }
    lastScrollTopRef.current = current;
  };

  // Bloquear scroll del fondo y cerrar con Escape mientras el drawer móvil está abierto
  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setMobileNavOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileNavOpen]);

  // Tablas responsivas: etiqueta cada celda con el encabezado de su columna para mostrarlas como tarjetas en móvil
  useEffect(() => {
    let frame = null;
    const labelTables = () => {
      frame = null;
      document.querySelectorAll("table").forEach((table) => {
        const headers = Array.from(table.querySelectorAll("thead th")).map((th) => th.textContent.trim());
        if (!headers.length) return;
        table.classList.add("eco-rtable");
        table.querySelectorAll("tbody tr").forEach((tr) => {
          Array.from(tr.children).forEach((td, i) => {
            const label = td.colSpan > 1 ? "" : headers[i] || "";
            if (td.getAttribute("data-label") !== label) td.setAttribute("data-label", label);
          });
        });
      });
    };
    const schedule = () => {
      if (frame === null) frame = requestAnimationFrame(labelTables);
    };
    labelTables();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!deptoOpen) return;
    const handleClickOutside = (e) => {
      if (deptoRef.current && !deptoRef.current.contains(e.target)) {
        setDeptoOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setDeptoOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [deptoOpen]);

  const filteredDeptos = useMemo(() => {
    const normalize = (str) =>
      str
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    const q = normalize(deptoSearch.trim());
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
  }, [departamentos, deptoSearch]);

  const navItems = [
    { to: "/mapa", label: "Mapa Ecológico", icon: MapPin },
    { to: "/dispositivos", label: "Dispositivos", icon: Cpu },
    { to: "/sensores", label: "Sensores", icon: Thermometer },
    { to: "/mediciones", label: "Mediciones e IA", icon: Activity },
    { to: "/alertas", label: "Alertas", icon: Bell, badge: openAlertsCount, badgeClass: "bg-critical text-white" },
    { to: "/admin", label: user?.rol === "Administrador" ? "Administración" : "Mi Perfil", icon: Settings, end: true },
    ...(user?.rol === "Administrador"
      ? [
          {
            to: "/admin/solicitudes",
            label: "Solicitudes de Usuarios",
            icon: UserCheck,
            badge: pendingSolicitudesCount,
            badgeClass: "bg-warning text-white",
          },
        ]
      : []),
    {
      to: "/sugerencias",
      label: "Sugerencias",
      icon: MessageSquarePlus,
      badge: user?.rol === "Administrador" ? newSuggestionsCount : 0,
      badgeClass: "bg-emerald text-white",
    },
  ];

  const shortRoleLabel =
    user?.rol === "Administrador"
      ? "Admin"
      : user?.rol === "Biologo"
      ? "Biólogo/a"
      : user?.rol === "Guardaparque"
      ? "Guarda"
      : formatRoleLabel(user?.rol);

  const firstName = useMemo(() => {
    const parts = (user?.nombre_completo || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "";
    if (/^(dr|dra|ing|sr|sra)\.?$/i.test(parts[0]) && parts.length > 1) {
      return parts[1];
    }
    return parts[0];
  }, [user?.nombre_completo]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="h-[100dvh] overflow-hidden flex bg-surface">
      {/* Fondo oscuro del drawer móvil: al tocar fuera se cierra */}
      <div
        onClick={() => setMobileNavOpen(false)}
        aria-hidden="true"
        className={`lg:hidden fixed inset-0 z-[60] bg-slate-900/45 backdrop-blur-[2px] transition-opacity duration-300 ease-out ${
          mobileNavOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      />

      {/* Sidebar anclado a izquierda/arriba/abajo con borde derecho curvo y acento esmeralda (drawer en móvil) */}
      <aside
        className={`${
          expanded ? "w-[17rem] lg:w-64" : "w-[74px]"
        } fixed lg:relative inset-y-0 left-0 h-[100dvh] rounded-r-3xl bg-surface-card border-r-[1.5px] border-emerald/45 shadow-[6px_0_24px_-10px_rgba(6,95,70,0.16)] flex flex-col shrink-0 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] z-[70] lg:z-30 ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0`}
      >
        {/* Cerrar drawer en móvil */}
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Cerrar menú"
          className="lg:hidden absolute top-4 right-3 w-8 h-8 rounded-full bg-surface border border-border-subtle text-on-surface-muted hover:text-on-surface flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Botón circular verde EcoVision en el borde derecho, a la altura de Mapa Ecológico (solo escritorio) */}
        <button
          type="button"
          onClick={() => setSidebarOpen((o) => !o)}
          title={sidebarOpen ? "Plegar menú" : "Desplegar menú"}
          aria-label={sidebarOpen ? "Plegar menú" : "Desplegar menú"}
          className="hidden lg:flex absolute -right-4 top-[74px] w-8 h-8 rounded-full bg-[#ECFDF5] border-[1.5px] border-[#065F46] text-[#065F46] shadow-md hover:bg-[#D1FAE5] hover:scale-105 hover:shadow-[0_0_14px_rgba(16,185,129,0.4)] items-center justify-center transition-all z-40 cursor-pointer"
        >
          {sidebarOpen ? (
            <ChevronLeft className="w-4 h-4 stroke-[2.25]" />
          ) : (
            <ChevronRight className="w-4 h-4 stroke-[2.25]" />
          )}
        </button>

        <div
          className={`h-16 flex items-center shrink-0 ${
            expanded ? "px-4" : "justify-center px-2"
          }`}
        >
          <EcoVisionLogo
            size={expanded ? 34 : 30}
            showWordmark={expanded}
            subtitle={expanded ? "Monitoreo Biótico IoT" : null}
          />
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={Boolean(item.end)}
                title={!expanded ? item.label : undefined}
                className={({ isActive }) =>
                  `group relative flex items-center ${
                    expanded ? "justify-between px-3.5" : "justify-center px-2"
                  } py-2.5 rounded-xl text-sm transition ${
                    isActive
                      ? "bg-mint-soft text-primary font-semibold ring-1 ring-emerald/25 shadow-xs"
                      : "text-on-surface-muted hover:bg-surface hover:text-on-surface font-medium"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && expanded && (
                      <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-emerald" />
                    )}
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 transition-transform ${isActive ? "scale-105 text-primary" : "group-hover:scale-105"}`} />
                      {expanded && <span className="truncate">{item.label}</span>}
                    </span>
                    {item.badge > 0 && expanded && (
                      <span
                        className={`px-2 py-0.5 text-[11px] font-mono font-bold rounded-full shrink-0 ${
                          item.badgeClass || "bg-critical text-white"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                    {item.badge > 0 && !expanded && (
                      <span
                        className={`absolute top-0.5 right-1.5 min-w-[18px] px-1 py-0.2 text-[10px] leading-tight font-mono font-bold text-center rounded-full ${
                          item.badgeClass || "bg-critical text-white"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Estado Node-RED / MQTT + Perfil fijos en la parte inferior */}
        <div className="shrink-0 px-3 pb-3 pt-2.5 space-y-2.5 bg-surface-card rounded-br-3xl relative">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-3 right-3 h-[1.5px] bg-gradient-to-r from-emerald/25 via-emerald/55 to-emerald/25 rounded-full"
          />
          {expanded ? (
            <div
              className={`px-3 py-2.5 rounded-lg border ${
                busStatus.bus_estado === "ACTIVO"
                  ? "bg-mint-soft/70 border-emerald/30"
                  : "bg-critical-container border-critical/30"
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    busStatus.bus_estado === "ACTIVO" ? "bg-emerald animate-pulse" : "bg-critical"
                  }`}
                />
                <span
                  className={`text-[11px] font-mono font-semibold ${
                    busStatus.bus_estado === "ACTIVO" ? "text-primary" : "text-critical"
                  }`}
                >
                  Node-RED / MQTT: {busStatus.bus_estado}
                </span>
              </div>
              <p className="text-[11px] font-mono text-on-surface-muted mt-1 pl-4">
                Tramas: {busStatus.total_ingested || 0}
              </p>
            </div>
          ) : (
            <div
              title={`Node-RED / MQTT: ${busStatus.bus_estado} · Tramas: ${busStatus.total_ingested || 0}`}
              className={`mx-auto w-10 h-10 rounded-lg border flex items-center justify-center ${
                busStatus.bus_estado === "ACTIVO"
                  ? "bg-mint-soft/70 border-emerald/30"
                  : "bg-critical-container border-critical/30"
              }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  busStatus.bus_estado === "ACTIVO" ? "bg-emerald animate-pulse" : "bg-critical"
                }`}
              />
            </div>
          )}

          <div
            className={`flex items-center ${
              expanded ? "justify-between gap-2 px-1" : "flex-col gap-2"
            } py-1`}
          >
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              title="Ver mi perfil"
              className={`flex items-center gap-2.5 min-w-0 rounded-xl hover:bg-surface transition cursor-pointer ${
                expanded ? "flex-1 p-1.5 text-left" : "p-0.5 justify-center"
              }`}
            >
              <UserAvatar
                nombre={user?.nombre_completo}
                correo={user?.correo}
                rol={user?.rol}
                size="sm"
                className="ring-2 ring-emerald-100"
              />
              {expanded && (
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-on-surface truncate">{user?.nombre_completo}</p>
                  <p
                    title={`${formatRoleLabel(user?.rol)}${user?.codigo_usuario ? ` · ${user.codigo_usuario}` : ""}`}
                    className="text-[11px] text-primary font-medium flex items-center gap-1 whitespace-nowrap"
                  >
                    <span>{shortRoleLabel}</span>
                    {user?.codigo_usuario && (
                      <span className="font-mono text-[10px] text-on-surface-muted">· {user.codigo_usuario}</span>
                    )}
                  </p>
                </div>
              )}
            </button>
            <button
              onClick={handleLogout}
              title="Cerrar sesión"
              className="p-2 rounded-lg text-on-surface-muted hover:text-critical hover:bg-critical-container/60 transition shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 h-[100dvh] overflow-hidden">
        {/* Barra superior móvil/tablet: se oculta suavemente al bajar y reaparece al subir */}
        <div
          className={`lg:hidden px-3 sm:px-5 shrink-0 z-20 overflow-hidden transition-all duration-300 ease-in-out ${
            mobileHeaderHidden
              ? "max-h-0 pt-0 opacity-0 -translate-y-2 pointer-events-none"
              : "max-h-20 pt-3 opacity-100 translate-y-0"
          }`}
        >
          <div className="h-14 bg-surface-card/95 backdrop-blur-md border border-border-subtle rounded-2xl shadow-sm px-2.5 sm:px-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Abrir menú"
                className="w-10 h-10 rounded-xl bg-mint-soft text-primary border border-emerald/25 flex items-center justify-center shrink-0 cursor-pointer active:scale-95"
              >
                <Menu className="w-5 h-5" />
              </button>
              <EcoVisionLogo size={28} showWordmark subtitle={null} />
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <NavLink
                to="/alertas"
                aria-label="Alertas"
                className="relative w-10 h-10 rounded-xl text-on-surface-muted hover:text-on-surface hover:bg-surface flex items-center justify-center"
              >
                <Bell className="w-5 h-5" />
                {openAlertsCount > 0 && (
                  <span className="absolute top-1 right-0.5 min-w-[18px] px-1 text-[10px] leading-[16px] font-mono font-bold text-center rounded-full bg-critical text-white">
                    {openAlertsCount > 99 ? "99+" : openAlertsCount}
                  </span>
                )}
              </NavLink>
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                aria-label="Ver mi perfil"
                className="p-1 rounded-xl hover:bg-surface cursor-pointer"
              >
                <UserAvatar
                  nombre={user?.nombre_completo}
                  correo={user?.correo}
                  rol={user?.rol}
                  size="sm"
                  className="ring-2 ring-emerald-100"
                />
              </button>
            </div>
          </div>
        </div>

        {/* Topbar flotante redondeado: visible únicamente en Mapa Ecológico */}
        {isMapaPage && (
        <div className="px-3 sm:px-5 lg:px-6 pt-3 lg:pt-4 pb-2 shrink-0 z-20">
          <header className="min-h-14 py-2 bg-surface-card/95 backdrop-blur-md border border-border-subtle rounded-2xl shadow-sm px-3 sm:px-5 flex items-center justify-between gap-3">
            <div className="hidden md:flex items-center gap-3">
              <h2 className="font-display font-bold text-base text-on-surface tracking-tight">
                Bienvenido {formatRoleLabel(user?.rol)} <span className="text-primary">{firstName}</span>
              </h2>
              {busStatus.bus_estado === "ACTIVO" && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-mint-soft text-primary border border-emerald/25">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald animate-pulse" />
                  Telemetría activa
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 sm:gap-3 ml-auto w-full md:w-auto justify-between md:justify-end min-w-0">
            {/* Selector Global de 32 Departamentos + Bogotá D.C. */}
            <div ref={deptoRef} className="relative min-w-0">
              <button
                onClick={() => setDeptoOpen((o) => !o)}
                className="flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-lg border border-border-subtle bg-surface hover:bg-slate-100 transition max-w-full"
              >
                <MapPin className="w-4 h-4 text-primary" />
                <span className="text-xs font-medium text-on-surface-muted hidden sm:inline">Departamento:</span>
                <span className="text-xs font-semibold text-on-surface truncate">
                  {selectedDepto ? selectedDepto.nombre : "Cargando..."}
                </span>
                {selectedDepto && (
                  <span
                    className={`hidden min-[400px]:inline text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                      selectedDepto.activo ? "bg-mint-soft text-primary" : "bg-inactive-container text-inactive"
                    }`}
                  >
                    {selectedDepto.activo ? "Activo" : "Próximamente"}
                  </span>
                )}
                <ChevronDown className="w-4 h-4 text-on-surface-muted" />
              </button>

              {deptoOpen && (
                <div className="absolute left-0 md:left-auto md:right-0 mt-2 w-[min(18rem,calc(100vw-2rem))] bg-white rounded-xl shadow-xl border border-border-subtle z-50 overflow-hidden">
                  <div className="p-2.5 border-b border-border-subtle flex items-center gap-2">
                    <Search className="w-4 h-4 text-on-surface-muted" />
                    <input
                      type="text"
                      placeholder="Buscar departamento (33)..."
                      value={deptoSearch}
                      onChange={(e) => setDeptoSearch(e.target.value)}
                      className="w-full text-xs focus:outline-none"
                    />
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {filteredDeptos.map((d) => (
                      <button
                        key={d.id_departamento}
                        onClick={() => {
                          setSelectedDepto(d);
                          setDeptoOpen(false);
                          setDeptoSearch("");
                        }}
                        className={`w-full px-3.5 py-2 flex items-center justify-between text-left text-xs hover:bg-surface ${
                          selectedDepto?.id_departamento === d.id_departamento ? "bg-mint-soft font-semibold" : ""
                        }`}
                      >
                        <span className="text-on-surface">
                          {d.nombre} <span className="font-mono text-[10px] text-on-surface-muted">({d.codigo_dane})</span>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            d.activo ? "bg-mint-soft text-primary" : "bg-inactive-container text-inactive"
                          }`}
                        >
                          {d.activo ? "Activo" : "Próximamente"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {user?.rol === "Administrador" && (
              <button
                onClick={() => setSimOpen(true)}
                title="Simulador IoT"
                className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl bg-gradient-to-r from-primary to-emerald text-white text-xs font-semibold hover:brightness-105 shadow-sm transition cursor-pointer shrink-0"
              >
                <Zap className="w-4 h-4" /> <span className="hidden sm:inline">Simulador IoT</span>
              </button>
            )}
            </div>
          </header>
        </div>
        )}

        <main
          ref={mainRef}
          onScroll={handleMainScroll}
          className={`flex-1 overflow-y-auto overflow-x-hidden scroll-smooth px-3 sm:px-5 lg:px-6 pb-6 lg:pb-7 ${
            isMapaPage ? "pt-3" : "pt-4 lg:pt-6"
          }`}
        >
          <div key={location.pathname} className="eco-page-enter">
            <Outlet />
          </div>
        </main>
      </div>

      <SimulatorDrawer open={simOpen} onClose={() => setSimOpen(false)} />
      <ProfileModal
        profile={profileOpen ? user : null}
        editable
        onClose={() => setProfileOpen(false)}
        footerAction={
          <button
            type="button"
            onClick={() => {
              setProfileOpen(false);
              navigate("/admin");
            }}
            className="w-full py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-emerald-hover transition cursor-pointer"
          >
            {user?.rol === "Administrador" ? "Ir a Administración y Seguridad" : "Ir a Mi Perfil y Seguridad"}
          </button>
        }
      />
      <ToastContainer />
    </div>
  );
}
