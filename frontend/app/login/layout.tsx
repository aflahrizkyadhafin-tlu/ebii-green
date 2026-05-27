import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Masuk Dashboard",
  description: "Masuk ke dashboard EBII Green System menggunakan nomor HP dan password terdaftar.",
  alternates: {
    canonical: "/login",
  },
  robots: {
    index: false,
    follow: false,
    noarchive: true,
  },
};

export default function LoginLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
