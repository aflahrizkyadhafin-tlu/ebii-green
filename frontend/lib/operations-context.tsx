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
import { clearRoleFromStorage } from "./roleAccess";

function handleUnauthorizedSession() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem("ebii_user_id");
    window.localStorage.removeItem("ebii_user");
    clearRoleFromStorage();
  } catch {
    /* Browser storage is optional. */
  }
  window.location.replace("/login");
}

function readStoredPond(userId: string): string {
  if (!userId || typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(`ebii_selected_pond_v1:${userId}`) ?? "";
  } catch {
    return "";
  }
}
type Result = { id?: string; apiKey?: string; [key: string]: unknown };
export function visibleSnapshot(snapshot: Snapshot): Snapshot {
  const removed = ["alkali", "acid"];
  const removedAlarms = new Set(snapshot.alarms.filter((alarm) => removed.includes(alarm.code)).map((alarm) => alarm.id));
  return { ...snapshot,
    alarms: snapshot.alarms.filter((alarm) => !removed.includes(alarm.code)),
    aiRuns: snapshot.aiRuns.filter((run) => !removed.includes(run.metric)),
    notifications: snapshot.notifications.map((notification) => ({ ...notification, alarmIds: notification.alarmIds.filter((id) => !removedAlarms.has(id)) }))
      .filter((notification) => notification.kind === "summary" || notification.alarmIds.length > 0),
  };
}
const Context = createContext<{
  data: Snapshot | null;
  error: string;
  loading: boolean;
  realtime: boolean;
  realtimeEnabled: boolean;
  realtimeError: string;
  setRealtimeEnabled: (active: boolean) => void;
  updatesActive: boolean;
  setUpdatesActive: (active: boolean) => void;
  selectedPond: string;
  setSelectedPond: (pondId: string) => void;
  refresh: () => Promise<void>;
  execute: (input: Record<string, unknown>) => Promise<Result>;
} | null>(null);
export function OperationsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [data, setData] = useState<Snapshot | null>(null),
    [savedSelection, setSavedSelection] = useState<{ userId: string; pondId: string } | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [realtime, setRealtime] = useState(false),
    [realtimeEnabled, setRealtimeEnabled] = useState(true),
    [realtimeError, setRealtimeError] = useState(""),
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
      if (response.status === 401) {
        background.current?.abort();
        updateActive(false);
        handleUnauthorizedSession();
        throw new Error("Sesi berakhir. Silakan masuk kembali.");
      }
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
    return () => {
      controller.abort();
      clearTimeout(task);
    };
  }, [refresh, updatesActive]);
  useEffect(() => {
    if (!updatesActive || (realtimeEnabled && realtime)) return;
    const interval = setInterval(() => void refresh(), 30000);
    return () => clearInterval(interval);
  }, [refresh, updatesActive, realtimeEnabled, realtime]);
  useEffect(() => {
    if (!updatesActive || !realtimeEnabled || !data?.channels.iot) return;
    const abort = new AbortController();
    const signal = background.current?.signal;
    let client: import("mqtt").MqttClient | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let renew: ReturnType<typeof setTimeout> | undefined;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    const stop = () => { abort.abort(); clearTimeout(retry); clearTimeout(renew); clearTimeout(watchdog); client?.end(true); setRealtime(false); };
    signal?.addEventListener("abort", stop, { once: true });
    async function connect() {
      try {
        const response = await fetch("/api/iot/mqtt", { method: "POST", cache: "no-store",
          signal: AbortSignal.any([abort.signal, AbortSignal.timeout(10000)]) });
        const credentials = await response.json();
        if (!response.ok) throw new Error(credentials.error || "MQTT belum tersedia.");
        const { default: mqtt } = await import("mqtt");
        if (abort.signal.aborted) return;
        const url = new URL("/mqtt", window.location.href);
        url.protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        const connection = mqtt.connect(url.toString(), { clientId: credentials.clientId, username: credentials.username,
          password: credentials.password, protocolVersion: 4, clean: true, keepalive: 20,
          reconnectPeriod: 0, connectTimeout: 10000, resubscribe: false, queueQoSZero: false });
        client = connection;
        let finished = false;
        const finish = (message: string, delay = 5000) => {
          if (finished || abort.signal.aborted) return;
          finished = true;
          clearTimeout(renew);
          clearTimeout(watchdog);
          setRealtime(false);
          setRealtimeError(message);
          connection.end(true);
          retry = setTimeout(() => void connect(), delay);
        };
        connection.on("connect", () => {
          connection.subscribe(credentials.topic, { qos: 0 }, (error, granted) => {
            if (error || !granted?.length || granted.some((entry) => Number(entry.qos) > 1))
              finish("Langganan MQTT ditolak; menggunakan HTTPS setiap 30 detik.");
          });
        });
        connection.on("message", (topic, message) => {
          if (abort.signal.aborted || finished || topic !== credentials.topic) return;
          try {
            const snapshot = JSON.parse(message.toString()) as Snapshot;
            if (!Array.isArray(snapshot.readings) || snapshot.user?.id !== data?.user.id || !Number.isFinite(Date.parse(snapshot.now)))
              throw new Error("Snapshot MQTT tidak valid.");
            ++requestSequence.current; // A delayed HTTPS response must not replace a newer MQTT snapshot.
            setData((current) => current && current.now > snapshot.now ? current : visibleSnapshot(snapshot));
            setError(""); setRealtimeError(""); setRealtime(true); setLoading(false);
            clearTimeout(watchdog);
            watchdog = setTimeout(() => finish("Aliran MQTT tidak diperbarui; menggunakan HTTPS setiap 30 detik."), 45000);
            window.dispatchEvent(new Event("ebii-brush-update"));
          } catch { finish("Data MQTT tidak valid; menggunakan HTTPS setiap 30 detik."); }
        });
        connection.on("error", () => finish("MQTT terganggu; menggunakan HTTPS setiap 30 detik."));
        connection.on("close", () => finish("MQTT terputus; menggunakan HTTPS setiap 30 detik."));
        watchdog = setTimeout(() => finish("MQTT belum mengirim data; menggunakan HTTPS setiap 30 detik."), 45000);
        renew = setTimeout(() => finish("", 0), Math.max(1000, credentials.expiresAt - Date.now() - 30000));
      } catch (error) {
        if (abort.signal.aborted) return;
        setRealtime(false);
        setRealtimeError(error instanceof Error ? error.message : "MQTT belum tersedia.");
        retry = setTimeout(() => void connect(), 5000);
      }
    }
    void connect();
    return () => { signal?.removeEventListener("abort", stop); stop(); };
  }, [data?.channels.iot, data?.user.id, realtimeEnabled, updatesActive]);
  const execute = useCallback(
    async (input: Record<string, unknown>): Promise<Result> => {
      const response = await fetch("/api/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(30000),
      });
      if (response.status === 401) {
        background.current?.abort();
        updateActive(false);
        handleUnauthorizedSession();
        throw new Error("Sesi berakhir. Silakan masuk kembali.");
      }
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Gagal menyimpan data.");
      setData(visibleSnapshot(body.snapshot));
      setError("");
      return body.result;
    },
    [],
  );
  const activeUserId = data?.user.id ?? "";
  const candidatePond =
    savedSelection?.userId === activeUserId
      ? savedSelection.pondId
      : readStoredPond(activeUserId);
  const selectedPond =
    data && candidatePond && data.ponds.some((pond) => pond.id === candidatePond)
      ? candidatePond
      : "";
  const setSelectedPond = useCallback(
    (pondId: string) => {
      if (!activeUserId) return;
      setSavedSelection({ userId: activeUserId, pondId });
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(`ebii_selected_pond_v1:${activeUserId}`, pondId);
        } catch {
          /* Browser storage is optional. */
        }
      }
    },
    [activeUserId],
  );
  return (
    <Context.Provider value={{ data, error, loading, realtime, realtimeEnabled, realtimeError, setRealtimeEnabled, updatesActive, setUpdatesActive, selectedPond, setSelectedPond, refresh, execute }}>
      {children}
    </Context.Provider>
  );
}
export function useOperations() {
  const value = useContext(Context);
  if (!value) throw new Error("OperationsProvider diperlukan.");
  return value;
}
