"use client";

import { Text, usePreferences } from "@/components/PreferencesProvider";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Droplets, Activity, Brain, Zap, Leaf, Wifi, Shield,
  ArrowRight, Fish, Thermometer, Gauge, CheckCircle,
  ChevronDown, Cpu, BarChart3, Globe,
} from "lucide-react";
import { SITE_CONFIG } from "@/lib/siteConfig";
import BrandLogo from "@/components/BrandLogo";
import PreferenceControls from "@/components/PreferenceControls";

/* ─── Scroll-reveal hook ─── */
function useReveal() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { el.classList.add("visible"); obs.disconnect(); } },
      { threshold: 0.15 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return ref;
}

/* ─── Animated counter ─── */
function Counter({ target, suffix = "" }: { target: number; suffix?: string }) {
  const [val, setVal] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      obs.disconnect();
      const dur = 1400;
      const start = performance.now();
      const tick = (now: number) => {
        const p = Math.min((now - start) / dur, 1);
        const ease = 1 - Math.pow(1 - p, 3);
        setVal(Math.round(ease * target));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, { threshold: 0.5 });
    obs.observe(el);
    return () => obs.disconnect();
  }, [target]);
  return <span ref={ref}>{val}{suffix}</span>;
}

/* ─── Navbar ─── */
function Navbar() {
  const { t } = usePreferences();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", fn);
    return () => window.removeEventListener("scroll", fn);
  }, []);
  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 border-b border-slate-200 bg-white/90 backdrop-blur-xl transition-all duration-500 ${scrolled ? "shadow-sm" : ""}`}>
      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-3 flex items-center justify-between gap-2">
        <Link href="/" aria-label={t("EBII Green System · Beranda")} className="shrink-0"><BrandLogo className="w-20 sm:w-48" /></Link>
        <div className="flex shrink-0 items-center gap-2 sm:gap-4">
          <PreferenceControls />
          <Link href="/guest" className="text-sm text-slate-600 hover:text-teal-700 font-medium transition-colors duration-200 hidden sm:block"><Text>
            Demo
          </Text></Link>
          <Link href="/login" aria-label={t("Masuk Dashboard")} className="relative text-sm font-semibold px-3 sm:px-5 py-2.5 rounded-xl overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-r from-emerald-500 to-teal-500 group-hover:from-emerald-400 group-hover:to-teal-400 transition-all duration-300" />
            <div className="absolute inset-0 bg-gradient-to-r from-emerald-500 to-teal-500 blur-md opacity-0 group-hover:opacity-60 transition-opacity duration-300" />
            <span className="relative text-white flex items-center gap-1.5">
              <span className="hidden sm:inline"><Text>Masuk Dashboard</Text></span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform duration-200" />
            </span>
          </Link>
        </div>
      </div>
    </nav>
  );
}

/* ─── Hero floating sensor card ─── */
function FloatingSensorCard({ label, value, unit, status, delay = false }: {
  label: string; value: string; unit: string; status: "normal" | "warning"; delay?: boolean;
}) {
  return (
    <div className={`${delay ? "float-delay" : "float"} bg-white backdrop-blur-md border border-slate-200 rounded-2xl px-4 py-3 min-w-[130px] shadow-sm`}>
      <div className="flex items-center gap-1.5 mb-1">
        <div className={`w-1.5 h-1.5 rounded-full ${status === "normal" ? "bg-emerald-400" : "bg-amber-400"} dot-pulse`} />
        <span className="text-[10px] text-slate-500 font-medium uppercase tracking-wider"><Text>{label}</Text></span>
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-xl font-bold text-slate-900">{value}</span>
        <span className="text-xs text-slate-500">{unit}</span>
      </div>
      <div className={`text-[10px] font-semibold mt-1 ${status === "normal" ? "text-emerald-400" : "text-amber-400"}`}>
        <Text>{status === "normal" ? "● Normal" : "● Waspada"}</Text>
      </div>
    </div>
  );
}

/* ─── Data ─── */
const BENEFITS = [
  { icon: <Activity className="w-5 h-5" />, title: "Real-Time Monitoring", desc: "Pantau kualitas air kolam/tambak 24/7 melalui sensor IoT terintegrasi secara langsung.", grad: "from-blue-500 to-cyan-500", glow: "shadow-blue-500/20" },
  { icon: <Brain className="w-5 h-5" />, title: "AI Prediction & Forecast", desc: "Prediksi kondisi saat ini dan forecast time-series untuk merencanakan tindakan lebih dini.", grad: "from-violet-500 to-purple-500", glow: "shadow-violet-500/20" },
  { icon: <Zap className="w-5 h-5" />, title: "Energy Saving", desc: "Optimalkan penggunaan aerator secara cerdas dan hemat energi hingga 40%.", grad: "from-amber-500 to-orange-500", glow: "shadow-amber-500/20" },
  { icon: <Leaf className="w-5 h-5" />, title: "Carbon Reduction", desc: "Kurangi emisi karbon kolam/tambak melalui manajemen limbah air yang efisien dan berkelanjutan.", grad: "from-emerald-500 to-green-500", glow: "shadow-emerald-500/20" },
  { icon: <Shield className="w-5 h-5" />, title: "Green Aquaculture", desc: "Wujudkan kolam/tambak ramah lingkungan yang produktif dengan standar budidaya modern.", grad: "from-teal-500 to-cyan-600", glow: "shadow-teal-500/20" },
  { icon: <Wifi className="w-5 h-5" />, title: "IoT Connected", desc: "Semua sensor terhubung melalui jaringan IoT andal dengan pemantauan kekuatan sinyal real-time.", grad: "from-indigo-500 to-blue-600", glow: "shadow-indigo-500/20" },
];

const WORKFLOW = [
  { icon: <Droplets className="w-5 h-5" />, label: "Sensor IoT", desc: "7 parameter air + Signal + meter energi", color: "from-blue-500 to-cyan-500" },
  { icon: <Wifi className="w-5 h-5" />, label: "IoT Gateway", desc: "Transmisi real-time", color: "from-indigo-500 to-violet-500" },
  { icon: <BarChart3 className="w-5 h-5" />, label: "Dashboard", desc: "Visualisasi data", color: "from-teal-500 to-emerald-500" },
  { icon: <Brain className="w-5 h-5" />, label: "AI Models", desc: "Prediction & forecast", color: "from-violet-500 to-purple-500" },
  { icon: <Gauge className="w-5 h-5" />, label: "Aerator Control", desc: "Kontrol otomatis", color: "from-emerald-500 to-green-500" },
];

const PARAMS = [
  { label: "Signal", icon: <Wifi className="w-4 h-4" />, value: "-65", unit: "dBm", color: "text-emerald-600", ring: "ring-emerald-500/30" },
  { label: "Temp", icon: <Thermometer className="w-4 h-4" />, value: "29.4", unit: "°C", color: "text-orange-600", ring: "ring-orange-500/30" },
  { label: "pH", icon: <Gauge className="w-4 h-4" />, value: "7.6", unit: "", color: "text-green-600", ring: "ring-green-500/30" },
  { label: "Ammonia", icon: <Droplets className="w-4 h-4" />, value: "0.42", unit: "mg/L", color: "text-blue-600", ring: "ring-blue-500/30" },
  { label: "Nitrate", icon: <Cpu className="w-4 h-4" />, value: "12.5", unit: "mg/L", color: "text-indigo-600", ring: "ring-indigo-500/30" },
  { label: "Nitrite", icon: <Activity className="w-4 h-4" />, value: "0.18", unit: "mg/L", color: "text-violet-600", ring: "ring-violet-500/30" },
  { label: "DO", icon: <Droplets className="w-4 h-4" />, value: "6.2", unit: "mg/L", color: "text-blue-600", ring: "ring-blue-500/30" },
  { label: "Salinitas", icon: <Droplets className="w-4 h-4" />, value: "15", unit: "ppt", color: "text-teal-600", ring: "ring-teal-500/30" },
  { label: "Meter kumulatif", icon: <Gauge className="w-4 h-4" />, value: "125.5", unit: "kWh", color: "text-orange-600", ring: "ring-orange-500/30" },
  { label: "Status", icon: <Shield className="w-4 h-4" />, value: "Normal", unit: "", color: "text-teal-600", ring: "ring-teal-500/30" },
];

const LANDING_STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: SITE_CONFIG.name,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description: SITE_CONFIG.description,
  url: SITE_CONFIG.url,
  inLanguage: "id-ID",
  featureList: [
    "Monitoring kualitas air kolam/tambak berbasis sensor IoT",
    "Prediksi nilai sensor saat ini dengan AI",
    "Peramalan time-series kondisi kolam/tambak",
    "Analisis energi aerator dan estimasi reduksi karbon",
    "Manajemen threshold sensor per kolam/tambak",
  ],
};

/* ─── Main ─── */
export default function LandingPage() {
  const benefitsRef = useReveal();
  const workflowRef = useReveal();
  const paramsRef   = useReveal();
  const ctaRef      = useReveal();
  const statsRef    = useReveal();

  return (
    <div className="landing-page min-h-screen bg-background text-slate-900 overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(LANDING_STRUCTURED_DATA).replace(/</g, "\\u003c") }}
      />
      <Navbar />

      {/* ══ HERO ══ */}
      <section className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden pt-20 pb-24">
        {/* Mesh gradient background */}
        <div className="absolute inset-0 bg-gradient-to-b from-background via-teal-50 to-background dark:via-teal-950/40" />

        {/* Animated blobs */}
        <div className="blob absolute top-20 left-1/4 w-96 h-96 bg-teal-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="blob blob-delay-2 absolute bottom-32 right-1/4 w-80 h-80 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="blob blob-delay-3 absolute top-1/2 left-10 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Grid overlay */}
        <div
          className="absolute inset-0 opacity-[0.04] pointer-events-none"
          style={{
            backgroundImage: "linear-gradient(rgba(255,255,255,0.8) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.8) 1px, transparent 1px)",
            backgroundSize: "60px 60px",
          }}
        />

        {/* Content */}
        <div className="relative max-w-6xl mx-auto px-6 text-center z-10">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold px-4 py-2 rounded-full mb-8 animate-fade-in">
            <div className="relative flex">
              <span className="w-2 h-2 bg-emerald-400 rounded-full" />
              <span className="ping-slow absolute inset-0 w-2 h-2 bg-emerald-400 rounded-full" />
            </div><Text>
            Sustainable Smart Aquaculture Technology
          </Text></div>

          {/* Headline */}
          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black leading-tight tracking-tight mb-6">
            <span className="text-slate-900"><Text>EBII </Text></span>
            <span
              className="animate-gradient-x text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400"
            ><Text>
              Green System
            </Text></span>
          </h1>

          <p className="text-gray-400 text-base sm:text-lg max-w-2xl mx-auto mb-3 leading-relaxed"><Text>
            Developing an Intelligent Technology for</Text>{" "}
            <span className="text-teal-300 font-medium"><Text>Sustainable Wastewater Management</Text></span>{" "}<Text>
            and</Text>{" "}
            <span className="text-emerald-300 font-medium"><Text>Carbon Emission Reduction</Text></span>{" "}<Text>
            in Aquaculture
          </Text></p>
          <p className="text-gray-500 text-sm max-w-xl mx-auto mb-10"><Text>
            Platform monitoring cerdas berbasis IoT & AI untuk memantau kualitas air kolam/tambak secara real-time, mengoptimalkan aerasi, dan mewujudkan kolam/tambak ramah lingkungan.
          </Text></p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-16">
            <Link
              href="/login"
              className="group relative inline-flex items-center justify-center gap-2 font-bold px-8 py-4 rounded-2xl overflow-hidden transition-all duration-300"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-500 to-teal-500" />
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-400 to-teal-400 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              <div className="absolute inset-0 blur-xl bg-gradient-to-r from-emerald-500 to-teal-500 opacity-0 group-hover:opacity-50 transition-opacity duration-300 scale-110" />
              <span className="relative flex items-center gap-2 text-white"><Text>
                Masuk Dashboard
                </Text><ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-200" />
              </span>
            </Link>
            <Link
              href="/guest"
              className="group inline-flex items-center justify-center gap-2 font-semibold px-8 py-4 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/20 text-white transition-all duration-300"
            >
              <Globe className="w-4 h-4 text-gray-400 group-hover:text-white transition-colors" /><Text>
              Lihat Demo Tamu
            </Text></Link>
          </div>

          {/* Floating sensor cards */}
          <p className="mb-3 text-xs text-slate-500"><Text>Contoh Sensor · Data Demo</Text></p>
          <div className="flex flex-wrap justify-center gap-3 sm:gap-4" data-testid="landing-sensors">
            {PARAMS.map((parameter, index) => <FloatingSensorCard key={parameter.label} {...parameter} status="normal" delay={index % 2 === 1} />)}
          </div>
        </div>

        {/* Scroll cue */}
        <div data-testid="landing-scroll-cue" className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 text-gray-600">
          <span className="text-[11px] uppercase tracking-widest"><Text>Scroll</Text></span>
          <ChevronDown className="w-4 h-4 animate-bounce" />
        </div>
      </section>

      {/* ══ STATS ══ */}
      <section className="py-20 relative">
        <div className="absolute inset-0 bg-gradient-to-b from-background to-teal-50 dark:to-teal-950/20" />
        <div className="relative max-w-6xl mx-auto px-6">
          <p className="mb-4 text-center text-xs text-slate-500"><Text>Angka pada halaman publik merupakan ilustrasi, bukan pembacaan kolam. Data operasional dan batas sesuai SOP tersedia setelah login dan integrasi perangkat.</Text></p>
          <div ref={statsRef} className="reveal stagger-children grid grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { num: 8, suffix: "", label: "Parameter Terukur", icon: <Droplets className="w-5 h-5" />, color: "from-blue-500 to-cyan-500" },
              { num: 1, suffix: "+", label: "Kolam/Tambak per Mitra", icon: <Fish className="w-5 h-5" />, color: "from-teal-500 to-emerald-500" },
              { num: 40, suffix: "%", label: "Hemat Energi", icon: <Zap className="w-5 h-5" />, color: "from-amber-500 to-orange-500" },
              { num: 38, suffix: "%", label: "Reduksi Emisi CO₂", icon: <Leaf className="w-5 h-5" />, color: "from-emerald-500 to-green-500" },
            ].map((s) => (
              <div key={s.label} className="group relative bg-white/5 border border-white/10 rounded-2xl p-6 text-center hover:bg-white/8 hover:border-white/20 transition-all duration-300 cursor-default overflow-hidden">
                <div className={`absolute inset-0 bg-gradient-to-br ${s.color} opacity-0 group-hover:opacity-5 transition-opacity duration-300`} />
                <div className={`inline-flex w-12 h-12 rounded-xl bg-gradient-to-br ${s.color} items-center justify-center mb-4 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                  {s.icon}
                </div>
                <div className="text-4xl font-black text-slate-900 mb-1">
                  <Counter target={s.num} suffix={s.suffix} />
                </div>
                <div className="text-sm text-gray-400"><Text>{s.label}</Text></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ WORKFLOW ══ */}
      <section className="py-24 relative overflow-hidden">
        <div className="blob blob-delay-2 absolute top-10 right-0 w-80 h-80 bg-violet-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="max-w-6xl mx-auto px-6">
          <div ref={workflowRef} className="reveal text-center mb-16">
            <div className="inline-flex items-center gap-2 bg-teal-500/10 border border-teal-500/20 text-teal-400 text-xs font-semibold px-4 py-2 rounded-full mb-5">
              <Activity className="w-3.5 h-3.5" /><Text> Alur Kerja Sistem
            </Text></div>
            <h2 className="text-3xl sm:text-4xl font-black text-white mb-4"><Text>
              Dari Sensor Hingga</Text>{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-emerald-400"><Text>Kontrol Aerator</Text></span>
            </h2>
            <p className="text-gray-400 text-sm max-w-lg mx-auto"><Text>
              Pipeline data terintegrasi yang menghubungkan sensor IoT, kecerdasan AI, hingga kontrol perangkat lapangan secara otomatis.
            </Text></p>
          </div>

          {/* Steps */}
          <div className="relative flex flex-col lg:flex-row items-stretch gap-0">
            {/* Connecting line (desktop) */}
            <div className="hidden lg:block absolute top-1/2 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-y-1/2 z-0" />

            {WORKFLOW.map((step, i) => (
              <div key={step.label} className="relative flex-1 flex flex-col items-center group z-10">
                {/* Connector dot (between cards) */}
                {i < WORKFLOW.length - 1 && (
                  <div className="hidden lg:flex absolute top-1/2 right-0 translate-x-1/2 -translate-y-1/2 w-7 h-7 items-center justify-center z-20">
                    <ArrowRight className="w-4 h-4 text-white/20 group-hover:text-teal-400 transition-colors duration-300" />
                  </div>
                )}
                <div
                  className="shimmer-hover relative w-full bg-white/5 border border-white/10 rounded-2xl p-6 flex flex-col items-center text-center gap-3 hover:bg-white/10 hover:border-white/20 hover:-translate-y-1 transition-all duration-300"
                  style={{ transitionDelay: `${i * 80}ms` }}
                >
                  {/* Step number */}
                  <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-white/10 flex items-center justify-center text-[10px] font-bold text-gray-500">
                    {i + 1}
                  </div>
                  {/* Icon */}
                  <div className={`w-14 h-14 bg-gradient-to-br ${step.color} rounded-2xl flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:shadow-xl transition-all duration-300`}>
                    {step.icon}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white"><Text>{step.label}</Text></p>
                    <p className="text-xs text-gray-500 mt-0.5"><Text>{step.desc}</Text></p>
                  </div>
                </div>
                {/* Mobile arrow */}
                {i < WORKFLOW.length - 1 && (
                  <div className="lg:hidden my-1">
                    <ChevronDown className="w-4 h-4 text-white/20" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ BENEFITS ══ */}
      <section className="py-24 relative">
        <div className="blob absolute bottom-0 left-1/3 w-96 h-96 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="max-w-6xl mx-auto px-6">
          <div ref={benefitsRef} className="reveal text-center mb-16">
            <div className="inline-flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold px-4 py-2 rounded-full mb-5">
              <Leaf className="w-3.5 h-3.5" /><Text> Keunggulan Sistem
            </Text></div>
            <h2 className="text-3xl sm:text-4xl font-black text-white mb-4"><Text>
              Teknologi Terdepan untuk</Text>{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-teal-400"><Text>
                Kolam/Tambak Modern
              </Text></span>
            </h2>
            <p className="text-gray-400 text-sm max-w-lg mx-auto"><Text>
              Solusi menyeluruh yang mengintegrasikan IoT, AI, dan sistem kontrol cerdas untuk hasil panen optimal.
            </Text></p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 stagger-children">
            {BENEFITS.map((b) => (
              <div
                key={b.title}
                className={`shimmer-hover reveal group relative bg-white/5 border border-white/10 rounded-2xl p-6 hover:bg-white/8 hover:border-white/20 hover:-translate-y-1.5 transition-all duration-400 cursor-default overflow-hidden`}
              >
                {/* Glow on hover */}
                <div className={`absolute inset-0 bg-gradient-to-br ${b.grad} opacity-0 group-hover:opacity-5 transition-opacity duration-300 rounded-2xl`} />

                <div className={`inline-flex w-11 h-11 bg-gradient-to-br ${b.grad} text-white rounded-xl items-center justify-center mb-4 shadow-lg ${b.glow} group-hover:scale-110 transition-transform duration-300`}>
                  {b.icon}
                </div>
                <h3 className="text-sm font-bold text-white mb-2"><Text>{b.title}</Text></h3>
                <p className="text-xs text-gray-400 leading-relaxed"><Text>{b.desc}</Text></p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ LIVE PARAMETERS ══ */}
      <section className="py-24 relative overflow-hidden">
        {/* Dark glass BG */}
        <div className="absolute inset-0 bg-gradient-to-b from-background via-teal-50 to-background dark:via-teal-950/30" />
        <div className="blob absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-teal-500/8 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-6xl mx-auto px-6">
          <div ref={paramsRef} className="reveal text-center mb-16">
            <div className="inline-flex items-center gap-2 bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-semibold px-4 py-2 rounded-full mb-5">
              <Activity className="w-3.5 h-3.5" />
              <span className="dot-pulse inline-block w-1.5 h-1.5 rounded-full bg-cyan-400 mr-1" /><Text>
              Contoh Sensor · Data Demo
            </Text></div>
            <h2 className="text-3xl sm:text-4xl font-black text-white mb-4"><Text>
              6 Parameter Sensor & Status</Text>{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-teal-400"><Text>
                Dipantau Real-Time
              </Text></span>
            </h2>
            <p className="text-gray-400 text-sm max-w-lg mx-auto"><Text>
              Angka pada halaman publik merupakan ilustrasi, bukan pembacaan kolam. Data operasional dan batas sesuai SOP tersedia setelah login dan integrasi perangkat.
            </Text></p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 stagger-children">
            {PARAMS.map((p) => (
              <div key={p.label} className={`reveal group relative bg-white/5 border border-white/10 rounded-2xl p-5 text-center hover:bg-white/8 hover:border-white/20 transition-all duration-300 hover:-translate-y-1 overflow-hidden cursor-default`}>
                {/* Ring glow */}
                <div className={`absolute -inset-px rounded-2xl ring-1 ${p.ring} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />

                {/* Live dot */}
                <div className="flex justify-end mb-3">
                  <div className="relative flex">
                    <span className={`w-2 h-2 rounded-full ${p.color.replace("text-", "bg-")} dot-pulse`} />
                  </div>
                </div>

                <div className={`inline-flex w-10 h-10 bg-white/10 rounded-xl items-center justify-center mb-3 ${p.color} group-hover:scale-110 transition-transform duration-300`}>
                  {p.icon}
                </div>
                <div className="flex items-baseline justify-center gap-1 mb-1">
                  <span className={`text-2xl font-black ${p.color}`}>{p.value}</span>
                  <span className="text-xs text-gray-500">{p.unit}</span>
                </div>
                <p className="text-[11px] text-gray-500 font-medium"><Text>{p.label}</Text></p>
                <div className="mt-2.5 h-1 bg-white/5 rounded-full overflow-hidden">
                  <div className={`h-full bg-gradient-to-r ${p.color.includes("blue") ? "from-blue-500 to-cyan-500" : p.color.includes("violet") ? "from-violet-500 to-purple-500" : p.color.includes("indigo") ? "from-indigo-500 to-blue-500" : p.color.includes("teal") ? "from-teal-500 to-emerald-500" : p.color.includes("cyan") ? "from-cyan-500 to-teal-500" : p.color.includes("emerald") ? "from-emerald-500 to-green-500" : p.color.includes("orange") ? "from-orange-500 to-amber-500" : "from-green-500 to-teal-500"} rounded-full transition-all duration-1000`}
                    style={{ width: "72%" }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ CTA ══ */}
      <section className="py-28 relative overflow-hidden">
        {/* Animated glow rings */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-[600px] h-[600px] rounded-full border border-teal-500/10" />
          <div className="absolute w-[400px] h-[400px] rounded-full border border-emerald-500/15" />
          <div className="absolute w-[200px] h-[200px] rounded-full border border-teal-400/20 glow-border" />
          <div className="absolute w-[600px] h-[600px] rounded-full bg-teal-500/5 blur-3xl" />
        </div>

        <div ref={ctaRef} className="reveal relative max-w-3xl mx-auto px-6 text-center">
          <div className="inline-flex w-16 h-16 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl items-center justify-center mb-8 shadow-2xl shadow-emerald-500/30 mx-auto">
            <CheckCircle className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-3xl sm:text-5xl font-black text-white mb-5 leading-tight"><Text>
            Mulai Monitor Kolam/Tambak</Text>{" "}
            <span className="text-transparent bg-clip-text animate-gradient-x bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400"><Text>
              Anda Sekarang
            </Text></span>
          </h2>
          <p className="text-gray-400 text-base mb-10 max-w-xl mx-auto leading-relaxed"><Text>
            Bergabunglah dengan sistem monitoring cerdas EBII Green System. Pilih role Anda dan mulai pantau kualitas air kolam/tambak secara real-time.
          </Text></p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/login"
              className="group relative inline-flex items-center justify-center gap-2 font-bold px-10 py-4 rounded-2xl overflow-hidden text-white"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-500 to-teal-500 group-hover:from-emerald-400 group-hover:to-teal-400 transition-all duration-300" />
              <div className="absolute inset-0 blur-xl bg-gradient-to-r from-emerald-500 to-teal-500 opacity-60 scale-110" />
              <span className="relative flex items-center gap-2"><Text>
                Masuk Dashboard
                </Text><ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-200" />
              </span>
            </Link>
            <Link
              href="/guest"
              className="inline-flex items-center justify-center gap-2 font-semibold px-8 py-4 rounded-2xl border border-white/15 bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white transition-all duration-300"
            ><Text>
              Demo Tamu
            </Text></Link>
          </div>

          {/* Trust badges */}
          <div className="flex flex-wrap items-center justify-center gap-6 mt-14 text-gray-600">
            {[
              { icon: <Shield className="w-3.5 h-3.5" />, text: "Frontend Prototype" },
              { icon: <Leaf className="w-3.5 h-3.5" />, text: "Eco-Friendly Tech" },
              { icon: <Cpu className="w-3.5 h-3.5" />, text: "IoT + AI Powered" },
            ].map((b) => (
              <div key={b.text} className="flex items-center gap-1.5 text-xs">
                <span className="text-gray-500">{b.icon}</span>
                {b.text}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ FOOTER ══ */}
      <footer className="border-t border-white/5 py-10">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-5">
          <BrandLogo className="w-48" />
          <p className="text-xs text-gray-600 text-center"><Text>
            © 2026 EBII — Intelligent Technology for Sustainable Aquaculture
          </Text></p>
          <div className="flex items-center gap-1.5 text-xs">
            <Leaf className="w-3 h-3 text-emerald-500" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-teal-400 font-semibold"><Text>Eco-Friendly Tech</Text></span>
          </div>
        </div>
      </footer>
    </div>
  );
}
