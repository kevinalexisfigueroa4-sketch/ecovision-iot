import React from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useTerritory } from "../context/TerritoryContext";

export default function ToastContainer() {
  const { toasts, dismissToast } = useTerritory();
  if (!toasts.length) return null;

  return createPortal(
    <div
      style={{ position: "fixed", bottom: "16px", right: "12px", zIndex: 110 }}
      className="flex flex-col gap-2.5 w-[calc(100vw-1.5rem)] max-w-[24rem] pointer-events-none"
    >
      {toasts.map((t) => {
        const borderAccent =
          t.variant === "critical"
            ? "border-l-critical"
            : t.variant === "warning"
            ? "border-l-warning"
            : t.variant === "success"
            ? "border-l-emerald"
            : "border-l-primary";

        const iconWrap =
          t.variant === "critical"
            ? "bg-critical-container text-critical"
            : t.variant === "warning"
            ? "bg-warning-container text-warning"
            : t.variant === "success"
            ? "bg-mint-soft text-emerald"
            : "bg-mint-soft text-primary";

        const Icon =
          t.variant === "critical" || t.variant === "warning"
            ? AlertTriangle
            : t.variant === "success"
            ? CheckCircle2
            : Info;

        return (
          <div
            key={t.id}
            className={`pointer-events-auto eco-toast-in bg-white/95 backdrop-blur-md border border-border-subtle border-l-4 ${borderAccent} rounded-2xl shadow-xl p-3.5 flex items-start gap-3`}
          >
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${iconWrap}`}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-on-surface tracking-tight">{t.title}</p>
              <p className="text-xs text-on-surface-muted mt-0.5 break-words leading-relaxed">{t.message}</p>
            </div>
            <button
              onClick={() => dismissToast(t.id)}
              aria-label="Cerrar notificación"
              className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-surface transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>,
    document.body
  );
}
