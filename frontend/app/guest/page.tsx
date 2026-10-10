"use client";

import { Text, usePreferences } from "@/components/PreferencesProvider";
import { useState } from "react";
import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
import PreferenceControls from "@/components/PreferenceControls";
import {
  Activity,
  ArrowRight,
  Brain,
  CheckCircle2,
  Droplets,
  Eye,
  Gauge,
  Leaf,
  Lock,
  ShieldCheck,
  Sparkles,
  Thermometer,
  Wifi,
  Zap,
} from "lucide-react";

type PreviewKey = "monitoring" | "ai" | "energy";

const QUICK_STATS = [
  { value: "6", label: "Parameter terukur", icon: <Droplets className="h-4 w-4" /> },
  { value: "24/7", label: "Pemantauan", icon: <Activity className="h-4 w-4" /> },
  { value: "40%", label: "Potensi hemat energi", icon: <Zap className="h-4 w-4" /> },
];

const DEMO_SENSORS = [
  { label: "Signal", value: "-65", unit: "dBm", icon: <Wifi className="h-3.5 w-3.5" />, status: "Contoh RSSI" },
  { label: "Temp", value: "29.4", unit: "°C", icon: <Thermometer className="h-3.5 w-3.5" />, status: "Normal" },
  { label: "pH", value: "7.6", unit: "", icon: <Gauge className="h-3.5 w-3.5" />, status: "Normal" },
  { label: "Ammonia", value: "0.42", unit: "mg/L", icon: <Droplets className="h-3.5 w-3.5" />, status: "Normal" },
  { label: "Nitrate", value: "12.5", unit: "mg/L", icon: <Activity className="h-3.5 w-3.5" />, status: "Normal" },
  { label: "Nitrite", value: "0.18", unit: "mg/L", icon: <Activity className="h-3.5 w-3.5" />, status: "Normal" },
  { label: "DO", value: "6.2", unit: "mg/L", icon: <Droplets className="h-3.5 w-3.5" />, status: "Contoh pengukuran" },
  { label: "Salinitas", value: "15", unit: "ppt", icon: <Droplets className="h-3.5 w-3.5" />, status: "Contoh pengukuran" },
  { label: "Meter kumulatif", value: "125.5", unit: "kWh", icon: <Zap className="h-3.5 w-3.5" />, status: "Contoh pengukuran" },
];

const TOUR_ITEMS: {
  key: PreviewKey;
  title: string;
  eyebrow: string;
  desc: string;
  icon: React.ReactNode;
  benefit: string;
}[] = [
  {
    key: "monitoring",
    eyebrow: "Sensor IoT",
    title: "Monitoring kualitas air",
    desc: "Pantau parameter penting secara ringkas dengan status yang mudah dibaca petambak.",
    icon: <Activity className="h-5 w-5" />,
    benefit: "Data sensor dan indikator kondisi terkini",
  },
  {
    key: "ai",
    eyebrow: "AI Insight",
    title: "Prediksi dan peramalan",
    desc: "Prediksi menjelaskan nilai saat ini, sementara forecast membantu melihat arah kondisi ke depan.",
    icon: <Brain className="h-5 w-5" />,
    benefit: "Rekomendasi tindakan lebih cepat dipahami",
  },
  {
    key: "energy",
    eyebrow: "Green Impact",
    title: "Energi dan karbon",
    desc: "Lihat penggunaan aerator, penghematan energi, dan estimasi karbon yang berhasil dicegah.",
    icon: <Leaf className="h-5 w-5" />,
    benefit: "Operasi efisien dan lebih berkelanjutan",
  },
];

const WORKFLOW = [
  { title: "Sensor membaca air", desc: "Tujuh parameter air, Signal, dan meter energi dicatat; status air dihitung sistem.", icon: <Droplets className="h-5 w-5" /> },
  { title: "Data terkirim aman", desc: "Gateway IoT menghubungkan kolam/tambak ke platform.", icon: <Wifi className="h-5 w-5" /> },
  { title: "AI memberi insight", desc: "Prediction dan forecast mendukung keputusan.", icon: <Brain className="h-5 w-5" /> },
  { title: "Tindakan lebih tepat", desc: "Aerasi dan energi dapat dioptimalkan.", icon: <Zap className="h-5 w-5" /> },
];

const PARAMETERS = [
  { name: "Signal (dBm)", desc: "RSSI perangkat", icon: <Wifi className="h-4 w-4" /> },
  { name: "Temp (°C)", desc: "Kondisi termal", icon: <Thermometer className="h-4 w-4" /> },
  { name: "pH", desc: "Keseimbangan air", icon: <Gauge className="h-4 w-4" /> },
  { name: "Ammonia (mg/L)", desc: "Limbah organik", icon: <Droplets className="h-4 w-4" /> },
  { name: "Nitrate (mg/L)", desc: "Hasil nitrifikasi", icon: <Activity className="h-4 w-4" /> },
  { name: "Nitrite (mg/L)", desc: "Risiko toksisitas", icon: <Activity className="h-4 w-4" /> },
  { name: "DO (mg/L)", desc: "Oksigen terlarut", icon: <Droplets className="h-4 w-4" /> },
  { name: "Salinitas (ppt)", desc: "Kadar garam", icon: <Droplets className="h-4 w-4" /> },
  { name: "Meter kumulatif (kWh)", desc: "Energi listrik terukur", icon: <Zap className="h-4 w-4" /> },
  { name: "Status", desc: "Kondisi berdasarkan data dan batas", icon: <ShieldCheck className="h-4 w-4" /> },
];

const ACCESS_INFO = [
  {
    title: "Yang dapat dilihat",
    desc: "Alur sistem, contoh sensor, insight AI, dan dampak energi dalam bentuk data demo.",
    icon: <Eye className="h-5 w-5" />,
    style: "bg-teal-50 border-teal-100 text-teal-700",
  },
  {
    title: "Data tetap aman",
    desc: "Mode tamu tidak menampilkan data kolam/tambak nyata atau informasi operasional pengguna.",
    icon: <ShieldCheck className="h-5 w-5" />,
    style: "bg-emerald-50 border-emerald-100 text-emerald-700",
  },
  {
    title: "Aksi memerlukan akun",
    desc: "Kontrol aerator, report detail, dan dashboard penuh tersedia setelah masuk.",
    icon: <Lock className="h-5 w-5" />,
    style: "bg-indigo-50 border-indigo-100 text-indigo-700",
  },
];

function LivePreview() {
  return (
    <div className="relative rounded-[28px] border border-white/70 bg-white p-4 shadow-2xl shadow-teal-900/10 sm:p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gray-400"><Text>Demo Kolam/Tambak · data ilustrasi</Text></p>
          <p className="mt-1 text-sm font-semibold text-gray-800"><Text>Ringkasan Kondisi Air</Text></p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dot-pulse" /><Text>
          Demo Aktif
        </Text></span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {DEMO_SENSORS.map((sensor) => (
          <div key={sensor.label} className="rounded-xl border border-gray-100 bg-gray-50/80 p-3">
            <div className="flex items-center gap-1.5 text-gray-400">
              {sensor.icon}
              <span className="text-[10px] font-semibold"><Text>{sensor.label}</Text></span>
            </div>
            <div className="mt-2 flex items-baseline gap-1">
              <p className="text-lg font-bold text-gray-900">{sensor.value}</p>
              <span className="text-[10px] text-gray-400">{sensor.unit}</span>
            </div>
            <span className="mt-1 inline-block text-[10px] font-semibold text-emerald-600"><Text>{sensor.status}</Text></span>
          </div>
        ))}
      </div>

      <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700"><Text>Status: Normal · Data demo</Text></p>
      <div className="mt-3 rounded-xl bg-teal-950 p-3 text-white">
        <div className="flex items-center justify-between text-[10px]">
          <span className="font-semibold text-teal-200"><Text>Tren Ammonia - 12 jam</Text></span>
          <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 font-semibold text-emerald-300"><Text>Stabil</Text></span>
        </div>
        <div className="mt-4 flex h-12 items-end gap-1.5">
          {[34, 40, 48, 54, 62, 70, 59, 50, 43, 37].map((height, index) => (
            <div key={index} className="flex-1 rounded-t bg-teal-400/70" style={{ height: `${height}%` }} />
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2 rounded-xl border border-purple-100 bg-purple-50 p-3">
        <Brain className="h-4 w-4 shrink-0 text-purple-600" />
        <p className="text-[11px] text-purple-800">
          <span className="font-bold"><Text>AI Insight:</Text></span><Text> kondisi saat ini normal, lanjutkan pemantauan rutin.
        </Text></p>
      </div>
    </div>
  );
}

function PreviewPanel({ selected }: { selected: PreviewKey }) {
  if (selected === "ai") {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-teal-100 bg-teal-50/60 p-5">
          <p className="text-[10px] font-bold uppercase tracking-wide text-teal-600"><Text>Prediction - Sekarang</Text></p>
          <p className="mt-3 text-3xl font-bold text-gray-900"><Text>0.42 </Text><span className="text-sm font-medium text-gray-400"><Text>mg/L</Text></span></p>
          <p className="mt-1 text-xs text-gray-500"><Text>Estimasi Ammonia pada snapshot aktif</Text></p>
          <span className="mt-4 inline-flex rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-bold text-emerald-700"><Text>
            Status Normal
          </Text></span>
        </div>
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5">
          <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-600"><Text>Forecast - 12 Jam</Text></p>
          <div className="mt-4 flex h-14 items-end gap-2">
            {[30, 40, 45, 54, 66, 72].map((height, index) => (
              <div key={index} className="flex-1 rounded-t-md bg-indigo-400/70" style={{ height: `${height}%` }} />
            ))}
          </div>
          <div className="mt-3 flex justify-between text-[10px] text-gray-400">
            <span><Text>Saat ini</Text></span>
            <span><Text>+12 jam</Text></span>
          </div>
          <p className="mt-3 text-xs text-indigo-800"><span className="font-bold"><Text>Waspada:</Text></span><Text> tren meningkat, pantau jadwal pakan.</Text></p>
        </div>
      </div>
    );
  }

  if (selected === "energy") {
    return (
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Energi Dihemat", value: "37%", detail: "vs baseline", color: "text-teal-700 bg-teal-50" },
          { label: "CO2 Dicegah", value: "456 kg", detail: "per bulan", color: "text-emerald-700 bg-emerald-50" },
          { label: "Jam Aerator", value: "18 jam", detail: "hari ini", color: "text-amber-700 bg-amber-50" },
        ].map((metric) => (
          <div key={metric.label} className={`rounded-2xl p-5 ${metric.color}`}>
            <p className="text-[10px] font-bold uppercase tracking-wide opacity-70"><Text>{metric.label}</Text></p>
            <p className="mt-3 text-2xl font-bold">{metric.value}</p>
            <p className="mt-1 text-xs opacity-70"><Text>{metric.detail}</Text></p>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-4">
      {DEMO_SENSORS.map((sensor) => (
        <div key={sensor.label} className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-600">{sensor.icon}</div>
          <p className="mt-3 text-xs font-semibold text-gray-500"><Text>{sensor.label}</Text></p>
          <p className="mt-1 text-xl font-bold text-gray-900">{sensor.value}<span className="ml-1 text-xs font-medium text-gray-400">{sensor.unit}</span></p>
          <p className="mt-2 text-[11px] font-semibold text-emerald-600"><Text>{sensor.status}</Text></p>
        </div>
      ))}
    </div>
  );
}

export default function GuestPage() {
  const { t } = usePreferences();
  const [selectedPreview, setSelectedPreview] = useState<PreviewKey>("monitoring");
  const activeTour = TOUR_ITEMS.find((item) => item.key === selectedPreview) ?? TOUR_ITEMS[0];

  return (
    <main className="min-h-screen overflow-x-hidden bg-background text-gray-900">
      <nav className="fixed inset-x-0 top-0 z-50 border-b border-teal-100/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3.5 sm:px-6">
          <Link href="/" aria-label={t("EBII Green System · Beranda")} className="shrink-0">
            <BrandLogo className="w-20 sm:w-48" />
          </Link>
          <div className="hidden items-center gap-7 text-sm font-medium text-gray-500 md:flex">
            <a href="#fitur" className="transition-colors hover:text-teal-700"><Text>Fitur</Text></a>
            <a href="#alur" className="transition-colors hover:text-teal-700"><Text>Cara Kerja</Text></a>
            <a href="#akses" className="transition-colors hover:text-teal-700"><Text>Akses Tamu</Text></a>
          </div>
          <div className="flex shrink-0 items-center gap-2"><PreferenceControls /><Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-teal-700 sm:text-sm"
          ><Text>
            Masuk
            </Text><ArrowRight className="h-3.5 w-3.5" />
          </Link></div>
        </div>
      </nav>

      <section className="relative overflow-hidden pb-14 pt-28 sm:pb-20 sm:pt-32">
        <div className="absolute -left-24 top-20 h-80 w-80 rounded-full bg-teal-200/35 blur-3xl" />
        <div className="absolute right-0 top-0 h-96 w-96 rounded-full bg-emerald-200/25 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-5 sm:px-6 lg:grid-cols-[1.02fr_0.98fr] lg:items-center">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-teal-100 bg-white px-3.5 py-2 text-xs font-semibold text-teal-700 shadow-sm">
              <Eye className="h-3.5 w-3.5" /><Text>
              Mode Tamu - jelajahi demo dengan nyaman
            </Text></div>
            <h1 className="max-w-xl text-4xl font-bold leading-[1.12] tracking-tight text-gray-950 sm:text-5xl"><Text>
              Kenali kolam/tambak cerdas dengan cara yang lebih
              </Text><span className="bg-linear-to-r from-teal-600 to-emerald-500 bg-clip-text text-transparent"><Text> sederhana dan hijau.</Text></span>
            </h1>
            <p className="mt-5 max-w-lg text-sm leading-relaxed text-gray-600 sm:text-base"><Text>
              Lihat bagaimana EBII membantu memantau kualitas air, membaca insight AI, dan mengurangi penggunaan energi. Semua yang tampil pada mode ini adalah data demo yang aman untuk dieksplorasi.
            </Text></p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href="#fitur"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-teal-600/20 transition-all hover:-translate-y-0.5 hover:bg-teal-700"
              ><Text>
                Mulai Jelajahi Demo
                </Text><ArrowRight className="h-4 w-4" />
              </a>
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-xl border border-gray-200 bg-white px-6 py-3.5 text-sm font-semibold text-gray-700 transition-colors hover:border-teal-200 hover:bg-teal-50"
              ><Text>
                Masuk ke Dashboard
              </Text></Link>
            </div>
            <div className="mt-9 grid grid-cols-3 gap-2.5 sm:max-w-lg sm:gap-3">
              {QUICK_STATS.map((stat) => (
                <div key={stat.label} className="rounded-xl border border-white bg-white/80 p-3 shadow-sm">
                  <div className="flex items-center gap-1.5 text-teal-600">
                    {stat.icon}
                    <p className="text-lg font-bold text-gray-900">{stat.value}</p>
                  </div>
                  <p className="mt-1 text-[10px] font-medium text-gray-500 sm:text-[11px]"><Text>{stat.label}</Text></p>
                </div>
              ))}
            </div>
          </div>
          <LivePreview />
        </div>
      </section>

      <section id="fitur" className="border-y border-gray-100 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-700">
              <Sparkles className="h-3.5 w-3.5" /><Text>
              Tur Produk Singkat
            </Text></div>
            <h2 className="text-2xl font-bold text-gray-900 sm:text-3xl"><Text>Pilih apa yang ingin Anda lihat</Text></h2>
            <p className="mt-3 text-sm text-gray-500"><Text>Preview ini membantu tamu memahami fungsi inti sistem tanpa perlu mengakses data operasional.</Text></p>
          </div>

          <div className="mt-10 grid gap-5 lg:grid-cols-[0.88fr_1.12fr]">
            <div className="space-y-2.5">
              {TOUR_ITEMS.map((item) => {
                const active = item.key === selectedPreview;
                return (
                  <button
                    key={item.key}
                    onClick={() => setSelectedPreview(item.key)}
                    className={`w-full rounded-2xl border p-4 text-left transition-all ${
                      active
                        ? "border-teal-200 bg-teal-50 shadow-sm"
                        : "border-gray-100 bg-white hover:border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    <div className="flex gap-3">
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        active ? "bg-teal-600 text-white" : "bg-gray-50 text-gray-500"
                      }`}>
                        {item.icon}
                      </div>
                      <div>
                        <p className={`text-[10px] font-bold uppercase tracking-wide ${active ? "text-teal-600" : "text-gray-400"}`}><Text>{item.eyebrow}</Text></p>
                        <p className="mt-0.5 text-sm font-bold text-gray-800"><Text>{item.title}</Text></p>
                        <p className="mt-1 text-xs leading-relaxed text-gray-500"><Text>{item.desc}</Text></p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="rounded-3xl border border-gray-100 bg-background p-5 sm:p-7">
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-teal-600"><Text>Preview Interaktif</Text></p>
                  <h3 className="mt-2 text-lg font-bold text-gray-900"><Text>{activeTour.title}</Text></h3>
                  <p className="mt-1 text-xs text-gray-500"><Text>{activeTour.benefit}</Text></p>
                </div>
                <span className="rounded-full border border-teal-100 bg-white px-3 py-1 text-[10px] font-bold text-teal-700"><Text>Data Demo</Text></span>
              </div>
              <PreviewPanel selected={selectedPreview} />
            </div>
          </div>
        </div>
      </section>

      <section id="alur" className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-600"><Text>Cara Kerja</Text></p>
              <h2 className="mt-2 text-2xl font-bold text-gray-900"><Text>Dari air kolam/tambak menjadi keputusan</Text></h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-gray-500"><Text>
              Alur yang sederhana untuk pengguna, ditopang monitoring, model AI, dan kontrol operasional.
            </Text></p>
          </div>
          <div className="mt-9 grid gap-3 md:grid-cols-4">
            {WORKFLOW.map((step, index) => (
              <div key={step.title} className="relative rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                    {step.icon}
                  </div>
                  <span className="text-xl font-bold text-teal-100"><Text>0</Text>{index + 1}</span>
                </div>
                <h3 className="text-sm font-bold text-gray-800"><Text>{step.title}</Text></h3>
                <p className="mt-2 text-xs leading-relaxed text-gray-500"><Text>{step.desc}</Text></p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-teal-50 py-16 text-slate-900 dark:bg-teal-950 sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 sm:px-6 lg:grid-cols-[0.72fr_1.28fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-700"><Text>Parameter Air</Text></p>
            <h2 className="mt-3 text-2xl font-bold"><Text>6 Parameter Sensor & Status</Text></h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600"><Text>
              EBII menyatukan data kualitas air dan konektivitas perangkat agar kondisi kolam/tambak lebih mudah dipahami.
            </Text></p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {PARAMETERS.map((parameter) => (
              <div key={parameter.name} className="rounded-xl border border-teal-100 bg-white p-3.5 transition-colors hover:bg-teal-50">
                <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                  {parameter.icon}
                </div>
                <p className="text-xs font-semibold text-slate-900">{parameter.name}</p>
                <p className="mt-1 text-[10px] text-slate-500"><Text>{parameter.desc}</Text></p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="akses" className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-900"><Text>Mode tamu dibuat nyaman dan aman</Text></h2>
            <p className="mt-3 text-sm text-gray-500"><Text>Jelajahi manfaat sistem dengan jelas sebelum menggunakan dashboard lengkap.</Text></p>
          </div>
          <div className="mt-9 grid gap-4 md:grid-cols-3">
            {ACCESS_INFO.map((item) => (
              <div key={item.title} className={`rounded-2xl border p-5 ${item.style}`}>
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-white/80">{item.icon}</div>
                <h3 className="text-sm font-bold"><Text>{item.title}</Text></h3>
                <p className="mt-2 text-xs leading-relaxed opacity-80"><Text>{item.desc}</Text></p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 pb-16 sm:px-6 sm:pb-20">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-7 rounded-[28px] bg-linear-to-r from-teal-600 to-emerald-600 px-6 py-10 text-center text-white shadow-xl shadow-teal-900/10 sm:px-10 lg:flex-row lg:text-left">
          <div>
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              <CheckCircle2 className="h-3.5 w-3.5" /><Text>
              Siap menggunakan data Anda?
            </Text></div>
            <h2 className="text-2xl font-bold"><Text>Masuk untuk membuka dashboard lengkap</Text></h2>
            <p className="mt-2 max-w-xl text-sm text-teal-50"><Text>
              Akses monitoring aktual, prediction, forecasting, report energi dan karbon, serta kontrol aerator sesuai role Anda.
            </Text></p>
          </div>
          <Link
            href="/login"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-bold text-teal-700 shadow-sm transition-transform hover:-translate-y-0.5"
          ><Text>
            Pilih Role dan Masuk
            </Text><ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className="border-t border-gray-100 bg-white py-7">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 text-xs text-gray-400 sm:flex-row sm:px-6">
          <p><Text>2026 EBII Green System. Intelligent technology for sustainable aquaculture.</Text></p>
          <div className="flex items-center gap-2 text-teal-600">
            <Leaf className="h-3.5 w-3.5" />
            <span className="font-semibold"><Text>Water quality and carbon efficiency</Text></span>
          </div>
        </div>
      </footer>
    </main>
  );
}
