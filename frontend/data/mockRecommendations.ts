export type RiskLevel = "Normal" | "Rendah" | "Sedang" | "Tinggi";

export interface AIRecommendation {
  id: string;
  pondId: string;
  pondName: string;
  detectedProblem: string;
  causedBy: string[];
  riskLevel: RiskLevel;
  actions: string[];
  estimatedImpact: string;
  timestamp: string;
}

export const MOCK_RECOMMENDATIONS: AIRecommendation[] = [
  {
    id: "rec-001",
    pondId: "pond-002",
    pondName: "Tambak Sekuro B",
    detectedProblem: "Kadar Amonia Tinggi & Nilai Acid Rendah",
    causedBy: ["Ammonia: 1.12 mg/L (Bahaya)", "Acid: 6.1 (di bawah normal)", "pH: 6.6 (Warning)"],
    riskLevel: "Tinggi",
    actions: [
      "Segera tingkatkan aerasi — nyalakan aerator tambahan",
      "Kurangi jumlah pakan 30-40% selama 2-3 hari",
      "Lakukan penggantian air 15-20% dari volume kolam",
      "Tambahkan probiotik untuk mempercepat degradasi amonia",
      "Monitor kadar amonia setiap 2 jam",
    ],
    estimatedImpact: "Penurunan amonia 40-60% dalam 24-48 jam jika tindakan dilakukan segera",
    timestamp: "2026-05-26T08:00:00",
  },
  {
    id: "rec-002",
    pondId: "pond-002",
    pondName: "Tambak Sekuro B",
    detectedProblem: "pH Air & Nilai Alkali Cenderung Rendah",
    causedBy: ["pH: 6.6 (Warning)", "Alkali: 6.3 (di bawah normal)", "Ammonia tinggi memperparah kondisi"],
    riskLevel: "Sedang",
    actions: [
      "Tambahkan kapur dolomit atau CaCO3 untuk menaikkan pH dan alkali",
      "Dosis rekomendasi: 50-100 kg/ha tergantung tingkat keasaman",
      "Periksa alkalinitas total air tambak secara manual",
      "Hindari pemberian pupuk nitrogen sementara",
    ],
    estimatedImpact: "Stabilisasi pH ke rentang 7.0-7.5 dan alkali 7.0-8.0 dalam 12-24 jam",
    timestamp: "2026-05-26T07:30:00",
  },
  {
    id: "rec-003",
    pondId: "pond-001",
    pondName: "Tambak Sekuro A",
    detectedProblem: "Peningkatan Amonia Terpantau",
    causedBy: ["Ammonia: 0.58 mg/L (Warning, puncak 3 jam lalu)", "Tren meningkat sejak 5 jam terakhir"],
    riskLevel: "Rendah",
    actions: [
      "Pantau kadar amonia lebih sering (setiap 3 jam)",
      "Kurangi pakan 10-15% sebagai tindakan pencegahan",
      "Pastikan aerator berjalan optimal",
      "Periksa kepadatan udang — pertimbangkan pengurangan jika perlu",
    ],
    estimatedImpact: "Pencegahan peningkatan lanjutan, stabilisasi dalam 12 jam",
    timestamp: "2026-05-26T05:00:00",
  },
  {
    id: "rec-004",
    pondId: "pond-001",
    pondName: "Tambak Sekuro A",
    detectedProblem: "Sinyal IoT Melemah",
    causedBy: ["Signal Strength: 83% (turun dari 89%)", "Potensi gangguan konektivitas sensor"],
    riskLevel: "Rendah",
    actions: [
      "Periksa kondisi fisik antena sensor IoT",
      "Bersihkan panel sensor dari kotoran atau endapan",
      "Verifikasi koneksi jaringan di lokasi tambak",
      "Hubungi teknisi jika sinyal terus menurun",
    ],
    estimatedImpact: "Pemulihan sinyal ke >87% setelah pengecekan perangkat",
    timestamp: "2026-05-26T06:00:00",
  },
  {
    id: "rec-005",
    pondId: "pond-003",
    pondName: "Tambak Sekuro C",
    detectedProblem: "Kondisi Air Optimal — Rekomendasi Pemeliharaan",
    causedBy: ["Semua parameter dalam batas normal", "pH: 8.0, Alkali: 8.2, Acid: 7.3, Amonia: 0.30"],
    riskLevel: "Normal",
    actions: [
      "Pertahankan jadwal pemberian pakan saat ini",
      "Lanjutkan program probiotik mingguan",
      "Dokumentasikan kondisi optimal ini sebagai baseline",
      "Jadwalkan pemeriksaan rutin minggu depan",
    ],
    estimatedImpact: "Pertahankan produktivitas optimal dan efisiensi pakan tinggi",
    timestamp: "2026-05-26T08:00:00",
  },
  {
    id: "rec-006",
    pondId: "pond-002",
    pondName: "Tambak Sekuro B",
    detectedProblem: "Nilai Acid Rendah & Efisiensi Aerasi Menurun",
    causedBy: ["Acid: 6.1 (di bawah normal 6.5)", "Suhu: 29.7°C (mendekati batas atas optimal)", "Kepadatan plankton tinggi diduga"],
    riskLevel: "Sedang",
    actions: [
      "Tambah durasi operasi aerator menjadi 24 jam penuh sementara",
      "Periksa kondisi impeller aerator",
      "Pertimbangkan penambahan kincir air di zona tengah kolam",
      "Lakukan pengukuran parameter di berbagai titik untuk cek distribusi",
    ],
    estimatedImpact: "Peningkatan nilai Acid 0.3-0.5 poin dalam 6 jam dengan aerasi optimal",
    timestamp: "2026-05-26T07:00:00",
  },
];

export function getRecommendationsForPond(pondId: string): AIRecommendation[] {
  return MOCK_RECOMMENDATIONS.filter((r) => r.pondId === pondId);
}

export function getHighRiskRecommendations(): AIRecommendation[] {
  return MOCK_RECOMMENDATIONS.filter((r) => r.riskLevel === "Tinggi" || r.riskLevel === "Sedang");
}
