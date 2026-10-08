"use client";
import { Children, createContext, useContext, useState, type ReactNode } from "react";
import { translate, type Language, type Theme } from "@/lib/translations";

const Preferences = createContext<{
  theme: Theme; language: Language;
  setTheme: (theme: Theme) => void; setLanguage: (language: Language) => void;
} | null>(null);

export default function PreferencesProvider({ children, initialTheme, initialLanguage }: {
  children: ReactNode; initialTheme: Theme; initialLanguage: Language;
}) {
  const [theme, updateTheme] = useState(initialTheme), [language, updateLanguage] = useState(initialLanguage);
  function remember(name: string, value: string) {
    document.cookie = `${name}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  }
  return <Preferences.Provider value={{ theme, language,
    setTheme: (next) => { updateTheme(next); document.documentElement.dataset.theme = next; remember("ebii_theme", next); },
    setLanguage: (next) => { updateLanguage(next); document.documentElement.lang = next; remember("ebii_language", next); },
  }}>{children}</Preferences.Provider>;
}

export function usePreferences() {
  const context = useContext(Preferences);
  if (!context) throw new Error("PreferencesProvider diperlukan.");
  return { ...context, t: (text: string) => translate(text, context.language) };
}

export function Text({ children }: { children: ReactNode }) {
  const { t } = usePreferences();
  return <>{Children.map(children, (child) => typeof child === "string" ? t(child) : child)}</>;
}
