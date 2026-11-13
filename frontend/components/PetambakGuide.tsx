"use client";
import Link from "next/link";
import { PETAMBAK_STEPS } from "@/lib/petambak-guide";
import { usePetambakExperience } from "./PetambakExperience";
import { Text, usePreferences } from "./PreferencesProvider";

export default function PetambakGuide() {
  const experience = usePetambakExperience();
  const { t } = usePreferences();
  return <div className="space-y-4">
    <section className="dashboard-card dashboard-profile-accent"><h1 className="text-xl font-bold text-slate-900"><Text>Panduan Petambak</Text></h1><p className="mt-2 text-sm leading-relaxed text-slate-600"><Text>Panduan tindakan harian untuk budidaya nila. Ikuti petunjuk langsung di halaman aplikasi, atau baca langkahnya di bawah ini.</Text></p>
      <p className="mt-2 text-xs leading-relaxed text-slate-500"><Text>Panduan hanya menunjukkan langkah. Data, catatan, dan pengaturan berubah setelah Anda menekan tombol Simpan pada formulir terkait.</Text></p>
      {experience && <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => experience.startGuide()} className="dashboard-button dashboard-button-primary"><Text>{experience.progress.completed ? "Ulangi panduan" : experience.progress.step ? "Lanjutkan panduan" : "Mulai panduan interaktif"}</Text></button>{experience.progress.step > 0 && !experience.progress.completed && <button type="button" onClick={() => experience.startGuide(true)} className="dashboard-button"><Text>Mulai dari awal</Text></button>}</div>}
    </section>
    <section className="dashboard-card"><h2 className="font-bold text-slate-900"><Text>Arti status yang perlu diperhatikan</Text></h2><dl className="mt-3 space-y-3 text-sm"><div><dt className="dashboard-text-success font-semibold"><Text>Normal</Text></dt><dd className="mt-1 text-slate-600"><Text>Parameter terukur yang dinilai masih dalam batas kolam. Tetap periksa waktu pengukurannya.</Text></dd></div><div><dt className="font-semibold text-amber-700"><Text>Perlu perhatian</Text></dt><dd className="mt-1 text-slate-600"><Text>Buka Peringatan dan Saran tindakan, kemudian lakukan pemeriksaan di lapangan.</Text></dd></div><div><dt className="font-semibold text-slate-700"><Text>Data lama / Belum ada data</Text></dt><dd className="mt-1 text-slate-600"><Text>Periksa koneksi alat atau lakukan pengukuran manual. Kondisi air terkini belum dapat dipastikan.</Text></dd></div></dl></section>
    <ol className="space-y-4" aria-label={t("Dokumentasi tindakan Petambak")}>{PETAMBAK_STEPS.map((step, i) => <li key={step.title} className="dashboard-card"><p className="dashboard-text-primary text-xs font-semibold"><Text>Langkah</Text> {i + 1}</p><h2 className="mt-1 font-bold text-slate-900"><Text>{step.title}</Text></h2><p className="mt-2 text-sm leading-relaxed text-slate-600"><Text>{step.action}</Text></p><p className="mt-2 text-xs leading-relaxed text-slate-500"><Text>{step.result}</Text></p><Link href={step.path} className="dashboard-button mt-3"><Text>Buka halaman terkait</Text></Link></li>)}</ol>
  </div>;
}
