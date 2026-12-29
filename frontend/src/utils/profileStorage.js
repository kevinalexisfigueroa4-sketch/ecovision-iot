const AVATAR_PREFIX = "ecovision_avatar_";
const COVER_PREFIX = "ecovision_cover_";

export function getStoredAvatar(correo) {
  if (!correo) return null;
  try {
    return localStorage.getItem(`${AVATAR_PREFIX}${correo}`);
  } catch {
    return null;
  }
}

export function setStoredAvatar(correo, dataUrl) {
  if (!correo) return;
  try {
    if (dataUrl) {
      localStorage.setItem(`${AVATAR_PREFIX}${correo}`, dataUrl);
    } else {
      localStorage.removeItem(`${AVATAR_PREFIX}${correo}`);
    }
    window.dispatchEvent(new CustomEvent("ecovision-avatar-updated", { detail: { correo } }));
  } catch {
    // Ignorar errores de cuota de almacenamiento
  }
}

export function getStoredCover(correo) {
  if (!correo) return null;
  try {
    return localStorage.getItem(`${COVER_PREFIX}${correo}`);
  } catch {
    return null;
  }
}

export function setStoredCover(correo, dataUrl) {
  if (!correo) return;
  try {
    if (dataUrl) {
      localStorage.setItem(`${COVER_PREFIX}${correo}`, dataUrl);
    } else {
      localStorage.removeItem(`${COVER_PREFIX}${correo}`);
    }
    window.dispatchEvent(new CustomEvent("ecovision-cover-updated", { detail: { correo } }));
  } catch {
    // Ignorar errores de cuota de almacenamiento
  }
}

export function resizeImageToDataUrl(file, maxSize = 256) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Archivo de imagen no válido."));
      img.onload = () => {
        const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, w, h);
        const webp = canvas.toDataURL("image/webp", 0.94);
        resolve(webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.93));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function getInitials(nombreCompleto) {
  const parts = (nombreCompleto || "")
    .trim()
    .split(/\s+/)
    .filter((p) => p && !/^(dr|dra|ing|sr|sra)\.?$/i.test(p));
  if (!parts.length) return "EV";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function getStoredCoverPosition(correo) {
  if (!correo) return 50;
  try {
    const raw = localStorage.getItem(`ecovision_cover_pos_${correo.toLowerCase()}`);
    if (raw === null) return 50;
    const val = Number(raw);
    return Number.isFinite(val) ? Math.max(0, Math.min(100, val)) : 50;
  } catch {
    return 50;
  }
}

export function setStoredCoverPosition(correo, posY) {
  if (!correo) return;
  const num = Number(posY);
  const clamped = Number.isFinite(num) ? Math.max(0, Math.min(100, Math.round(num))) : 50;
  try {
    localStorage.setItem(`ecovision_cover_pos_${correo.toLowerCase()}`, String(clamped));
  } catch {
    // ignorar si storage está lleno
  }
  window.dispatchEvent(new CustomEvent("ecovision-cover-updated", { detail: { correo } }));
}

export function getRoleProfileMeta(rol) {
  if (rol === "Administrador") {
    return {
      sky: "#A7F3D0",
      sun: "#34D399",
      hillBack: "#10B981",
      hillFront: "#065F46",
      avatarBg: "#065F46",
      avatarAccent: "#A7F3D0",
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
      subtitle: "Control total de nodos IoT, usuarios RBAC, auditoría y simulador",
      permissions: [
        "Gestión de usuarios y roles",
        "Control de simulador IoT",
        "CRUD dispositivos y sensores",
        "Auditoría y KPIs ejecutivos",
      ],
    };
  }
  if (rol === "Biologo" || rol === "Biólogo") {
    return {
      sky: "#BAE6FD",
      sun: "#38BDF8",
      hillBack: "#14B8A6",
      hillFront: "#0F766E",
      avatarBg: "#0F766E",
      avatarAccent: "#99F6E4",
      badgeClass: "bg-teal-50 text-teal-800 border-teal-200",
      subtitle: "Análisis biótico, validación de anomalías IA y exportación científica",
      permissions: [
        "Validación de anomalías IA",
        "Exportación de datos CSV",
        "Monitoreo de sensores y mapa",
        "Gestión de alertas ecológicas",
      ],
    };
  }
  return {
    sky: "#D9F99D",
    sun: "#84CC16",
    hillBack: "#22C55E",
    hillFront: "#15803D",
    avatarBg: "#15803D",
    avatarAccent: "#DCFCE7",
    badgeClass: "bg-lime-50 text-lime-800 border-lime-200",
    subtitle: "Vigilancia territorial en campo y atención de alertas en tiempo real",
    permissions: [
      "Monitoreo del mapa ecológico",
      "Consulta de dispositivos IoT",
      "Seguimiento de alertas activas",
      "Lectura de telemetría en vivo",
    ],
  };
}
