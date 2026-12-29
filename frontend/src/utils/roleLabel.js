export function formatRoleLabel(rol) {
  if (rol === "Administrador") return "Administrador/a";
  if (rol === "Biologo" || rol === "Biólogo") return "Biólogo/a";
  return rol || "";
}
