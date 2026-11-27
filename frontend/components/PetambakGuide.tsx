"use client";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { PETAMBAK_STEPS } from "@/lib/petambak-guide";
import { usePetambakExperience } from "./PetambakExperience";
import { Text, usePreferences } from "./PreferencesProvider";

export default function PetambakGuide() {
  const experience = usePetambakExperience();
  const { t } = usePreferences();
  return <div className="mx-auto w-full max-w-[1600px] space-y-5">
    <section className="dashboard-workspace-head dashboard-blue-card flex flex-col justify-center space-y-3">
      <div className="flex items-start gap-3.5">
        <span className="dashboard-blue-icon" aria-hidden="true">
          <BookOpen className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-white sm:text-2xl"><Text>Panduan Petambak</Text></h1>
          <p className="mt-1.5 text-sm leading-relaxed text-emerald-100"><Text>Panduan tindakan harian untuk budidaya nila. Ikuti petunjuk langsung di halaman aplikasi, atau baca langkahnya di bawah ini.</Text></p>
          <p className="mt-1.5 text-xs leading-relaxed text-emerald-100/90"><Text>Panduan hanya menunjukkan langkah. Data, catatan, dan pengaturan berubah setelah Anda menekan tombol Simpan pada formulir terkait.</Text></p>
        </div>
      </div>
      {experience && <div className="flex flex-wrap gap-2 pt-1"><button type="button" onClick={() => experience.startGuide()} className="dashboard-button border-white bg-white text-[#007548] hover:bg-emerald-50"><Text>{experience.progress.completed ? "Ulangi panduan" : experience.progress.step ? "Lanjutkan panduan" : "Mulai panduan interaktif"}</Text></button>{experience.progress.step > 0 && !experience.progress.completed && <button type="button" onClick={() => experience.startGuide(true)} className="dashboard-button border-white/30 bg-white/15 text-white hover:bg-white/25"><Text>Mulai dari awal</Text></button>}</div>}
    </section>
    <section className="dashboard-card"><h2 className="font-bold text-slate-900"><Text>Arti status yang perlu diperhatikan</Text></h2><dl className="mt-3 space-y-3 text-sm"><div><dt className="dashboard-text-success font-semibold"><Text>Normal</Text></dt><dd className="mt-1 text-slate-600"><Text>Parameter terukur yang dinilai masih dalam batas kolam. Tetap periksa waktu pengukurannya.</Text></dd></div><div><dt className="font-semibold text-amber-700"><Text>Perlu perhatian</Text></dt><dd className="mt-1 text-slate-600"><Text>Buka Peringatan dan Saran tindakan, kemudian lakukan pemeriksaan di lapangan.</Text></dd></div><div><dt className="font-semibold text-slate-700"><Text>Data lama / Belum ada data</Text></dt><dd className="mt-1 text-slate-600"><Text>Periksa koneksi alat atau lakukan pengukuran manual. Kondisi air terkini belum dapat dipastikan.</Text></dd></div></dl></section>
    <ol className="space-y-4" aria-label={t("Dokumentasi tindakan Petambak")}>{PETAMBAK_STEPS.map((step, i) => <li key={step.title} className="dashboard-card"><p className="dashboard-text-primary text-xs font-semibold"><Text>Langkah</Text> {i + 1}</p><h2 className="mt-1 font-bold text-slate-900"><Text>{step.title}</Text></h2><p className="mt-2 text-sm leading-relaxed text-slate-600"><Text>{step.action}</Text></p><p className="mt-2 text-xs leading-relaxed text-slate-500"><Text>{step.result}</Text></p><Link href={step.path} className="dashboard-button mt-3"><Text>Buka halaman terkait</Text></Link></li>)}</ol>
  </div>;
}
