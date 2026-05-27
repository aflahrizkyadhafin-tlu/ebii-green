"use client";

import { useSyncExternalStore } from "react";
import { PONDS } from "@/data/mockSensors";
import type { PondInfo } from "@/data/mockSensors";
import type { UserRole } from "@/lib/roleAccess";

export interface ManagedPond extends PondInfo {
  monitoringEnabled: boolean;
  createdAt: string;
}

const STORAGE_KEY = "ebii_managed_ponds";
const CHANGE_EVENT = "ebii:ponds-changed";
export const PETAMBAK_DEMO_USER_ID = "user-002";

export const DEFAULT_MANAGED_PONDS: ManagedPond[] = PONDS.map((pond, index) => ({
  ...pond,
  monitoringEnabled: true,
  createdAt: `2026-01-0${index + 1}`,
}));

let cachedRaw: string | null = null;
let cachedPonds = DEFAULT_MANAGED_PONDS;

function parsePonds(raw: string | null): ManagedPond[] {
  if (!raw) return DEFAULT_MANAGED_PONDS;
  try {
    const ponds = JSON.parse(raw) as ManagedPond[];
    return Array.isArray(ponds) ? ponds : DEFAULT_MANAGED_PONDS;
  } catch {
    return DEFAULT_MANAGED_PONDS;
  }
}

function getSnapshot(): ManagedPond[] {
  if (typeof window === "undefined") return DEFAULT_MANAGED_PONDS;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedPonds = parsePonds(raw);
  }
  return cachedPonds;
}

function subscribe(onStoreChange: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) onStoreChange();
  };
  const handleChange = () => onStoreChange();
  window.addEventListener("storage", handleStorage);
  window.addEventListener(CHANGE_EVENT, handleChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(CHANGE_EVENT, handleChange);
  };
}

function persistPonds(ponds: ManagedPond[]): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ponds));
  cachedRaw = null;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useManagedPonds(): ManagedPond[] {
  return useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_MANAGED_PONDS);
}

export function getMonitoringPonds(ponds: ManagedPond[], role: UserRole, userId = PETAMBAK_DEMO_USER_ID): ManagedPond[] {
  const activePonds = ponds.filter((pond) => pond.monitoringEnabled);
  return role === "admin"
    ? activePonds
    : activePonds.filter((pond) => pond.userId === userId);
}

export function getEditableThresholdPonds(ponds: ManagedPond[], role: UserRole, userId = PETAMBAK_DEMO_USER_ID): ManagedPond[] {
  return role === "admin"
    ? ponds
    : ponds.filter((pond) => pond.userId === userId);
}

export function addManagedPond(input: Omit<ManagedPond, "id" | "createdAt">): void {
  const id = `pond-${Date.now()}`;
  persistPonds([...getSnapshot(), { ...input, id, createdAt: new Date().toISOString().slice(0, 10) }]);
}

export function updateManagedPond(id: string, changes: Omit<ManagedPond, "id" | "createdAt">): void {
  persistPonds(getSnapshot().map((pond) => pond.id === id ? { ...pond, ...changes } : pond));
}

export function togglePondMonitoring(id: string): void {
  persistPonds(getSnapshot().map((pond) => (
    pond.id === id ? { ...pond, monitoringEnabled: !pond.monitoringEnabled } : pond
  )));
}

export function deleteManagedPond(id: string): void {
  persistPonds(getSnapshot().filter((pond) => pond.id !== id));
}
