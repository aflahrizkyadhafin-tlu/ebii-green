"use client";

import type { AppUser } from "@/data/mockUsers";
import { clearRoleFromStorage, setRoleToStorage } from "@/lib/roleAccess";

const USER_STORAGE_KEY = "ebii_user_id";

export interface LoginResult {
  user?: AppUser;
  error?: string;
}

export async function authenticateAccount(
  phoneNumber: string,
  password: string,
): Promise<LoginResult> {
  try {
    const response = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phoneNumber, password }),
    });
    const result = await response.json();
    return response.ok ? { user: result.user } : { error: result.error };
  } catch {
    return { error: "Tidak dapat terhubung ke server. Silakan coba lagi." };
  }
}

export function startAuthenticatedSession(user: AppUser): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(USER_STORAGE_KEY, user.id);
  window.localStorage.setItem("ebii_user", JSON.stringify(user));
  setRoleToStorage(user.role);
}

export function getCurrentUserFromStorage(): AppUser | null {
  if (typeof window === "undefined") return null;
  const userId = window.localStorage.getItem(USER_STORAGE_KEY);
  try {
    const cached = JSON.parse(
      window.localStorage.getItem("ebii_user") || "null",
    );
    if (cached?.id === userId) return cached;
  } catch {}
  return null;
}

export async function clearAuthenticatedSession(): Promise<void> {
  if (typeof window === "undefined") return;
  const response = await fetch("/api/auth", { method: "DELETE" });
  if (!response.ok) throw new Error("Gagal mengakhiri sesi. Coba lagi.");
  window.localStorage.removeItem(USER_STORAGE_KEY);
  window.localStorage.removeItem("ebii_user");
  clearRoleFromStorage();
}
