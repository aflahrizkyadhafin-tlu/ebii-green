"use client";

import { DEMO_LOGIN_ACCOUNTS, MOCK_USERS } from "@/data/mockUsers";
import type { AppUser } from "@/data/mockUsers";
import { clearRoleFromStorage, setRoleToStorage } from "@/lib/roleAccess";

const USER_STORAGE_KEY = "ebii_user_id";

export interface LoginResult {
  user?: AppUser;
  error?: string;
}

function normalizePhoneNumber(value: string): string {
  return value.replace(/\D/g, "");
}

export function authenticateAccount(phoneNumber: string, password: string): LoginResult {
  const normalizedPhone = normalizePhoneNumber(phoneNumber);
  const credential = DEMO_LOGIN_ACCOUNTS.find(
    (account) => normalizePhoneNumber(account.phoneNumber) === normalizedPhone && account.password === password,
  );
  if (!credential) {
    return { error: "Nomor HP atau password tidak sesuai." };
  }

  const user = MOCK_USERS.find((entry) => entry.id === credential.userId);
  if (!user || (user.role !== "admin" && user.role !== "petambak")) {
    return { error: "Akun ini tidak memiliki akses dashboard." };
  }
  if (user.status !== "Aktif") {
    return { error: "Akun sedang nonaktif. Hubungi admin untuk mengaktifkan akses." };
  }
  return { user };
}

export function startAuthenticatedSession(user: AppUser): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(USER_STORAGE_KEY, user.id);
  setRoleToStorage(user.role);
}

export function getCurrentUserFromStorage(): AppUser | null {
  if (typeof window === "undefined") return null;
  const userId = window.localStorage.getItem(USER_STORAGE_KEY);
  return MOCK_USERS.find((user) => user.id === userId) ?? null;
}

export function clearAuthenticatedSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(USER_STORAGE_KEY);
  clearRoleFromStorage();
}
