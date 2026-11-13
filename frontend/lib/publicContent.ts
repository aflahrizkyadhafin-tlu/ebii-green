export interface PublicFeatureItem {
  id: string;
  title: string;
  description: string;
  badge: string;
  highlights: string[];
}

export interface PublicParameterItem {
  id: string;
  label: string;
  value: number;
  unit: string;
  group: "water" | "nitrogen" | "connection";
  description: string;
}

export interface TimelineStep {
  step: string;
  title: string;
  description: string;
  position: "top" | "bottom";
}

export interface MonitoringStage {
  step: string;
  title: string;
  description: string;
  tag: string;
}

export interface GuideInsightItem {
  category: string;
  title: string;
  summary: string;
  href: string;
}

export interface FaqItem {
  id: string;
  category: "platform" | "iot" | "parameter" | "ai-energi";
  question: string;
  answer: string;
}

export const TIMELINE_STEPS: TimelineStep[] = [
  {
    step: "01",
    title: "Akuisisi sensor & meter",
    description: "Delapan parameter kualitas air, sinyal perangkat, dan meter listrik aerator dicatat berkala dari kolam.",
    position: "bottom",
  },
  {
    step: "02",
    title: "Transmisi aman 30 detik",
    description: "Gateway IoT mengirim telemetri lewat MQTT over WSS atau HTTPS dengan proteksi duplikasi data.",
    position: "top",
  },
  {
    step: "03",
    title: "Analisis AI & proyeksi",
    description: "Sistem mengevaluasi rekomendasi tindakan, prediksi snapshot, dan peramalan deret waktu berbasis tren.",
    position: "bottom",
  },
  {
    step: "04",
    title: "Tindak lanjut & notifikasi",
    description: "Peringatan WhatsApp dan ringkasan operasional membantu petugas mengambil keputusan lebih cepat.",
    position: "top",
  },
];

export const ECOSYSTEM_PILLARS: string[] = [
  "Pemantauan kualitas air dan sinyal perangkat dalam satu tampilan",
  "Deteksi dini penyimpangan berdasarkan threshold per kolam",
  "Pelacakan konsumsi listrik aerator dan estimasi emisi karbon",
  "Panduan kualitas air berbasis rujukan untuk empat profil komoditas",
  "Pemisahan akses yang jelas antara Admin Mitra dan Petambak",
];

export const MONITORING_STAGES: MonitoringStage[] = [
  {
    step: "01",
    title: "Pembacaan Sensor",
    description: "Suhu, pH, DO, salinitas, amonia, nitrit, nitrat, dan RSSI direkam dengan waktu ukur presisi.",
    tag: "8 Parameter",
  },
  {
    step: "02",
    title: "Grafik & Ekspor",
    description: "Bandingkan tren antarperiode serta unduh laporan resmi CSV, Excel, dan PDF.",
    tag: "Riwayat",
  },
  {
    step: "03",
    title: "Analisis AI",
    description: "Tinjau rekomendasi aturan, prediksi kondisi terkini, peramalan, dan evaluasi MAE.",
    tag: "3 Ruang AI",
  },
  {
    step: "04",
    title: "Energi & Karbon",
    description: "Baca jam operasi aerator, kWh meter kumulatif, biaya listrik, dan estimasi CO₂e.",
    tag: "Efisiensi",
  },
  {
    step: "05",
    title: "Logbook & Kalibrasi",
    description: "Catat siklus tebar-panen, pakan, biaya, perawatan alat, serta skala koreksi sensor.",
    tag: "Operasional",
  },
  {
    step: "06",
    title: "WhatsApp & Brush",
    description: "Terima peringatan otomatis, konfirmasi lewat pesan, dan kontrol brush berpengaman.",
    tag: "Tindak Lanjut",
  },
];

export const DEMO_PARAMETERS: PublicParameterItem[] = [
  { id: "temp", label: "Suhu air", value: 28.5, unit: "°C", group: "water", description: "Pantau perubahan kondisi termal air." },
  { id: "ph", label: "pH", value: 7.4, unit: "", group: "water", description: "Amati keseimbangan pH sepanjang waktu." },
  { id: "do", label: "DO", value: 6.2, unit: "mg/L", group: "water", description: "Ikuti kadar oksigen terlarut di kolam." },
  { id: "salinity", label: "Salinitas", value: 0.5, unit: "ppt", group: "water", description: "Cocokkan kadar garam dengan komoditas." },
  { id: "ammonia", label: "Amonia (NH₃)", value: 0.002, unit: "mg/L", group: "nitrogen", description: "Perhatikan amonia bebas dan perubahan nilainya." },
  { id: "nitrate", label: "Nitrat (NO₃)", value: 15, unit: "mg/L", group: "nitrogen", description: "Lihat tren nitrat bersama senyawa nitrogen lain." },
  { id: "nitrite", label: "Nitrit (NO₂)", value: 0.01, unit: "mg/L", group: "nitrogen", description: "Pantau nitrit untuk meninjau kondisi air." },
  { id: "signal", label: "Signal", value: -65, unit: "dBm", group: "connection", description: "Periksa kekuatan sinyal koneksi perangkat." },
];

export const PARAMETER_FILTERS: readonly [string, string][] = [
  ["all", "Semua parameter"],
  ["water", "Kondisi air"],
  ["nitrogen", "Senyawa nitrogen"],
  ["connection", "Konektivitas"],
];

export const APP_SHOWCASE_FEATURES: PublicFeatureItem[] = [
  {
    id: "monitoring",
    title: "Monitoring Sensor & Status Air",
    description: "Lihat delapan parameter kualitas air, sinyal RSSI, dan status kolam yang dihitung otomatis dari threshold.",
    badge: "Inti",
    highlights: ["Pembaruan realtime MQTT WSS atau polling HTTPS 30 detik", "Presisi tiga desimal untuk senyawa nitrogen terukur"],
  },
  {
    id: "charts",
    title: "Grafik Gabungan & Ekspor Laporan",
    description: "Amati perubahan suhu, pH, DO, hingga energi listrik pada rentang waktu pilihan lalu ekspor ke CSV, Excel, atau PDF.",
    badge: "Analisis",
    highlights: ["Mode grafik garis, area, atau batang dengan zoom interaktif", "Format laporan seragam mencakup 8 sensor & meter kumulatif"],
  },
  {
    id: "ai",
    title: "Rekomendasi, Prediksi & Peramalan AI",
    description: "Pisahkan rekomendasi aturan, estimasi snapshot saat ini, dan peramalan time-series 30 menit hingga 6 hari.",
    badge: "AI Insight",
    highlights: ["Validasi kronologis MAE terhadap baseline nilai terakhir", "Penjelasan transparan tanpa persentase kepercayaan buatan"],
  },
  {
    id: "energy",
    title: "Aerator Intelligence & Jejak Karbon",
    description: "Catat tegangan, arus, daya aktif, faktor daya, dan energi kumulatif aerator beserta estimasi emisi CO₂e.",
    badge: "Green System",
    highlights: ["Deteksi anomali beban rendah/tinggi & operasi di luar jadwal", "Konfigurasi tarif listrik dan faktor emisi dengan rujukan sumber"],
  },
  {
    id: "farmer",
    title: "Tampilan Sederhana & Bot WhatsApp",
    description: "Petambak dapat beralih ke antarmuka ponsel yang ringkas dan menanyakan status kolam lewat WhatsApp terdaftar.",
    badge: "Petambak",
    highlights: ["Navigasi bawah ramah sentuhan di layar ponsel maupun desktop", "Konfirmasi peringatan dan ringkasan kondisi langsung lewat WhatsApp"],
  },
];

export const GUIDE_INSIGHTS: GuideInsightItem[] = [
  {
    category: "Kualitas Air",
    title: "Memahami Hubungan Suhu, pH, dan Fraksi Amonia Bebas (NH₃)",
    summary: "Mengapa kenaikan pH dan suhu memperbesar fraksi NH₃ toksik, serta pentingnya menyamakan basis TAN dan NH₃-N saat evaluasi.",
    href: "/panduan",
  },
  {
    category: "Komoditas",
    title: "Batas Rujukan Nila Tawar, Nila Salin, Lele, dan Vaname Payau",
    summary: "Bandingkan pita Ideal, Normal, Waspada, dan Kritis beserta sumber resmi SRAC, KKP, FAO, BSIP, dan Permen KP 75/2016.",
    href: "/panduan",
  },
  {
    category: "IoT & Energi",
    title: "Protokol Telemetri 30 Detik, Kalibrasi, dan Audit Energi Aerator",
    summary: "Pelajari cara kerja gateway MQTT WSS/HTTPS, idempotensi buffer, kontrol brush berpengaman, dan pembacaan meter kWh.",
    href: "/teknologi",
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: "faq-access",
    category: "platform",
    question: "Siapa saja yang dapat menggunakan EBII Green System?",
    answer: "Platform menyediakan peran Admin Mitra untuk mengelola multi-mitra, kolam, perangkat, dan user, serta peran Petambak dengan tampilan sederhana atau detail sesuai izin kolam yang ditetapkan.",
  },
  {
    id: "faq-demo",
    category: "platform",
    question: "Apakah saya bisa mencoba platform tanpa akun terdaftar?",
    answer: "Ya. Halaman Demo Tamu menampilkan contoh data sensor, tur fitur AI, serta simulasi energi yang diberi label Data Demo tanpa membuka data kolam operasional pengguna.",
  },
  {
    id: "faq-iot",
    category: "iot",
    question: "Bagaimana perangkat logger terhubung ke server EBII?",
    answer: "Perangkat dapat mengirim payload JSON setiap 30 detik melalui HTTPS POST (/api/iot/telemetry) atau broker MQTT over WSS (wss://ebii.sivia.web.id/mqtt) dengan verifikasi TLS dan token perangkat.",
  },
  {
    id: "faq-missing",
    category: "parameter",
    question: "Apa yang terjadi jika satu sensor gagal membaca data?",
    answer: "Sistem tidak pernah merekayasa nilai pengganti. Parameter yang tidak terbaca ditampilkan sebagai Belum ada data dan status kolam dinilai hanya dari data yang tersedia dan masih segar.",
  },
  {
    id: "faq-guide",
    category: "parameter",
    question: "Apakah batas pada Panduan Kualitas Air langsung mengubah alarm kolam?",
    answer: "Panduan Kualitas Air berfungsi sebagai rujukan operasional berbasis literatur untuk empat komoditas. Status dan alarm aktual dashboard tetap mengikuti threshold per kolam yang diatur oleh admin.",
  },
  {
    id: "faq-ai-energy",
    category: "ai-energi",
    question: "Bagaimana EBII menghitung peramalan AI dan estimasi emisi karbon?",
    answer: "Peramalan dievaluasi dengan kesalahan absolut rata-rata (MAE) pada 25% data terbaru terhadap baseline nilai terakhir. Estimasi emisi dihitung dari kWh meter aktual dikalikan faktor emisi wilayah yang dikonfigurasi.",
  },
];

export const IOT_SENSOR_SPECS: { name: string; unit: string; detail: string }[] = [
  { name: "Suhu air (temperature)", unit: "°C", detail: "Pembacaan kondisi termal air secara berkala" },
  { name: "Derajat keasaman (ph)", unit: "0–14", detail: "Keseimbangan asam-basa air kolam" },
  { name: "Oksigen terlarut (do)", unit: "mg/L", detail: "Kecukupan oksigen terlarut untuk respirasi" },
  { name: "Salinitas (salinity)", unit: "ppt", detail: "Kadar garam terukur sesuai profil komoditas" },
  { name: "Amonia bebas (ammonia)", unit: "mg/L", detail: "Pemantauan amonia bebas dan bentuk nitrogen" },
  { name: "Nitrit (nitrite)", unit: "mg/L", detail: "Indikator beban nitrifikasi dan toksisitas" },
  { name: "Nitrat (nitrate)", unit: "mg/L", detail: "Akumulasi senyawa nitrogen akhir dalam air" },
  { name: "Kekuatan sinyal (signalDbm)", unit: "dBm", detail: "RSSI perangkat tanpa konversi persentase buatan" },
];

export const IOT_METER_SPECS: { name: string; unit: string; detail: string }[] = [
  { name: "Tegangan listrik (voltage)", unit: "V", detail: "Stabilitas suplai tegangan panel aerator" },
  { name: "Arus beban (current)", unit: "A", detail: "Arus aktual motor kincir / blower" },
  { name: "Daya aktif (power)", unit: "W", detail: "Daya kerja aktual peralatan aerasi" },
  { name: "Meter kumulatif (energy)", unit: "kWh", detail: "Akumulasi konsumsi energi listrik terukur" },
  { name: "Faktor daya (powerFactor)", unit: "PF", detail: "Efisiensi daya listrik pada instalasi kolam" },
  { name: "Frekuensi jaringan (frequently)", unit: "Hz", detail: "Frekuensi sistem kelistrikan terpasang" },
];

export const EBII_VALUES: { code: string; title: string; subtitle: string; description: string }[] = [
  {
    code: "T",
    title: "Terukur",
    subtitle: "Data Apa Adanya",
    description: "Pembacaan kosong tetap berstatus Belum ada data tanpa angka buatan atau persentase fiktif.",
  },
  {
    code: "A",
    title: "Akurat",
    subtitle: "Kalibrasi Terkendali",
    description: "Koefisien pengali dan koreksi tambah sensor hanya diterapkan pada pembacaan baru dengan riwayat tercatat.",
  },
  {
    code: "N",
    title: "Nyata",
    subtitle: "Telemetri Langsung",
    description: "Dukungan MQTT over WSS dan HTTPS 30 detik dengan penyimpanan persisten serta anti-duplikasi.",
  },
  {
    code: "G",
    title: "Green",
    subtitle: "Efisiensi Energi",
    description: "Pemantauan kWh aerator, jadwal operasi, dan estimasi emisi CO₂e untuk budidaya lebih hemat daya.",
  },
  {
    code: "G",
    title: "Gampang",
    subtitle: "Ramah Petambak",
    description: "Tampilan Sederhana khusus ponsel dan bantuan bot WhatsApp memudahkan operator di tepi kolam.",
  },
  {
    code: "U",
    title: "Utuh",
    subtitle: "Akses Terlindungi",
    description: "Sesi HttpOnly, isolasi hak akses per mitra dan kolam, serta pemisahan tegas mode tamu dan data operasional.",
  },
];
