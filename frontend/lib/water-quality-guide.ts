export type GuideRange = readonly [number, number];
export type GuideParameter = "temperature" | "ph" | "do" | "salinity" | "ammonia" | "nitrite" | "nitrate";
export type GuideRule = {
  ideal: GuideRange; normal: GuideRange; warning: GuideRange;
  reference: string; sources: string[];
};
export type GuideProfile = {
  id: string; name: string; species: string; scope: string; note: string; exampleSalinity: number;
  rules: Record<GuideParameter, GuideRule>;
};
export type GuideBand = { min: number; max: number; minInclusive: boolean; maxInclusive: boolean };

export const GUIDE_SOURCES: Record<string, { title: string; url: string }> = {
  tilapia: { title: "SRAC 282 · Tank Culture of Tilapia, 2009, hlm. 5", url: "https://extension.rwfm.tamu.edu/wp-content/uploads/sites/8/2013/09/SRAC-Publication-No.-282-Tank-Culture-of-Tilapia.pdf#page=5" },
  nila: { title: "Dinas Perikanan Lumajang · Pembesaran nila di kolam terpal", url: "https://diskan.lumajangkab.go.id/berita-perangkat-daerah/kategori/umum/n-483/komplit-begini-cara-budidaya-ikan-nila-di-kolam-terpal" },
  srikandi: { title: "KKP · Petunjuk Teknis Budidaya Ikan Nila Srikandi, 2022", url: "https://perpustakaan.kkp.go.id/knowledgerepository/index.php?id=1074407&p=show_detail" },
  lele: { title: "FAO · Manual on African magur culture, Tabel I", url: "https://www.fao.org/4/AC379E/AC379E02.htm" },
  freshwater: { title: "BSIP Pertanian · Petunjuk teknis budidaya ikan di lahan rawa, Tabel 2", url: "https://repository.pertanian.go.id/bitstreams/cf16918d-cd96-4943-b9b0-81c1f5df131f/download" },
  shrimp: { title: "Permen KP 75/2016 · Tabel 2, air pemeliharaan", url: "https://peraturan.bpk.go.id/Home/Download/151147/Permen%20KKP%20Nomor%2075%20Tahun%202016.pdf#page=10" },
  shrimpN: { title: "Valencia-Castañeda dkk., 2019 · Toksisitas nitrogen pada vaname", url: "https://doi.org/10.1016/j.etap.2019.05.002" },
  ammonia: { title: "Florida DEP · Kesetimbangan NH₃, TAN, pH, suhu, dan salinitas", url: "https://floridadep.gov/sites/default/files/unnh3sop.pdf" },
  wifi: { title: "Cisco · Site survey WLAN dan RSSI", url: "https://www.cisco.com/c/en/us/support/docs/wireless/5500-series-wireless-controllers/116057-site-survey-guidelines-wlan-00.html" },
};

export const GUIDE_PARAMETERS: Record<GuideParameter, { label: string; unit: string; domain: GuideRange; note: string; action: string }> = {
  temperature: { label: "Suhu", unit: "°C", domain: [-10, 60], note: "Suhu memengaruhi nafsu makan, kebutuhan oksigen, dan fraksi NH₃.", action: "Periksa perubahan pagi–sore, kedalaman air, dan naungan. Hindari perubahan suhu mendadak." },
  ph: { label: "pH", unit: "pH", domain: [0, 14], note: "pH tinggi meningkatkan fraksi NH₃ pada TAN yang sama.", action: "Ukur pagi dan sore. Periksa alkalinitas dan plankton sebelum melakukan koreksi pH." },
  do: { label: "Oksigen terlarut (DO)", unit: "mg O₂/L", domain: [0, Infinity], note: "Kategori DO menilai kecukupan oksigen. Supersaturasi perlu pemeriksaan persen saturasi bersama suhu dan salinitas.", action: "Saat DO rendah, periksa aerasi dan catu daya segera. Amati ikan menjelang subuh dan sesuaikan pakan bersama petugas." },
  salinity: { label: "Salinitas", unit: "ppt", domain: [0, Infinity], note: "Target salinitas mengikuti strain, aklimatisasi, dan keseimbangan mineral.", action: "Konfirmasi dengan refraktometer. Perubahan salinitas dilakukan bertahap sesuai SOP komoditas." },
  ammonia: { label: "NH₃ bebas", unit: "mg NH₃/L", domain: [0, Infinity], note: "NH₃ bebas dan TAN mempunyai basis konsentrasi berbeda. Konversi ke NH₃-N memakai faktor 14/17.", action: "Konfirmasi hasil uji, pH, suhu, sisa pakan, dan fungsi biofilter. Gunakan bentuk kimia yang sama saat membandingkan batas." },
  nitrite: { label: "Nitrit nitrogen (NO₂-N)", unit: "mg N/L", domain: [0, Infinity], note: "Batas tabel memakai NO₂-N. Nilai NO₂ = NO₂-N × 46/14. Toksisitas dipengaruhi klorida dan salinitas.", action: "Periksa biofilter, DO, dan beban pakan. Konfirmasi klorida melalui uji pembanding sebelum penanganan." },
  nitrate: { label: "Nitrat nitrogen (NO₃-N)", unit: "mg N/L", domain: [0, Infinity], note: "Batas tabel memakai NO₃-N. Nilai NO₃ = NO₃-N × 62/14. Nilai yang meningkat menunjukkan akumulasi nitrogen.", action: "Tinjau tren beberapa hari, pengelolaan padatan, biofilter, dan pergantian air yang sesuai SOP." },
};

const fishNitrite: GuideRule = {
  ideal: [0, 0.05], normal: [0, 0.1], warning: [0, 0.5],
  reference: "Target pencegahan EBII. SRAC membahas risiko NO₂-N di atas 5 mg/L pada klorida rendah. FAO mencantumkan 0,5 mg/L untuk benih lanjut lele.", sources: ["tilapia", "lele"],
};
const fishNitrate: GuideRule = {
  ideal: [0, 25], normal: [0, 50], warning: [0, 100],
  reference: "Target pencegahan EBII. SRAC melaporkan risiko akumulasi NO₃-N 300–400 mg/L pada RAS nila. FAO mencantumkan 100 mg/L untuk benih lanjut lele.", sources: ["tilapia", "lele"],
};

export const GUIDE_PROFILES: GuideProfile[] = [
  { id: "nila-tawar", name: "Nila air tawar", species: "Oreochromis niloticus", scope: "Pembesaran di kolam air tawar", exampleSalinity: 0,
    note: "Profil untuk nila air tawar. Target salinitas dipilih konservatif untuk ikan yang dipelihara pada air tawar.",
    rules: {
      temperature: { ideal: [27, 29], normal: [25, 32], warning: [23, 34], reference: "SRAC menyebut pertumbuhan optimum 27–29 °C dan pertumbuhan yang masih layak sekitar 25–32 °C.", sources: ["tilapia"] },
      ph: { ideal: [7, 8], normal: [6.5, 8.5], warning: [6, 9], reference: "Rentang pemeliharaan 6,5–8,5 digunakan dalam panduan Dinas Perikanan. SRAC menyarankan pH minimal 6,8 untuk biofilter RAS.", sources: ["nila", "tilapia"] },
      do: { ideal: [5, Infinity], normal: [3, Infinity], warning: [2, Infinity], reference: "SRAC menyarankan operasi sekitar 5,0–7,5 mg/L. Panduan kolam menggunakan minimum 3 mg/L.", sources: ["tilapia", "nila"] },
      salinity: { ideal: [0, 2], normal: [0, 5], warning: [0, 10], reference: "Target operasional air tawar EBII. Pemeliharaan salin memakai profil strain toleran salinitas dan aklimatisasi.", sources: ["srikandi"] },
      ammonia: { ideal: [0, 0.005], normal: [0, 0.02], warning: [0, 0.05], reference: "Panduan Dinas Perikanan mencantumkan NH₃ di bawah 0,02 mg/L. Batas 0,02 dimasukkan pada ujung kategori Normal EBII.", sources: ["nila"] },
      nitrite: fishNitrite, nitrate: fishNitrate,
    } },
  { id: "nila-salin", name: "Nila salin", species: "Nila toleran salinitas, misalnya Srikandi", scope: "Pembesaran setelah aklimatisasi air payau", exampleSalinity: 15,
    note: "Gunakan benih dari strain toleran salinitas. KKP menjelaskan nila Srikandi dapat tumbuh baik pada salinitas 10–30 g/L.",
    rules: {
      temperature: { ideal: [28, 30], normal: [25, 32], warning: [23, 34], reference: "Target pembesaran EBII mengacu panduan suhu nila dan konteks nila toleran salinitas.", sources: ["tilapia", "srikandi"] },
      ph: { ideal: [7.5, 8.2], normal: [6.5, 8.5], warning: [6, 9], reference: "Pita pemantauan EBII menggunakan rentang budidaya nila 6,5–8,5 dengan target tengah untuk pemeliharaan payau.", sources: ["nila", "srikandi"] },
      do: { ideal: [5, Infinity], normal: [3, Infinity], warning: [2, Infinity], reference: "Target oksigen mengikuti panduan nila. Salinitas ikut menentukan konsentrasi oksigen pada kondisi jenuh.", sources: ["tilapia", "srikandi"] },
      salinity: { ideal: [10, 20], normal: [5, 30], warning: [0, 35], reference: "KKP menyebut pertumbuhan Srikandi pada 10–30 g/L. Pita Ideal dan Waspada merupakan interpretasi operasional EBII.", sources: ["srikandi"] },
      ammonia: { ideal: [0, 0.005], normal: [0, 0.02], warning: [0, 0.05], reference: "Target NH₃ pencegahan EBII mengikuti acuan nila. Ketahanan terhadap salinitas dinilai terpisah dari NH₃.", sources: ["nila", "ammonia"] },
      nitrite: fishNitrite, nitrate: fishNitrate,
    } },
  { id: "lele", name: "Lele", species: "Clarias gariepinus", scope: "Pembesaran lele di kolam air tawar", exampleSalinity: 0,
    note: "Lele dewasa dapat mengambil oksigen dari udara. Kecukupan DO tetap diperlukan untuk pertumbuhan dan kerja biofilter.",
    rules: {
      temperature: { ideal: [26, 28], normal: [25, 30], warning: [22, 32], reference: "FAO menyebut optimum 26–28 °C pada benih besar/dewasa. Petunjuk teknis BSIP mencantumkan 25–30 °C untuk lele di kolam.", sources: ["lele", "freshwater"] },
      ph: { ideal: [7, 8], normal: [6.5, 8.5], warning: [6, 9], reference: "Petunjuk teknis BSIP mencantumkan pH 6,5–8,5. FAO mencantumkan rentang 6–9 pada benih lanjut.", sources: ["freshwater", "lele"] },
      do: { ideal: [5, Infinity], normal: [4, Infinity], warning: [3, Infinity], reference: "Petunjuk teknis BSIP mencantumkan minimum 4 mg/L. FAO menyebut kebutuhan di atas 3 mg/L pada benih besar/dewasa.", sources: ["freshwater", "lele"] },
      salinity: { ideal: [0, 1], normal: [0, 2], warning: [0, 5], reference: "Target air tawar EBII. FAO membahas toleransi salinitas benih lanjut, yang penggunaannya memerlukan aklimatisasi.", sources: ["lele"] },
      ammonia: { ideal: [0, 0.005], normal: [0, 0.01], warning: [0, 0.02], reference: "Petunjuk teknis BSIP yang merujuk CBIB mencantumkan NH₃ maksimal 0,01 mg/L untuk lele di kolam.", sources: ["freshwater"] },
      nitrite: fishNitrite, nitrate: fishNitrate,
    } },
  { id: "vaname-payau", name: "Vaname air payau", species: "Litopenaeus vannamei", scope: "Pembesaran di tambak payau, acuan semi-intensif", exampleSalinity: 20,
    note: "Teknologi semi-intensif dipilih sebagai cakupan profil ini. Permen KP memuat persyaratan tersendiri untuk teknologi sederhana, intensif, dan super-intensif.",
    rules: {
      temperature: { ideal: [28, 30], normal: [28, 31.5], warning: [26, 33], reference: "Permen KP 75/2016 Tabel 2 mencantumkan 28–31,5 °C pada pemeliharaan semi-intensif.", sources: ["shrimp"] },
      ph: { ideal: [7.8, 8.2], normal: [7.5, 8.5], warning: [7, 9], reference: "Permen KP mencantumkan pH pemeliharaan 7,5–8,5. Pita Ideal dan Waspada disusun untuk pemantauan EBII.", sources: ["shrimp"] },
      do: { ideal: [5, Infinity], normal: [4, Infinity], warning: [3, Infinity], reference: "Permen KP Tabel 2 menetapkan DO minimal 3 mg/L untuk semi-intensif dan 4 mg/L untuk intensif. EBII menargetkan sedikitnya 5 mg/L.", sources: ["shrimp"] },
      salinity: { ideal: [15, 25], normal: [10, 35], warning: [5, 40], reference: "Tabel 2 mencantumkan 10–35 g/L pada semi-intensif dan 26–32 g/L pada intensif. Target tengah EBII adalah 15–25 ppt.", sources: ["shrimp"] },
      ammonia: { ideal: [0, 0.005], normal: [0, 0.02], warning: [0, 0.05], reference: "Target NH₃ bebas pencegahan EBII. Tabel 2 memakai istilah amonia dengan satuan mg/L, sehingga basis kimia hasil laboratorium perlu dicocokkan.", sources: ["shrimp", "ammonia"] },
      nitrite: { ideal: [0, 0.02], normal: [0, 0.05], warning: [0, 0.08], reference: "Target konservatif EBII. Penelitian pada vaname juvenil di salinitas 3 g/L mengusulkan NO₂-N 0,08 mg/L saat tiga senyawa nitrogen hadir bersama.", sources: ["shrimpN"] },
      nitrate: { ideal: [0, 5], normal: [0, 10], warning: [0, 14.6], reference: "Target konservatif EBII. Penelitian pada salinitas 3 g/L mengusulkan NO₃-N 14,6 mg/L pada paparan gabungan; kondisi tambak payau perlu verifikasi lokal.", sources: ["shrimpN"] },
    } },
];

function difference(outer: GuideRange, inner: GuideRange): GuideBand[] {
  const result: GuideBand[] = [];
  if (outer[0] < inner[0]) result.push({ min: outer[0], max: inner[0], minInclusive: true, maxInclusive: false });
  if (inner[1] < outer[1]) result.push({ min: inner[1], max: outer[1], minInclusive: false, maxInclusive: true });
  return result;
}

export function guideBands(rule: GuideRule, domain: GuideRange): GuideBand[][] {
  return [
    [{ min: rule.ideal[0], max: rule.ideal[1], minInclusive: true, maxInclusive: true }],
    difference(rule.normal, rule.ideal), difference(rule.warning, rule.normal), difference(domain, rule.warning),
  ];
}

export function formatGuideBand(band: GuideBand, factor = 1, locale = "id-ID"): string {
  const number = (value: number) => (value * factor).toLocaleString(locale, { maximumFractionDigits: 8 });
  if (band.max === Infinity) return `${band.minInclusive ? "≥" : ">"} ${number(band.min)}`;
  if (band.min === 0 && band.minInclusive) return `${band.maxInclusive ? "≤" : "<"} ${number(band.max)}`;
  return `${number(band.min)} ${band.minInclusive ? "≤" : "<"} x ${band.maxInclusive ? "≤" : "<"} ${number(band.max)}`;
}

export const TECHNICAL_GUIDE = [
  { key: "signalDbm", label: "Signal / RSSI", unit: "dBm", categories: ["≥ −60", "−70 ≤ x < −60", "−80 ≤ x < −70", "< −80"], note: "Pita pemantauan Wi-Fi EBII. Cisco memakai sasaran sekitar −67 dBm untuk aplikasi real-time. Kualitas seluler memerlukan jenis radio dan metrik RSRP/RSRQ yang sesuai.", sources: ["wifi"] },
  { key: "voltage", label: "Tegangan", unit: "V", categories: ["0,98Un–1,02Un", "0,95Un–<0,98Un atau >1,02Un–1,05Un", "0,90Un–<0,95Un atau >1,05Un–1,10Un", "<0,90Un atau >1,10Un"], note: "Un adalah tegangan nominal pada nameplate. Pita EBII perlu dicocokkan dengan spesifikasi alat dan proteksi instalasi. Contoh Un 220 V memberi batas luar 198–242 V.", sources: [] },
  { key: "current", label: "Arus", unit: "A", categories: ["Dalam rentang arus operasi normal alat", "Masih di bawah arus nominal dan sesuai jadwal", "Mendekati arus nominal atau menyimpang dari baseline", "Melebihi arus nominal/proteksi atau nol saat alat wajib hidup"], note: "Batas ampere ditetapkan dari nameplate, arus awal motor, dan proteksi. Referensi yang sama dipakai untuk keempat komoditas.", sources: [] },
  { key: "power", label: "Daya aktif", unit: "W", categories: ["Dalam rentang operasi terverifikasi", "Di antara minPowerW dan maxPowerW", "Mendekati batas operasi atau pola berubah", "Di luar batas operasi selama durasi alarm"], note: "Gunakan batas daya dan durasi pada registrasi perangkat. P = V × I × faktor daya untuk beban satu fase dengan pengukuran yang sesuai.", sources: [] },
  { key: "energy", label: "Meter kumulatif", unit: "kWh", categories: ["Pemakaian per periode sesuai baseline dan kebutuhan aerasi", "Delta meter positif dan sesuai jam operasi", "Pemakaian meningkat tanpa perubahan beban yang tercatat", "Meter turun tanpa reset tercatat atau konsumsi hilang saat beban hidup"], note: "Evaluasi selisih kWh per jam/hari. Angka kumulatif besar dapat berasal dari masa operasi yang panjang. Target efisiensi menjaga kebutuhan oksigen komoditas.", sources: [] },
  { key: "powerFactor", label: "Faktor daya", unit: "0–1", categories: ["0,95 ≤ x ≤ 1", "0,90 ≤ x < 0,95", "0,85 ≤ x < 0,90", "0 ≤ x < 0,85"], note: "Pita efisiensi EBII untuk beban aktif. Interpretasi memerlukan daya dan arus yang cukup terbaca; saat alat mati, faktor daya dapat tidak bermakna. Persyaratan sambungan mengikuti kontrak dan spesifikasi instalasi.", sources: [] },
  { key: "frequently", label: "Frekuensi listrik", unit: "Hz", categories: ["49,95–50,05", "49,80–<49,95 atau >50,05–50,20", "49,50–<49,80 atau >50,20–50,50", "<49,50 atau >50,50"], note: "Pita pemantauan EBII di sekitar nominal 50 Hz. Batas trip mengikuti proteksi dan spesifikasi peralatan yang ditetapkan teknisi.", sources: [] },
];
