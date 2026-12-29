import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Building2, CalendarClock, CheckCircle2, Clock, Eye, EyeOff, KeyRound, Lock, Mail, ShieldAlert } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import EcoVisionLogo from "../components/EcoVisionLogo";
import TermsModal from "../components/TermsModal";

const INPUT_CLASS =
  "w-full h-11 rounded-xl border border-[#CBD5E1] bg-white text-sm text-on-surface placeholder:text-slate-400 " +
  "focus:border-emerald focus:ring-2 focus:ring-emerald/20 focus:outline-none transition " +
  "[&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff] [&:-webkit-autofill]:[-webkit-text-fill-color:#0F172A]";

export default function AuthPage() {
  const { loginSuccess } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login"); // login | register | forgot | reset
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [nombreWordsError, setNombreWordsError] = useState("");
  const [confirmPasswordError, setConfirmPasswordError] = useState(false);
  const [nombreCompleto, setNombreCompleto] = useState("");
  const [rol, setRol] = useState("Biologo");
  const [notaSolicitud, setNotaSolicitud] = useState("");
  const [aceptoTerminos, setAceptoTerminos] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [errorVariant, setErrorVariant] = useState("error"); // error | pending | rejected | rate_limit
  const [registerConfirmation, setRegisterConfirmation] = useState(null);
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const formatColombiaDateTime = (isoUtc) => {
    if (!isoUtc) return "";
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
  };

  const switchMode = (nextMode) => {
    setError("");
    setErrorVariant("error");
    setInfo("");
    setRegisterConfirmation(null);
    setCorreo("");
    setPassword("");
    setConfirmPassword("");
    setNombreCompleto("");
    setNotaSolicitud("");
    setAceptoTerminos(false);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setPasswordError("");
    setNombreWordsError("");
    setConfirmPasswordError(false);
    setMode(nextMode);
  };

  const emailHasUppercase = /[A-ZÁÉÍÓÚÜÑ]/.test(correo);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    if (emailHasUppercase) {
      setError("El correo electrónico debe estar en minúsculas.");
      return;
    }
    setBusy(true);
    try {
      const data = await apiRequest("/api/v1/auth/login", {
        method: "POST",
        body: { correo, password },
      });
      loginSuccess(data);
      navigate("/mapa");
    } catch (err) {
      if (err.status === 403) {
        const msg = err.message || "";
        if (msg.toLowerCase().includes("pendiente")) {
          setErrorVariant("pending");
        } else if (msg.toLowerCase().includes("rechazada")) {
          setErrorVariant("rejected");
        } else {
          setErrorVariant("error");
        }
      } else {
        setErrorVariant("error");
      }
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const hasInvalidCapitalization = (value) => {
    const words = value.trim().split(/\s+/).filter(Boolean);
    if (!words.length) return false;
    return words.some((word) => !/^\p{Lu}\p{Ll}*$/u.test(word));
  };

  const nombreCapitalizationError = hasInvalidCapitalization(nombreCompleto);
  const nombreRepeatedError = /([a-zA-ZáéíóúÁÉÍÓÚüÜñÑ])\1{3,}/i.test(nombreCompleto);
  const nombreHasError = nombreCapitalizationError || nombreRepeatedError || Boolean(nombreWordsError);

  const validateNombreWords = (value) => {
    const words = value.trim().split(/\s+/).filter(Boolean);
    if (words.length < 3) {
      return "Debe ingresar al menos un nombre y dos apellidos (mín. 3 palabras).";
    }
    if (words.length > 4) {
      return "Máximo 2 nombres y 2 apellidos (4 palabras).";
    }
    const nombres = words.slice(0, words.length - 2);
    const apellidos = words.slice(words.length - 2);
    if (nombres.some((n) => n.length < 3)) {
      return "Cada nombre debe tener como mínimo 3 caracteres.";
    }
    if (apellidos.some((a) => a.length < 2)) {
      return "Cada apellido debe tener como mínimo 2 caracteres.";
    }
    return "";
  };

  const validatePasswordStrength = (value) => {
    const missing = [];
    if (value.length < 8) missing.push("mín. 8 caracteres");
    if (!/[A-ZÁÉÍÓÚÜÑ]/.test(value)) missing.push("1 mayúscula");
    if (!/\d/.test(value)) missing.push("1 número");
    if (!/[^A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ\s]/.test(value)) missing.push("1 carácter especial");
    if (!missing.length) return "";
    return `Falta: ${missing.join(", ")}.`;
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setPasswordError("");
    setNombreWordsError("");
    setConfirmPasswordError(false);
    const wordsErr = validateNombreWords(nombreCompleto);
    if (wordsErr) {
      setNombreWordsError(wordsErr);
      setError(wordsErr);
      return;
    }
    if (nombreCapitalizationError) {
      setError("Cada nombre debe iniciar con una sola mayúscula y el resto en minúsculas (ej. Juan Pérez).");
      return;
    }
    if (nombreRepeatedError) {
      setError("El nombre no puede tener más de 3 letras iguales seguidas.");
      return;
    }
    if (emailHasUppercase) {
      setError("El correo electrónico debe estar en minúsculas.");
      return;
    }
    const pwdErr = validatePasswordStrength(password);
    if (pwdErr) {
      setPasswordError(pwdErr);
      setError(pwdErr);
      return;
    }
    if (password !== confirmPassword) {
      setConfirmPasswordError(true);
      setError("Las contraseñas no coinciden.");
      return;
    }
    if (!aceptoTerminos) {
      setTermsOpen(true);
      return;
    }
    setBusy(true);
    try {
      const data = await apiRequest("/api/v1/auth/register", {
        method: "POST",
        body: {
          nombre_completo: nombreCompleto,
          correo,
          password,
          rol,
          acepto_terminos: aceptoTerminos,
          nota_solicitud: notaSolicitud.trim() || null,
        },
      });
      if (data.access_token) {
        loginSuccess(data);
        navigate("/mapa");
      } else {
        setRegisterConfirmation({
          nombre_completo: nombreCompleto.trim(),
          correo: correo.trim(),
          rol,
          fecha_solicitud: data.fecha_solicitud || new Date().toISOString(),
          message:
            data.message ||
            "Tu solicitud fue registrada. Un administrador revisará tu perfil y asignará tu zona antes de activar el acceso.",
        });
        setMode("registered");
      }
    } catch (err) {
      setErrorVariant(err.status === 429 ? "rate_limit" : "error");
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const data = await apiRequest("/api/v1/auth/forgot-password", {
        method: "POST",
        body: { correo },
      });
      setResetToken(data.reset_token);
      setInfo(`Token temporal generado (15 min): ${data.reset_token}`);
      setMode("reset");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      await apiRequest("/api/v1/auth/reset-password", {
        method: "POST",
        body: { token: resetToken, nueva_password: newPassword },
      });
      setInfo("Contraseña restablecida correctamente. Ya puede iniciar sesión.");
      setMode("login");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const isRegister = mode === "register";

  return (
    <div
      className="min-h-screen lg:h-screen lg:overflow-hidden grid grid-cols-1 lg:grid-cols-[60%_40%] bg-[#F8FAFC] relative"
      style={{
        backgroundImage: "radial-gradient(#CBD5E1 1px, transparent 1px)",
        backgroundSize: "22px 22px",
      }}
    >
      {/* Definición de clipPath orgánico para escritorio (borde derecho) y móvil (borde inferior) */}
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <clipPath id="ecovision-wave-clip" clipPathUnits="objectBoundingBox">
            <path d="M 0,0 L 0.965,0 C 1.005,0.22 0.915,0.42 0.965,0.62 C 1.005,0.78 0.935,0.90 0.96,1 L 0,1 Z" />
          </clipPath>
          <clipPath id="ecovision-wave-clip-mobile" clipPathUnits="objectBoundingBox">
            <path d="M 0,0 L 1,0 L 1,0.88 C 0.78,0.98 0.56,0.82 0.32,0.93 C 0.16,1 0.06,0.94 0,0.90 Z" />
          </clipPath>
        </defs>
      </svg>

      {/* PANEL SUPERIOR MÓVIL / TABLET: Versión compacta del panel verde atmosférico con onda inferior */}
      <div className="lg:hidden relative">
        <div
          className="pointer-events-none absolute inset-0 translate-y-2 bg-[#10B981]/25"
          style={{ clipPath: "url(#ecovision-wave-clip-mobile)" }}
        />
        <div
          className="relative overflow-hidden bg-gradient-to-br from-[#022C22] via-[#043D30] to-[#064E3B] text-white px-6 pt-7 pb-16 sm:px-10 sm:pt-9 sm:pb-20"
          style={{ clipPath: "url(#ecovision-wave-clip-mobile)" }}
        >
          <div
            className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-[0.22] scale-105"
            style={{
              backgroundImage:
                "url('https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=1200&q=80')",
            }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(circle at 20% 20%, rgba(16,185,129,0.25) 0%, rgba(2,44,34,0.58) 55%, rgba(2,44,34,0.92) 100%)",
            }}
          />
          <svg
            className="pointer-events-none absolute inset-0 w-full h-full"
            viewBox="0 0 600 320"
            fill="none"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <g stroke="#A7F3D0" strokeOpacity="0.12" strokeWidth="1.2">
              <path d="M-40 70 C 120 35, 240 130, 420 90 C 520 65, 560 120, 640 95" />
              <path d="M-40 155 C 130 115, 260 205, 440 165 C 535 140, 575 190, 640 170" />
              <path d="M-30 240 C 140 200, 270 280, 460 235 C 545 215, 585 260, 640 245" />
            </g>
            <g stroke="#34D399" strokeOpacity="0.3" strokeWidth="1.2" strokeDasharray="4 6">
              <line x1="430" y1="68" x2="530" y2="145" />
              <line x1="530" y1="145" x2="465" y2="230" />
            </g>
            {[
              { cx: 430, cy: 68 },
              { cx: 530, cy: 145 },
              { cx: 465, cy: 230 },
            ].map((pt, i) => (
              <g key={i}>
                <circle cx={pt.cx} cy={pt.cy} r="11" fill="#34D399" fillOpacity="0.16" className="animate-pulse" />
                <circle cx={pt.cx} cy={pt.cy} r="3.5" fill="#34D399" />
                <circle cx={pt.cx} cy={pt.cy} r="1.5" fill="#ECFDF5" />
              </g>
            ))}
          </svg>

          <div className="relative z-10 max-w-md mx-auto space-y-3">
            <EcoVisionLogo size={42} variant="white" />
            <h2 className="font-sans font-bold text-xl sm:text-2xl text-white leading-snug tracking-tight">
              Monitoreo IoT de Biodiversidad y Medio Biótico{" "}
              <span className="text-[#6EE7B7]">en Tiempo Real</span>
            </h2>
            <p className="text-xs sm:text-sm font-medium text-emerald-100/90">
              Cada señal cuenta. Cada especie importa.
            </p>
          </div>
        </div>
      </div>

      {/* PANEL IZQUIERDO: Profundidad atmosférica, dosel tropical, topografía SVG y red IoT */}
      <div className="hidden lg:block relative h-full">
        {/* Halo esmeralda suave detrás del recorte orgánico */}
        <div
          className="pointer-events-none absolute inset-0 translate-x-2.5 bg-[#10B981]/20"
          style={{ clipPath: "url(#ecovision-wave-clip)" }}
        />

        <div
          className="h-full flex flex-col justify-between p-12 pr-20 relative overflow-hidden bg-gradient-to-br from-[#022C22] via-[#043D30] to-[#064E3B] text-white"
          style={{ clipPath: "url(#ecovision-wave-clip)" }}
        >
        {/* Capa 1: Fotografía sutil de bosque de niebla / dosel tropical (22% opacidad) */}
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-[0.22] scale-105"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=1600&q=80')",
          }}
        />

        {/* Capa 2: Mesh / gradiente radial oscuro para contraste impecable */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 20% 20%, rgba(16,185,129,0.22) 0%, rgba(2,44,34,0.55) 55%, rgba(2,44,34,0.92) 100%)",
          }}
        />

        {/* Capa 3: Curvas de nivel topográficas SVG (10% opacidad) + red de nodos IoT */}
        <svg
          className="pointer-events-none absolute inset-0 w-full h-full"
          viewBox="0 0 800 900"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          {/* Curvas de nivel topográficas */}
          <g stroke="#A7F3D0" strokeOpacity="0.11" strokeWidth="1.2">
            <path d="M-80 140 C 120 90, 260 220, 480 170 C 660 130, 740 240, 880 190" />
            <path d="M-60 220 C 140 160, 290 300, 510 245 C 680 205, 760 310, 890 265" />
            <path d="M-90 320 C 130 265, 310 390, 530 330 C 700 285, 770 390, 880 350" />
            <path d="M-70 430 C 150 375, 320 495, 540 440 C 710 395, 780 495, 890 455" />
            <path d="M-80 560 C 160 500, 310 620, 550 560 C 710 520, 790 615, 900 570" />
            <path d="M-60 690 C 170 630, 330 740, 560 680 C 710 640, 780 730, 890 690" />
            <ellipse cx="620" cy="210" rx="145" ry="72" />
            <ellipse cx="620" cy="210" rx="95" ry="44" />
            <ellipse cx="170" cy="640" rx="160" ry="78" />
            <ellipse cx="170" cy="640" rx="100" ry="46" />
          </g>

          {/* Enlaces de telemetría entre nodos IoT */}
          <g stroke="#34D399" strokeOpacity="0.28" strokeWidth="1.2" strokeDasharray="4 6">
            <line x1="165" y1="215" x2="545" y2="180" />
            <line x1="545" y1="180" x2="650" y2="430" />
            <line x1="165" y1="215" x2="290" y2="590" />
            <line x1="290" y1="590" x2="650" y2="430" />
          </g>

          {/* 4 Nodos IoT luminosos */}
          {[
            { cx: 165, cy: 215 },
            { cx: 545, cy: 180 },
            { cx: 650, cy: 430 },
            { cx: 290, cy: 590 },
          ].map((pt, i) => (
            <g key={i}>
              <circle cx={pt.cx} cy={pt.cy} r="14" fill="#34D399" fillOpacity="0.14" className="animate-pulse" />
              <circle cx={pt.cx} cy={pt.cy} r="4.5" fill="#34D399" />
              <circle cx={pt.cx} cy={pt.cy} r="2" fill="#ECFDF5" />
            </g>
          ))}
        </svg>

        {/* Bloque Superior: Logo EcoVision grande */}
        <div className="relative z-10">
          <EcoVisionLogo size={64} variant="white" />
        </div>

        {/* Bloque Central: Título principal + Eslogan */}
        <div className="relative z-10 space-y-6 max-w-2xl my-auto py-8">
          <h2 className="font-sans font-bold text-4xl xl:text-5xl text-white leading-[1.18] xl:leading-[1.18] tracking-tight">
            Monitoreo IoT de Biodiversidad y Medio Biótico{" "}
            <span className="text-[#6EE7B7]">en Tiempo Real</span>
          </h2>
          <p className="text-xl font-medium text-emerald-100/90 tracking-tight">
            Cada señal cuenta. Cada especie importa.
          </p>
        </div>

        <div />
        </div>
      </div>

      {/* PANEL DERECHO: Transparente sobre el lienzo continuo de puntos + Tarjeta de Login */}
      <div
        className={`flex items-start lg:items-center justify-center overflow-y-auto relative z-10 -mt-10 lg:mt-0 ${
          isRegister ? "px-4 pb-8 pt-0 sm:px-5 lg:p-5" : "px-4 pb-10 pt-0 sm:px-6 lg:p-10"
        }`}
      >
        <div
          className={`w-full max-w-md bg-white rounded-2xl border border-slate-200/80 shadow-xl shadow-slate-200/50 ${
            isRegister ? "p-6 sm:p-7 space-y-4" : "p-6 sm:p-10 space-y-6"
          }`}
        >

          <div>
            <h2 className="font-sans font-bold text-2xl text-on-surface tracking-tight">
              {mode === "login" && "Iniciar Sesión"}
              {mode === "register" && "Crear Cuenta"}
              {mode === "registered" && "Solicitud Enviada"}
              {mode === "forgot" && "Recuperar Contraseña"}
              {mode === "reset" && "Definir Nueva Contraseña"}
            </h2>
            <p className="text-xs text-on-surface-muted mt-1.5">
              {mode === "login" && "Ingresa tus credenciales para acceder a la plataforma"}
              {mode === "register" && "Completa tus datos para solicitar acceso a EcoVision"}
              {mode === "registered" && "Tu cuenta está en cola de revisión administrativa"}
              {mode === "forgot" && "Generaremos un enlace temporal de restablecimiento"}
              {mode === "reset" && "Define una contraseña segura para tu cuenta"}
            </p>
          </div>

          {error && (
            <div
              className={`p-3.5 rounded-xl text-xs font-medium border flex items-start gap-2.5 ${
                errorVariant === "pending"
                  ? "bg-amber-50 text-amber-900 border-amber-300"
                  : errorVariant === "rate_limit"
                  ? "bg-orange-50 text-orange-950 border-orange-300"
                  : "bg-critical-container text-red-900 border-critical/30"
              }`}
            >
              {errorVariant === "pending" ? (
                <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              ) : errorVariant === "rate_limit" ? (
                <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
              ) : errorVariant === "rejected" ? (
                <ShieldAlert className="w-4 h-4 text-critical shrink-0 mt-0.5" />
              ) : null}
              <span>{error}</span>
            </div>
          )}
          {info && (
            <div className="p-3 rounded-xl bg-mint-soft text-primary text-xs font-medium border border-emerald/30 break-all">
              {info}
            </div>
          )}

          {mode === "registered" && registerConfirmation && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-mint-soft/70 border border-emerald/30 p-4 text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-emerald/15 text-primary mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7 text-emerald" />
                </div>
                <h3 className="font-display font-bold text-base text-primary">
                  ¡Solicitud recibida con éxito!
                </h3>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {registerConfirmation.message}
                </p>
              </div>

              <div className="rounded-xl bg-surface border border-border-subtle p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-on-surface-muted">Solicitante:</span>
                  <span className="font-semibold text-on-surface">{registerConfirmation.nombre_completo}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-on-surface-muted">Correo:</span>
                  <span className="font-mono text-on-surface">{registerConfirmation.correo}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-on-surface-muted flex items-center gap-1">
                    <CalendarClock className="w-3.5 h-3.5 text-primary" /> Fecha y hora:
                  </span>
                  <span className="font-mono font-semibold text-primary">
                    {formatColombiaDateTime(registerConfirmation.fecha_solicitud)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-on-surface-muted">Estado actual:</span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-warning-container text-amber-800">
                    Pendiente de aprobación
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => switchMode("login")}
                className="w-full h-11 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-emerald-hover transition cursor-pointer"
              >
                Volver a Iniciar Sesión
              </button>
            </div>
          )}

          {mode === "login" && (
            <form onSubmit={handleLogin} autoComplete="off" className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Correo electrónico</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    name="login_email"
                    autoComplete="off"
                    maxLength={150}
                    required
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    onPaste={(e) => e.preventDefault()}
                    onDrop={(e) => e.preventDefault()}
                    placeholder="usuario@ecovision.co"
                    className={`${INPUT_CLASS} pl-10 pr-3.5 ${
                      emailHasUppercase ? "!border-red-500 focus:!border-red-500 focus:!ring-red-200" : ""
                    }`}
                  />
                </div>
                {emailHasUppercase && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">
                    El correo electrónico debe estar en minúsculas.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Contraseña</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? "text" : "password"}
                    name="login_password"
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onPaste={(e) => e.preventDefault()}
                    onDrop={(e) => e.preventDefault()}
                    placeholder="••••••••"
                    className={`${INPUT_CLASS} pl-10 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    tabIndex={-1}
                    aria-label={showPassword ? "Ocultar contraseña" : "Ver contraseña"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-0.5"
                  >
                    {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-xl bg-[#10B981] hover:bg-[#059669] active:scale-[0.99] text-white text-sm font-semibold shadow-md shadow-emerald/25 transition-all cursor-pointer disabled:opacity-60"
              >
                {busy ? "Autenticando..." : "Iniciar Sesión"}
              </button>

              <div className="flex items-center justify-between text-xs pt-1.5">
                <button
                  type="button"
                  onClick={() => switchMode("forgot")}
                  className="text-on-surface-muted hover:text-primary font-medium transition-colors"
                >
                  ¿Olvidaste tu contraseña?
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("register")}
                  className="text-primary hover:text-emerald-hover font-semibold transition-colors"
                >
                  Crear cuenta nueva
                </button>
              </div>
            </form>
          )}

          {mode === "register" && (
            <form onSubmit={handleRegister} autoComplete="off" className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nombre completo</label>
                  <input
                    type="text"
                    name="register_name"
                    autoComplete="off"
                    maxLength={80}
                    required
                    value={nombreCompleto}
                    onChange={(e) => {
                      setNombreCompleto(e.target.value.replace(/\d/g, ""));
                      if (nombreWordsError) setNombreWordsError("");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        const wordsErr = validateNombreWords(nombreCompleto);
                        if (wordsErr) {
                          e.preventDefault();
                          setNombreWordsError(wordsErr);
                        }
                      }
                    }}
                    placeholder="Ej. Juan Pérez Gómez"
                    className={`${INPUT_CLASS} !h-10 px-3 ${
                      nombreHasError ? "!border-red-500 focus:!border-red-500 focus:!ring-red-200" : ""
                    }`}
                  />
                  {nombreWordsError && (
                    <p className="mt-1 text-[11px] font-medium text-red-600">{nombreWordsError}</p>
                  )}
                  {nombreCapitalizationError && (
                    <p className="mt-1 text-[11px] font-medium text-red-600">
                      Cada nombre debe llevar solo la primera letra en mayúscula.
                    </p>
                  )}
                  {nombreRepeatedError && (
                    <p className="mt-1 text-[11px] font-medium text-red-600">
                      No se permiten más de 3 letras iguales seguidas.
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Rol solicitado</label>
                  <select
                    value={rol}
                    onChange={(e) => setRol(e.target.value)}
                    className={`${INPUT_CLASS} !h-10 px-3`}
                  >
                    <option value="Biologo">Biólogo/a / Investigador/a</option>
                    <option value="Guardaparque">Guardaparque / Operador</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Correo electrónico</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    name="register_email"
                    autoComplete="off"
                    maxLength={150}
                    required
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    placeholder="usuario@ecovision.co"
                    className={`${INPUT_CLASS} !h-10 pl-9 pr-3 ${
                      emailHasUppercase ? "!border-red-500 focus:!border-red-500 focus:!ring-red-200" : ""
                    }`}
                  />
                </div>
                {emailHasUppercase && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">
                    El correo electrónico debe estar en minúsculas.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contraseña{" "}
                  <span className="font-normal text-on-surface-muted">
                    (mín. 8 caracteres, 1 mayúscula, 1 número y 1 carácter especial)
                  </span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? "text" : "password"}
                    name="register_password"
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (passwordError) setPasswordError("");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        const pwdErr = validatePasswordStrength(password);
                        if (pwdErr) {
                          e.preventDefault();
                          setPasswordError(pwdErr);
                        }
                      }
                    }}
                    placeholder="••••••••"
                    className={`${INPUT_CLASS} !h-10 pl-9 pr-9 ${
                      passwordError ? "!border-red-500 focus:!border-red-500 focus:!ring-red-200" : ""
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    tabIndex={-1}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                  >
                    {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>
                {passwordError && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">{passwordError}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Confirmar contraseña</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    name="register_confirm_password"
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (confirmPasswordError) setConfirmPasswordError(false);
                    }}
                    onPaste={(e) => e.preventDefault()}
                    onDrop={(e) => e.preventDefault()}
                    placeholder="••••••••"
                    className={`${INPUT_CLASS} !h-10 pl-9 pr-9 ${
                      confirmPasswordError ? "!border-red-500 focus:!border-red-500 focus:!ring-red-200" : ""
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((s) => !s)}
                    tabIndex={-1}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                  >
                    {showConfirmPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>
                {confirmPasswordError && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">
                    Las contraseñas no coinciden.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Institución / Reserva o Justificación{" "}
                  <span className="font-normal text-on-surface-muted">(opcional)</span>
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    name="register_nota"
                    maxLength={255}
                    value={notaSolicitud}
                    onChange={(e) => setNotaSolicitud(e.target.value)}
                    placeholder="Ej. Parques Nacionales · Reserva La Tatacoa"
                    className={`${INPUT_CLASS} !h-10 pl-9 pr-3`}
                  />
                </div>
              </div>

              {/* Casilla que dispara el modal de lectura obligatoria (HU02 / RF-02) */}
              <div
                onClick={() => !aceptoTerminos && setTermsOpen(true)}
                className="flex items-start gap-2.5 p-2.5 rounded-xl border border-border-subtle bg-surface cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={aceptoTerminos}
                  onChange={(e) => {
                    if (e.target.checked) setTermsOpen(true);
                    else setAceptoTerminos(false);
                  }}
                  className="mt-0.5 rounded text-primary focus:ring-primary"
                />
                <span className="text-xs text-on-surface-muted leading-snug">
                  Acepto los <strong className="text-primary underline">Términos y Condiciones</strong>.
                  {aceptoTerminos && (
                    <span className="inline-flex items-center gap-1 ml-1 text-emerald font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Aceptado
                    </span>
                  )}
                </span>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full h-10 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold shadow-md shadow-emerald/25 transition-all"
              >
                {busy ? "Creando cuenta..." : "Registrarme"}
              </button>
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="w-full text-xs text-primary hover:text-emerald-hover font-medium transition-colors"
              >
                Ya tengo cuenta — Iniciar sesión
              </button>
            </form>
          )}

          {mode === "forgot" && (
            <form onSubmit={handleForgot} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Correo registrado</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    onPaste={(e) => e.preventDefault()}
                    onDrop={(e) => e.preventDefault()}
                    placeholder="usuario@ecovision.co"
                    className={`${INPUT_CLASS} pl-10 pr-3.5 ${
                      emailHasUppercase ? "!border-red-500 focus:!border-red-500 focus:!ring-red-200" : ""
                    }`}
                  />
                </div>
                {emailHasUppercase && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">
                    El correo electrónico debe estar en minúsculas.
                  </p>
                )}
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold shadow-md shadow-emerald/25 transition-all"
              >
                <KeyRound className="w-4 h-4" /> Generar enlace temporal (15 min)
              </button>
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="w-full text-xs text-primary hover:text-emerald-hover font-medium transition-colors"
              >
                Volver al login
              </button>
            </form>
          )}

          {mode === "reset" && (
            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Token de recuperación</label>
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className={`${INPUT_CLASS} px-3.5 font-mono text-xs`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nueva contraseña</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={`${INPUT_CLASS} px-3.5`}
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold shadow-md shadow-emerald/25 transition-all"
              >
                Guardar nueva contraseña
              </button>
            </form>
          )}
        </div>
      </div>

      <TermsModal
        open={termsOpen}
        onClose={() => setTermsOpen(false)}
        onAccept={() => setAceptoTerminos(true)}
      />
    </div>
  );
}
