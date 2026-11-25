"use client";

import { createContext, useContext, useCallback } from "react";

export type PetambakMode = "simple" | "detail";

interface ModeContextValue {
  mode: PetambakMode;
  setMode: (m: PetambakMode) => void;
  toggle: () => void;
}

const ModeContext = createContext<ModeContextValue>({
  mode: "detail",
  setMode: () => {},
  toggle: () => {},
});

export function PetambakModeProvider({ children }: { children: React.ReactNode }) {
  const mode: PetambakMode = "detail";

  const setMode = useCallback(() => {
    try { localStorage.setItem("ebii_dashboard_view_v2", "detail"); } catch { /* Keep the in-memory choice. */ }
  }, []);

  const toggle = useCallback(() => {
    try { localStorage.setItem("ebii_dashboard_view_v2", "detail"); } catch { /* Keep the in-memory choice. */ }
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
