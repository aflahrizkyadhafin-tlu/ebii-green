"use client";
import { Languages, Moon, Sun } from "lucide-react";
import { usePreferences } from "./PreferencesProvider";

export default function PreferenceControls({ variant = "default" }: { variant?: "default" | "dashboard" }) {
  const { theme, setTheme, language, setLanguage, t } = usePreferences();
  const dashboard = variant === "dashboard";
  const mode = t(theme === "light" ? "Mode gelap" : "Mode terang");
  return <div className="flex shrink-0 items-center gap-1" data-testid="preference-controls">
    <button type="button" aria-label={mode} title={mode} aria-pressed={theme === "dark"}
      onClick={() => setTheme(theme === "light" ? "dark" : "light")}
      className={dashboard ? "dashboard-button dashboard-button-icon" : "flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-teal-600"}>
      {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
    </button>
    <label className={dashboard ? "dashboard-preference-language" : "relative flex h-8 items-center rounded-lg border border-slate-200 bg-white text-slate-600"}>
      <Languages aria-hidden="true" className="pointer-events-none absolute left-[15px] h-4 w-4" />
      <select aria-label={t("Bahasa")} value={language} onChange={(event) => setLanguage(event.target.value === "en" ? "en" : "id")}
        className={dashboard ? "dashboard-language-select" : "h-full w-[68px] cursor-pointer appearance-none rounded-lg bg-transparent py-0 pl-[34px] pr-2.5 text-center [text-align-last:center] text-[12px] font-bold leading-none focus-visible:outline-2 focus-visible:outline-teal-600"}>
        <option value="id">ID</option><option value="en">EN</option>
      </select>
    </label>
  </div>;
}
