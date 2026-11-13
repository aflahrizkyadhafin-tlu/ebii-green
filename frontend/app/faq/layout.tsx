import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pertanyaan Umum (FAQ)",
  description: "Jawaban seputar akses platform EBII Green System, koneksi perangkat logger IoT MQTT & HTTPS, penanganan data kosong, panduan air, AI MAE, dan energi.",
  alternates: { canonical: "/faq" },
};

export default function FaqLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
