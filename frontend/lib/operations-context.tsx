"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Snapshot } from "./operations-types";
type Result = { id?: string; apiKey?: string; [key: string]: unknown };
export function visibleSnapshot(snapshot: Snapshot): Snapshot {
  const removed = ["do", "alkali", "acid"];
  const removedAlarms = new Set(snapshot.alarms.filter((alarm) => removed.includes(alarm.code)).map((alarm) => alarm.id));
  return { ...snapshot,
    alarms: snapshot.alarms.filter((alarm) => !removed.includes(alarm.code)),
    aiRuns: snapshot.aiRuns.filter((run) => !removed.includes(run.metric)),
    notifications: snapshot.notifications.filter((notification) => !removedAlarms.has(notification.alarmId)),
  };
}
const Context = createContext<{
  data: Snapshot | null;
  error: string;
  loading: boolean;
  realtime: boolean;
  updatesActive: boolean;
  setUpdatesActive: (active: boolean) => void;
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
    [loading, setLoading] = useState(true),
    [realtime, setRealtime] = useState(false),
    [updatesActive, updateActive] = useState(true);
  const background = useRef<AbortController | null>(null);
  const requestSequence = useRef(0);
  const setUpdatesActive = useCallback((active: boolean) => {
    if (!active) { background.current?.abort(); ++requestSequence.current; }
    updateActive(active);
  }, []);
  const refresh = useCallback(async () => {
    if (background.current?.signal.aborted) return;
    const sequence = ++requestSequence.current;
    try {
      const response = await fetch("/api/operations", {
        cache: "no-store",
        signal: AbortSignal.any([AbortSignal.timeout(15000), ...(background.current ? [background.current.signal] : [])]),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Gagal memuat data.");
      if (sequence === requestSequence.current) { setData(visibleSnapshot(body)); setError(""); }
    } catch (error) {
      if (sequence === requestSequence.current) setError(error instanceof Error ? error.message : "Koneksi gagal.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (!updatesActive) return;
    const controller = new AbortController();
    background.current = controller;
    const task = setTimeout(() => void refresh(), 0);
    const interval = setInterval(() => void refresh(), 15000);
    return () => {
      controller.abort();
      clearTimeout(task);
      clearInterval(interval);
    };
  }, [refresh, updatesActive]);
  useEffect(() => {
    if (!updatesActive || !data?.channels.iot) return;
    const events = new EventSource("/api/iot/events");
    const signal = background.current?.signal;
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const stop = () => { events.close(); clearTimeout(debounce); setRealtime(false); };
    signal?.addEventListener("abort", stop, { once: true });
    events.onopen = () => setRealtime(true);
    events.onerror = () => setRealtime(false);
    events.addEventListener("update", () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => { void refresh(); window.dispatchEvent(new Event("ebii-brush-update")); }, 250);
    });
    return () => { signal?.removeEventListener("abort", stop); stop(); };
  }, [data?.channels.iot, refresh, updatesActive]);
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
      setData(visibleSnapshot(body.snapshot));
      setError("");
      return body.result;
    },
    [],
  );
  return (
    <Context.Provider value={{ data, error, loading, realtime, updatesActive, setUpdatesActive, refresh, execute }}>
      {children}
    </Context.Provider>
  );
}
export function useOperations() {
  const value = useContext(Context);
  if (!value) throw new Error("OperationsProvider diperlukan.");
  return value;
}
