import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard Sign In",
  description: "Sign in to EBII Green System (part of PT Sivia Teknologi Indonesia) using your registered phone number and password.",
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
