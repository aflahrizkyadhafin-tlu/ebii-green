import Image from "next/image";

export default function BrandLogo({
  tone = "light", className = "w-48",
}: { tone?: "light" | "dark"; className?: string }) {
  return (
    <Image
      src={`/EBII Green System Logo - ${tone === "dark" ? "Dark" : "Light"}.png`}
      alt="EBII Green System"
      width={1774}
      height={887}
      unoptimized
      className={`h-auto object-contain ${className}`}
    />
  );
}
