export const PETAMBAK_STEPS = [
  { path: "/dashboard", target: "pond-select", title: "Pilih kolam yang akan diperiksa", action: "Pilih Mitra dan Kolam/Tambak di bagian ini. Pilihan kolam tetap digunakan saat berpindah menu.", result: "Nama kolam menentukan sensor, peringatan, dan catatan yang ditampilkan." },
  { path: "/dashboard", target: "pond-condition", title: "Periksa kondisi air", action: "Baca nilai, satuan, batas, dan waktu pengukuran. Perlu perhatian berarti ada parameter melewati batas kolam.", result: "Data lama, belum terukur, atau koneksi terganggu perlu diperiksa sebelum menyimpulkan kondisi air." },
  { path: "/dashboard/sensors", target: "sensor-filters", title: "Lihat riwayat pengukuran", action: "Pilih parameter, sumber data, dan periode. Gunakan periode Kustom untuk memilih tanggal serta waktu mulai dan akhir dalam WIB.", result: "Grafik periode dan tabel mengikuti pilihan Anda. Grafik realtime menampilkan pembacaan terbaru dari sumber yang dipilih." },
  { path: "/dashboard/sensors", target: "manual-reading", title: "Catat hasil ukur lapangan", action: "Tekan Input manual, isi waktu, hasil ukur, dan catatan singkat, lalu tekan Simpan. Periksa satuannya; parameter yang tidak diukur boleh dikosongkan.", result: "Catatan baru muncul pada sumber Pengukuran manual. Untuk mencoba, tutup panduan dahulu; tidak ada contoh data yang otomatis disimpan." },
  { path: "/dashboard/alerts", target: "workspace-content", title: "Tanggapi peringatan", action: "Baca detail alarm. Gunakan Terima alarm untuk menandai bahwa petugas sudah membaca, lalu catat tindak lanjut sesuai pemeriksaan di lapangan.", result: "Menerima alarm tidak berarti kondisi air sudah pulih. Alarm pulih mengikuti hasil pembacaan berikutnya." },
  { path: "/dashboard/logbook", target: "workspace-content", title: "Catat kegiatan budidaya nila", action: "Pilih siklus yang sedang berjalan. Jika belum ada, buat siklus dengan data tebar yang sebenarnya. Gunakan Catat kegiatan untuk pakan, kematian, sampling, atau panen.", result: "Periksa tanggal, jumlah, dan satuan sebelum Simpan. Ringkasan budidaya dihitung dari catatan yang tersimpan." },
  { path: "/dashboard/ai-recommendation", target: "workspace-content", title: "Baca saran tindakan", action: "Buka rekomendasi untuk mengetahui prioritas pemeriksaan. Cocokkan saran dengan pengukuran terbaru dan kondisi lapangan.", result: "Saran memakai data dan batas kolam yang dipilih. Jika data belum cukup atau sudah lama, lengkapi pengukuran terlebih dahulu." },
  { path: "/dashboard/graphs", target: "workspace-content", title: "Bandingkan perubahan antarparameter", action: "Pilih periode pada Grafik Gabungan. Perbesar grafik dengan tombol + atau dua jari. Ketuk titik untuk nilai, dan gunakan Layar penuh jika perlu.", result: "Enam panel membantu membaca nitrogen, kondisi air, beban listrik, kondisi listrik, energi, dan sinyal. Sumber simulasi listrik selalu diberi label." },
  { path: "/dashboard/ai-forecast", target: "workspace-content", title: "Baca peramalan dan akurasinya", action: "Pilih sumber, parameter, dan waktu ramalan yang diperlukan. Baca hasil, galat, dan jumlah pengukuran evaluasi. Simpan peramalan hanya jika memang diperlukan.", result: "Ramalan membantu pemeriksaan, bukan kepastian. Akurasi belum tersedia jika pasangan hasil ramalan dan pengukuran aktual belum cukup." },
  { path: "/dashboard", target: "farmer-navigation", title: "Gunakan urutan harian yang sederhana", action: "Periksa air, tanggapi peringatan, lalu catat kegiatan. Pada tampilan Sederhana, gunakan navigasi bawah dan Lainnya. Pada tampilan Detail, gunakan menu samping atau tombol Menu di layar kecil.", result: "Tampilan Sederhana berukuran mobile. Tampilan Detail menggunakan layout website dengan menu samping di layar besar. Panduan bisa dibuka lagi kapan saja melalui tombol Panduan." },
] as const;

export type GuideProgress = { step: number; completed: boolean };
export function readGuideProgress(raw: string | null): GuideProgress {
  try {
    const value: unknown = JSON.parse(raw ?? "null");
    if (value && typeof value === "object" && "step" in value && "completed" in value &&
      Number.isInteger(value.step) && typeof value.step === "number" && value.step >= 0 && value.step < PETAMBAK_STEPS.length &&
      typeof value.completed === "boolean") return { step: value.step, completed: value.completed };
  } catch { /* Storage may contain an older or incomplete value. */ }
  return { step: 0, completed: false };
}
