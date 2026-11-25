export type UserRole = "admin" | "petambak" | "tamu";

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Admin",
  petambak: "Petambak",
  tamu: "Tamu",
};

export const ROLE_ROUTES: Record<UserRole, string> = {
  admin: "/dashboard",
  petambak: "/dashboard",
  tamu: "/guest",
};

export const PAGE_ACCESS: Record<string, UserRole[]> = {
  "/dashboard": ["admin", "petambak"],
  "/dashboard/sensors": ["admin", "petambak"],
  "/dashboard/graphs": ["admin", "petambak"],
  "/dashboard/water-quality-guide": ["admin", "petambak"],
  "/dashboard/guide": ["petambak"],
  "/dashboard/ai-recommendation": ["admin", "petambak"],
  "/dashboard/ai-prediction": ["admin", "petambak"],
  "/dashboard/ai-forecast": ["admin", "petambak"],
  "/dashboard/ai-baseline": ["admin"],
  "/dashboard/energy": ["admin", "petambak"],
  "/dashboard/ponds": ["admin"],
  "/dashboard/users": ["admin"],
  "/dashboard/settings": ["admin", "petambak"],
  "/dashboard/devices": ["admin", "petambak"],
  "/dashboard/alerts": ["admin", "petambak"],
  "/dashboard/aerators": ["admin", "petambak"],
  "/dashboard/do": ["admin", "petambak"],
  "/dashboard/logbook": ["admin", "petambak"],
  "/dashboard/costs": ["admin", "petambak"],
  "/dashboard/maintenance": ["admin", "petambak"],
  "/dashboard/ai-evaluation": ["admin", "petambak"],
  "/dashboard/account": ["admin", "petambak"],
  "/guest": ["tamu", "admin", "petambak"],
};

export function canAccess(role: UserRole, path: string): boolean {
  const allowed = PAGE_ACCESS[path];
  if (!allowed) return false;
  return allowed.includes(role);
}

export function getRoleFromStorage(): UserRole | null {
  if (typeof window === "undefined") return null;
  const role = localStorage.getItem("ebii_role");
  if (role === "admin" || role === "petambak" || role === "tamu") return role;
  return null;
}

export function setRoleToStorage(role: UserRole): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("ebii_role", role);
}

export function clearRoleFromStorage(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem("ebii_role");
}
