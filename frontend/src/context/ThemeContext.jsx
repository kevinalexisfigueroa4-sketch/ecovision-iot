import React, { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";

const USER_THEME_PREFIX = "ecovision_theme_";
const ACTIVE_THEME_KEY = "ecovision_active_theme";
const ThemeContext = createContext(null);

function readUserTheme(correo) {
  if (!correo) return "light";
  try {
    return localStorage.getItem(`${USER_THEME_PREFIX}${correo}`) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function ThemeProvider({ children }) {
  const { user } = useAuth();
  const [theme, setTheme] = useState("light");

  // Sincronizar tema según el usuario autenticado (en login/registro siempre claro)
  useEffect(() => {
    const root = document.documentElement;
    if (!user?.correo) {
      setTheme("light");
      root.classList.remove("dark");
      try {
        localStorage.removeItem(ACTIVE_THEME_KEY);
      } catch {
        // Ignorar errores de almacenamiento
      }
      return;
    }

    const saved = readUserTheme(user.correo);
    setTheme(saved);
    if (saved === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(ACTIVE_THEME_KEY, saved);
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [user?.correo]);

  const applyUserTheme = (nextTheme) => {
    if (!user?.correo) return;
    const normalized = nextTheme === "dark" ? "dark" : "light";
    setTheme(normalized);
    const root = document.documentElement;
    if (normalized === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(`${USER_THEME_PREFIX}${user.correo}`, normalized);
      localStorage.setItem(ACTIVE_THEME_KEY, normalized);
    } catch {
      // Ignorar errores de almacenamiento
    }
  };

  const toggleTheme = () => applyUserTheme(theme === "dark" ? "light" : "dark");

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: Boolean(user?.correo) && theme === "dark",
        setTheme: applyUserTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
