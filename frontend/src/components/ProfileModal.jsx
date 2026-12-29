import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import ProfileCard from "./ProfileCard";

export default function ProfileModal({
  profile,
  editable = false,
  onClose,
  footerAction = null,
}) {
  useEffect(() => {
    if (!profile) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [profile, onClose]);

  if (!profile) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-slate-900/55 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="w-full max-w-sm my-auto">
        <ProfileCard
          profile={profile}
          editable={editable}
          onClose={onClose}
          footerAction={footerAction}
          compact
        />
      </div>
    </div>,
    document.body
  );
}
