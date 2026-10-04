"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { Snapshot } from "./operations-types";
type Result = { id?: string; apiKey?: string; [key: string]: unknown };
const Context = createContext<{
  data: Snapshot | null;
  error: string;
  loading: boolean;
  refresh: () => Promise<void>;
  execute: (input: Record<string, unknown>) => Promise<Result>;
} | null>(null);
export function OperationsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [data, setData] = useState<Snapshot | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/operations", {
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Gagal memuat data.");
      setData(body);
      setError("");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Koneksi gagal.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const task = setTimeout(() => void refresh(), 0);
    const interval = setInterval(() => void refresh(), 15000);
    return () => {
      clearTimeout(task);
      clearInterval(interval);
    };
  }, [refresh]);
  const execute = useCallback(
    async (input: Record<string, unknown>): Promise<Result> => {
      const response = await fetch("/api/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(30000),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Gagal menyimpan data.");
      setData(body.snapshot);
      setError("");
      return body.result;
    },
    [],
  );
  return (
    <Context.Provider value={{ data, error, loading, refresh, execute }}>
      {children}
    </Context.Provider>
  );
}
export function useOperations() {
  const value = useContext(Context);
  if (!value) throw new Error("OperationsProvider diperlukan.");
  return value;
}
