import React, { createContext, useContext, useEffect, useState } from "react";
import { apiRequest, getToken, setToken } from "../api/client";
import { setStoredAvatar, setStoredCover, setStoredCoverPosition } from "../utils/profileStorage";

const AuthContext = createContext(null);

function syncUserMediaToCache(u) {
  if (!u?.correo) return;
  if ("avatar_base64" in u) setStoredAvatar(u.correo, u.avatar_base64 || null);
  if ("portada_base64" in u) setStoredCover(u.correo, u.portada_base64 || null);
  if (typeof u.portada_pos_y === "number") setStoredCoverPosition(u.correo, u.portada_pos_y);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const tok = getToken();
    if (!tok) {
      setLoading(false);
      return;
    }
    apiRequest("/api/v1/auth/me")
      .then((u) => {
        syncUserMediaToCache(u);
        setUser(u);
      })
      .catch(() => {
        setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const loginSuccess = (data) => {
    setToken(data.access_token);
    syncUserMediaToCache(data.user);
    setUser(data.user);
  };

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, loginSuccess, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
