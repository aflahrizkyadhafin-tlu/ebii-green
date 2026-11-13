"use client";
import { Languages, Moon, Sun } from "lucide-react";
import { usePreferences } from "./PreferencesProvider";

export default function PreferenceControls({ variant = "default" }: { variant?: "default" | "dashboard" }) {
  const { theme, setTheme, language, setLanguage, t } = usePreferences();
  const dashboard = variant === "dashboard";
  const mode = t(theme === "light" ? "Mode gelap" : "Mode terang");
  const nextLanguage = language === "en" ? "id" : "en";
  const languageTitle = t(nextLanguage === "id" ? "Ganti bahasa ke Indonesia" : "Ganti bahasa ke Inggris");
  return <div className="flex shrink-0 items-center gap-1" data-testid="preference-controls">
    <button type="button" aria-label={mode} title={mode} aria-pressed={theme === "dark"}
      onClick={() => setTheme(theme === "light" ? "dark" : "light")}
      className={dashboard ? "dashboard-button dashboard-button-icon" : "flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-teal-600"}>
      {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
    </button>
    <button type="button" aria-label={t("Bahasa")} title={languageTitle} data-language={language}
      onClick={() => setLanguage(nextLanguage)}
      className={dashboard ? "dashboard-button dashboard-preference-language" : "inline-flex h-8 min-w-[68px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[12px] font-bold leading-none text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-teal-600"}>
      <Languages aria-hidden="true" className="h-4 w-4 shrink-0" />
      <span>{language === "en" ? "EN" : "ID"}</span>
    </button>
  </div>;
}
