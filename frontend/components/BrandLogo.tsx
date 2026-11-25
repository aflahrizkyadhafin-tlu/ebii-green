"use client";
import Image from "next/image";
import { usePreferences } from "./PreferencesProvider";

export default function BrandLogo({
  tone, className = "w-48",
}: { tone?: "light" | "dark"; className?: string }) {
  const { theme } = usePreferences();
  const effectiveTone = tone ?? theme;
  return (
    <Image
      src={`/EBII Green System Logo - ${effectiveTone === "dark" ? "Dark" : "Light"}.png`}
      alt="EBII Green System"
      width={1774}
      height={887}
      unoptimized
      loading="eager"
      className={`h-auto object-contain ${className}`}
    />
  );
}
