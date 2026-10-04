"use client";

import { createContext, useContext, useState, useEffect, useCallback } from "react";

export type PetambakMode = "simple" | "detail";

interface ModeContextValue {
  mode: PetambakMode;
  setMode: (m: PetambakMode) => void;
  toggle: () => void;
}

const ModeContext = createContext<ModeContextValue>({
  mode: "simple",
  setMode: () => {},
  toggle: () => {},
});

export function PetambakModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<PetambakMode>("simple");

  useEffect(() => {
    const saved = localStorage.getItem("ebii_dashboard_view_v2");
    if (saved === "simple" || saved === "detail") {
      const timer=setTimeout(()=>setModeState(saved),0);
      return ()=>clearTimeout(timer);
    }
  }, []);

  const setMode = useCallback((m: PetambakMode) => {
    setModeState(m);
    localStorage.setItem("ebii_dashboard_view_v2", m);
  }, []);

  const toggle = useCallback(() => {
    setModeState((prev) => {
      const next = prev === "simple" ? "detail" : "simple";
      localStorage.setItem("ebii_dashboard_view_v2", next);
      return next;
    });
  }, []);

  return (
    <ModeContext.Provider value={{ mode, setMode, toggle }}>
      {children}
    </ModeContext.Provider>
  );
}

export function usePetambakMode() {
  return useContext(ModeContext);
}
