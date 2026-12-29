const API_BASE = import.meta.env.VITE_API_URL || "";

export function getToken() {
  return sessionStorage.getItem("ecovision_token");
}

export function setToken(token) {
  // Usar sessionStorage permite tener sesiones independientes por pestaña (ej. Admin en una y Guardaparque en otra)
  localStorage.removeItem("ecovision_token");
  if (token) sessionStorage.setItem("ecovision_token", token);
  else sessionStorage.removeItem("ecovision_token");
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const headers = {
    ...(options.body && !(options.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    body: options.body && typeof options.body === "object" && !(options.body instanceof FormData)
      ? JSON.stringify(options.body)
      : options.body,
  });

  if (res.status === 401) {
    const errData = await res.json().catch(() => ({}));
    if (path.includes("/auth/login")) {
      throw new Error(errData.detail || "Correo electrónico o contraseña incorrectos");
    }
    setToken(null);
    if (!window.location.pathname.startsWith("/login")) {
      window.location.href = "/login";
    }
    throw new Error(errData.detail || "Sesión expirada o no autorizada");
  }

  if (options.rawResponse) {
    if (!res.ok) throw new Error(`Error HTTP ${res.status}`);
    return res;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail.map((d) => d.msg).join(" | ")
      : data.detail || `Error HTTP ${res.status}`;
    const err = new Error(detail);
    err.status = res.status;
    throw err;
  }
  return data;
}

export function buildWsUrl() {
  if (import.meta.env.VITE_WS_URL) return import.meta.env.VITE_WS_URL;
  if (API_BASE && /^https?:\/\//i.test(API_BASE)) {
    const clean = API_BASE.replace(/\/+$/, "").replace(/^http/i, "ws");
    return `${clean}/ws/live`;
  }
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}/ws/live`;
}
