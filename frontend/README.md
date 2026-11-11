# EBII Green System · Operasional 2026

Dashboard Next.js untuk monitoring budidaya. Data operasional berasal dari MQTT WSS, HTTPS telemetry, atau pengukuran manual, disimpan di SQLite server, dan dibatasi berdasarkan mitra akun atau penugasan lama per kolam/tambak. Halaman publik/tamu tetap merupakan demo yang diberi label; dashboard login tidak mengisi sensor, perangkat, atau hasil AI dengan angka simulasi.

## Grafik interaktif, enam panel gabungan, dan AI ringkas · 14 Oktober 2026

Semua grafik aktif memakai kontrol interaksi yang sama: zoom masuk/keluar,
geser kiri/kanan atau drag mouse, reset, label titik, dan layar penuh. Dua jari
melakukan pinch zoom; **Geser sentuh** mengaktifkan pan satu jari, sehingga
scroll halaman dengan satu jari tetap tersedia saat mode itu mati. Mouse memakai
Ctrl/Command + scroll. Keyboard pada area grafik mendukung +/−, pan dengan
panah, dan Home untuk reset. Layar penuh memakai dialog sebesar viewport,
mengunci scroll latar, mendukung Escape, dan mengembalikan fokus ke tombol asal.
Dialog grafik di dalam rincian peramalan dapat ditutup tanpa menutup rincian.

Zoom memilih kembali pengukuran asli dalam rentang waktu sebelum sampling,
sehingga detail baru dapat muncul saat diperbesar. Sampling mempertahankan
minimum/maksimum; fragmen parameter serentak digabung tanpa menimpa pengukuran
berbeda pada timestamp sama. Label numerik ditampilkan bila maksimal 24 titik
terlihat; grafik lebih rapat memberi petunjuk memperbesar lagi. Tooltip memuat
nilai hingga empat desimal, satuan, dan waktu WIB. Filter periode/sumber/parameter
mereset viewport; pembaruan data tidak menggeser pilihan zoom secara paksa.

Menu **Grafik Gabungan** (`/dashboard/graphs`) tersedia untuk Admin dan Petambak
melalui sidebar maupun menu ponsel, dengan cakupan mitra/kolam dari server.
Sumber air/sinyal dan sumber listrik dipilih terpisah. Tanggal dan waktu custom
WIB berlaku pada seluruh panel. Zoom/pan tersinkron sehingga semua grafik
membandingkan rentang waktu yang sama.

1. **Senyawa nitrogen:** tiga seri Ammonia/Nitrate/Nitrite dalam mg/L. Bila puncak
   nitrat >10× puncak amonia/nitrit, atau keduanya nol, nitrat otomatis dipisahkan
   agar variasi kecil tetap terbaca. Aturan ini mengatur skala visual, bukan threshold.
2. **Kondisi air:** empat grafik kecil Temp, pH, DO, dan Salinitas, dengan satuan sendiri.
3. **Beban listrik:** Arus (A) dan Daya aktif (W) bertumpuk dengan sumbu waktu sama.
4. **Kondisi listrik:** kartu nilai/waktu terbaru dan tiga grafik Tegangan, Faktor daya,
   serta Frekuensi listrik (`frequently`). Data lama ditandai sesuai waktu pengukuran.
5. **Konsumsi energi:** meter kumulatif, total pemakaian, puncak pemakaian, cakupan
   interval, batang per jam/hari WIB, dan tabel alokasi. Agregasi harian dipakai
   untuk periode >31 hari; filter dan source berlaku sebelum perhitungan.
6. **Konektivitas:** kartu dBm dan tren RSSI logger yang dipilih.

Pemakaian energi memakai selisih meter pada sumber yang sama, bukan menjumlahkan
nilai kumulatif. Hanya interval dengan kedua pembacaan di dalam periode dihitung.
Meter turun dianggap reset; interval negatif dilewati dan penghitung reset tampil.
Jika interval melintasi jam/hari, delta dialokasikan menurut proporsi durasi:
**total delta tetap terukur**, sedangkan **waktu alokasi adalah estimasi** yang
ditandai pada tooltip/tabel. Cakupan parsial tetap ditampilkan dan zoom tidak
menghitung ulang delta. Satu titik atau data kosong tidak mengarang pemakaian.

Sumber listrik operasional tetap default. Pilihan **Simulasi efisien — data buatan**
memakai generator demonstrasi yang sudah ada, berlabel pada panel, kartu, dan
layar penuh. Pilihan itu tidak mengisi sensor air, mengubah konfigurasi, atau
menulis pembacaan ke database. Ekspor dan tabel monitoring lama tetap lengkap.

Tiga halaman AI utama tidak lagi memiliki input toleransi, formulir pengaturan
ulang saat menyimpan ramalan, atau form umpan balik di rincian. Toleransi dihitung
secara otomatis dari asumsi 10% lebar threshold yang ditampilkan sebagai informasi.
MAE/RMSE, pasangan uji, akurasi dalam toleransi, dan ekspor tetap tersedia; metode
perhitungan diringkas di bagian yang dapat dibuka. Pilihan sumber, parameter,
horizon, serta periode tetap tersedia karena menentukan hasil yang dilihat.
**Simpan peramalan terbaru** memakai pilihan tersebut dalam satu aksi dan tetap
memerlukan data segar/riwayat cukup. Rincian hanya membaca hasil; alur umpan balik
lama tetap tersedia di menu lanjutan **Evaluasi AI**. Validasi API/server tetap aktif.

Pemeriksaan khusus: `npm run check:graph-analysis`, `check-graph-ui.mjs`, dan
`check-ai.mjs`. Uji browser mencakup pinch dengan event sentuh Chromium, pan,
keyboard, Ctrl+wheel, label titik, fullscreen bertingkat, enam panel, isolasi sumber,
reset meter/WIB, sumber simulasi, kedua peran, ID/EN, serta tampilan 320–1440 piksel.

Verifikasi: lint/TypeScript dan build Docker lulus; 39 kalkulasi grafik, 17
sampling, 247 analisis, 66 kalkulasi operasional, 66 rentang/akses, 31 simulasi,
1.456 komponen/preferensi, 94 UI grafik, 191 UI sensor, 215 UI operasional,
41 UI energi, dan 130 API/UI AI lulus. Snapshot identik berisi 7.045 pembacaan
diuji tiga navigasi pada masing-masing image: median monitoring 305 ms pada
versi sebelumnya dan 265 ms pada versi ini, tanpa long task >50 ms pada kedua
versi. Pengukuran lokal ini memeriksa bahwa kontrol grafik tidak memperlambat
pembukaan; waktu jaringan situs publik tetap terpisah.


## Grafik periode dan evaluasi akurasi AI · 13 Oktober 2026

**Monitoring Sensor** membuka **Riwayat periode** secara bawaan: 24 jam,
7 hari, preset lain, atau tanggal dan waktu custom WIB. Grafik memakai seluruh
rentang terpilih dan maksimal 400 pengukuran asli: titik awal/akhir serta
minimum/maksimum per bucket waktu. Lonjakan tidak diratakan menjadi rerata.
**Realtime terbaru** menampilkan maksimal 200 pembacaan terbaru sumber terpilih;
ringkasan, tabel, dan ekspor tetap memakai filter periode. Mengubah periode
mengaktifkan riwayat kembali. Polling/MQTT tetap memakai alur pembaruan semula.

Tabel memformat hanya delapan baris yang sedang terlihat; CSV/Excel/PDF baru
menyiapkan seluruh baris saat diminta. Pembatasan titik grafik tidak membatasi
isi ekspor. Uji tiga navigasi baru dengan snapshot identik berisi 4.961 pembacaan
menghasilkan median 1.505 ms pada image lama dan 254 ms pada image baru (sekitar
83% lebih cepat). Uji lokal ini mengisolasi biaya tampilan; waktu situs publik
juga bergantung jaringan dan respons server. Snapshot operasional penuh tetap
dikirim melalui API yang sama.

**Prediksi Saat Ini** dan **Peramalan / Evaluasi AI** menampilkan delapan parameter
secara terpisah: jumlah pasangan uji, MAE, RMSE, toleransi galat, jumlah hasil
dalam toleransi, dan persentasenya. Klik parameter untuk memeriksa waktu asal
riwayat, target, waktu pengukuran pembanding, prediksi, nilai terukur, error
absolut, serta satuannya; seluruh pasangan dapat diekspor.

- MAE = rerata error absolut; RMSE = akar rerata kuadrat error. Satuannya mengikuti
  parameter, termasuk pH, dBm negatif, dan konsentrasi nol. Nilai tidak dibagi
  pembacaan aktual untuk menghasilkan MAPE. Dasar evaluasi mengikuti
  [Forecasting: Principles and Practice](https://otexts.com/fpp3/toolbox.html#evaluating-point-forecast-accuracy)
  dan [validasi dengan asal waktu bergulir](https://otexts.com/fpp3/toolbox.html#time-series-cross-validation).
- **Akurasi dalam toleransi** adalah aturan proyek: jumlah pasangan dengan
  error absolut ≤ toleransi / jumlah pasangan × 100%. Toleransi awal **asumsi
  10% lebar threshold kolam**, dapat diubah pada tampilan sesuai alat/SOP;
  ini bukan spesifikasi akurasi sensor atau standar budidaya. Threshold kolam
  tidak berubah. Persentase memerlukan sedikitnya tiga pasangan valid dan
  toleransi nonnegatif; nilai kosong/tidak valid tidak menghasilkan persentase.
- **Validasi historis model** memakai segmen berkesinambungan terpanjang dalam 24 jam
  terakhir, uji satu langkah untuk prediksi saat ini atau horizon terpilih
  untuk peramalan. Setiap fold hanya melatih pada data sebelum target.
  Model dipilih pada maksimum 12 fold yang sama, sehingga skor ini adalah
  validasi untuk pemilihan model, bukan estimasi independen akurasi masa depan.
  Segmen dipilih berdasarkan jumlah titik, bukan error terendah; jika sama,
  dipakai segmen paling baru. Jeda baru tidak menghilangkan bukti historis
  sebelum jeda. Rentang riwayat terpilih ditampilkan pada rincian.
  Riwayat lama/nonaktif boleh dievaluasi retrospektif; peramalan terkini tetap
  ditahan bila pembacaan tidak segar. Horizon dengan bukti kurang tidak diisi.
- **Hasil aktual peramalan** hanya menghitung hasil tersimpan dari kolam,
  sumber, horizon, dan periode yang dipilih, dengan pengukuran pada/setelah
  target dalam jendela pencocokan 1–15 menit menurut interval sampling.
  Hasil lama sebelum target dikeluarkan. Belum ada ramalan tercocokkan berarti
  belum ada skor aktual; tidak dibuat ramalan atau pengukuran fiktif.
- Ramalan baru menyimpan RMSE dan semua pasangan validasi di samping metadata
  sebelumnya. Riwayat lama tetap kompatibel tanpa perubahan skema atau reset.

Pengujian khusus: `npm run check:charts` (50.000 pembacaan, cakupan sehari,
minimum/maksimum, batas titik, isolasi sumber), `npm run check:analysis`
(MAE/RMSE/pasangan, kronologi, nol/dBm, toleransi, data lama dan target aktual),
dan `npm run check:preferences` (format delapan dari 50.000 baris). Uji browser
`check-sensor-ui.mjs`, `check-ai.mjs`, dan `check-workspace-ui.mjs` dijalankan
pada SQLite QA terisolasi; uji rilis produksi hanya membaca data operasional.
Lint, TypeScript, build Docker, 247 uji analisis, 17 grafik, 1.345 komponen/
preferensi, 191 UI sensor, 132 API/UI AI, 215 UI operasional, 139 API operasional,
66 kalkulasi, 66 rentang waktu/akses, dan 31 simulasi energi lulus.

## Waktu mulai dan akhir Monitoring Sensor · 13 Oktober 2026

Pada **Monitoring Sensor → Periode → Custom**, tersedia tanggal awal,
**Waktu mulai (WIB)**, tanggal akhir, dan **Waktu akhir (WIB)**. Default
waktu 00:00–23:59 mencakup hari penuh. Ketelitian satu menit: awal mencakup
detik 00.000, akhir mencakup detik 59.999 pada menit yang dipilih. Pemilihan
12:00–12:00 berarti seluruh satu menit tersebut. Gunakan tanggal akhir
berikutnya untuk rentang melewati tengah malam.

Filter berlaku pada ringkasan parameter, grafik, tabel semua parameter,
riwayat sumber terpilih, dan seluruh format ekspor. Mengubah waktu ikut
mereset pagination. Kolom waktu kosong/tidak valid, urutan tanggal terbalik,
atau jam awal lebih besar dari akhir pada tanggal sama menampilkan kesalahan
dan tidak menampilkan/mengekspor data tanpa filter. WIB ditentukan melalui
UTC+7 secara eksplisit, sehingga tidak bergantung pada zona browser.

Preset 24 jam/7 hari/dan lainnya tetap memakai periode semula. Kontrol jam
khusus Monitoring Sensor; halaman lain mempertahankan custom tanggal penuh.
Filter tidak mengubah telemetri tersimpan, alarm, threshold atau pengaturan.
Uji `npm run check:date-ranges` meliputi batas inklusif, akhir menit, rentang
satu menit/lintas tengah malam, format tidak valid, dan kompatibilitas tanggal.

Verifikasi QA: build Docker, TypeScript dan ESLint lulus; 66 pemeriksaan
rentang tanggal/waktu dan akses mitra, 207 UI operasional, 166 UI sensor,
66 kalkulasi, dan 1.313 preferensi/komponen lulus. Batas 12:00:00.000 sampai
12:00:59.999 diverifikasi melalui grafik, kedua tabel dan ekspor CSV pada
browser zona UTC; data satu milidetik sebelum atau sesudah rentang dikeluarkan.
Input kosong/terbalik menahan ekspor dan menampilkan kesalahan.

## Skenario demonstrasi energi efisien · 13 Oktober 2026

Pada **Energi & Karbon**, pilih **Sumber laporan energi → Simulasi efisien —
data buatan** untuk menampilkan dataset yang dibuat saat membuka tampilan.
Data operasional perangkat tetap menjadi pilihan awal. Mode demonstrasi
tidak menulis telemetri, mendaftarkan alat, mengubah baseline/tarif/faktor
produksi, atau mengisi pengukuran alat yang hilang. Setiap halaman/ekspor
skenario ditandai SIMULASI; berpindah kembali menampilkan data operasional.

Generator deterministik `lib/energy-simulation.ts` menghasilkan 673 titik
pada interval 15 menit, meliputi tujuh hari penuh sampai tengah malam WIB
sebelum hari berjalan. Enam field meter adalah `voltage`, `current`, `power`,
`energy`, `powerFactor`, `frequently`. Tegangan sekitar 218–222 V, faktor
daya 0.945–0.975, frekuensi 49.95–50.05 Hz; arus dihitung dari beban sekitar
107–133 W. Daya tersimpan mengikuti V × A × faktor daya; meter mulai dari
125.5 kWh lalu bertambah sesuai integral trapezoidal daya. Seluruh angka
adalah contoh buatan, bukan rekonstruksi pembacaan perangkat nyata.

Asumsi pembanding konstan 180 W selama 168 jam menghasilkan 30.24 kWh.
Skenario sekitar 20.16 kWh memperlihatkan selisih 10.08 kWh / 33.33%.
Tarif Rp1.500/kWh dan faktor karbon 0.8 kg CO₂e/kWh merupakan asumsi
demonstrasi, **bukan** tarif atau faktor resmi wilayah. Biaya sekitar
Rp30.240, emisi 16.128 kg CO₂e, dan selisih emisi 8.064 kg CO₂e dihitung
dari asumsi tersebut. Perbandingan tidak membuktikan penghematan/kredit karbon
atau kecukupan aerasi nila. Faktor produksi tidak diubah.

Tampilan menyediakan enam nilai meter, ringkasan mingguan, perbandingan
harian, grafik parameter, tabel berhalaman, serta CSV/Excel/PDF. Ekspor
harian menyertakan asumsi dan asal data; ekspor meter mencakup seluruh 673
baris, dengan label sintetis pada setiap baris. Deskripsi PDF simulasi
menyebut data buatan. Uji model: `npm run check:energy-simulation`.
Uji browser baca saja: `node scripts/check-energy-simulation-ui.mjs` pada
QA loopback, atau domain produksi hanya dengan flag khusus baca saja.

Verifikasi rilis: build Docker, TypeScript dan ESLint lulus; 31 pemeriksaan
generator, 41 UI simulasi, 199 regresi UI operasional, 66 kalkulasi serta
1.307 preferensi/komponen lulus. CSV berisi semua titik dan label sintetis;
teks PDF diperiksa untuk memastikan asal simulasi tampil. Pengujian browser
memastikan tampilan, grafik dan ekspor tidak menulis ke data operasional.

## Telemetri `values.frequently` · 13 Oktober 2026

Logger dapat menambahkan `"frequently": 50` di dalam objek `values`.
Key tetap memakai ejaan `frequently`; maknanya diasumsikan frekuensi listrik
dalam Hz, mengikuti kelompok pembacaan meter pada payload. Field opsional ini
menerima angka JSON terbatas 0–1000, termasuk nol dan pecahan, tanpa konversi.
Rentang tersebut adalah batas penerimaan API, bukan ambang kesehatan listrik.
Teks, null, angka negatif dan di atas 1000 ditolak secara atomik. Logger lama
tanpa field ini tetap kompatibel; server tidak mengisi frekuensi yang hilang.

Validasi bersama menerima field melalui HTTPS langsung, gateway Go dan MQTT;
nilai asli dan nilai tersimpan tetap tersedia pada SQLite/snapshot. Parameter
juga tersedia di panel meter dashboard, Monitoring Sensor (grafik, tabel,
input manual dan ekspor), serta status/tren listrik aerator. Field listrik
ini tidak masuk penilaian kualitas air nila atau kalkulasi konsumsi kWh,
dan kalibrasinya dilakukan pada alat. Contoh payload dan panduan koneksi
dashboard menyertakan field ini. Tidak diperlukan migrasi atau reset database.

Verifikasi pada image Docker dan database QA terisolasi: 139 pemeriksaan API
operasional, 91 MQTT, 45 UI IoT, 166 UI sensor/grafik, 66 kalkulasi dan 1.275
preferensi/komponen lulus, bersama build, TypeScript dan ESLint. Pengiriman
HTTP/Go/MQTT menyimpan field ke SQLite dan snapshot, termasuk nilai pecahan;
nol dan batas 1000 diterima, sedangkan tipe/rentang tidak valid ditolak.
Grafik ketiga jenis, input manual, tampilan meter realtime, bahasa Inggris
dan layar ponsel diuji tanpa sensor atau aktuator fisik.

## Rekomendasi, prediksi saat ini dan peramalan · 13 Oktober 2026

Ketiga menu kini mempunyai fungsi tersendiri:

- **Rekomendasi** memprioritaskan parameter segar yang melewati batas kolam,
  menampilkan nilai/waktu/batas, tren, langkah verifikasi sesuai parameter,
  dan tautan tindak lanjut alarm. Data lama, hilang, monitoring nonaktif, atau
  batas belum diisi diarahkan ke pemeriksaan data/perangkat terlebih dahulu.
- **Prediksi Saat Ini** membandingkan delapan nilai terukur terbaru dengan
  estimasi yang hanya memakai riwayat sebelum sampel tersebut. Galat absolut,
  tren per jam, model terpilih dan waktu ukur ditampilkan terpisah.
- **Peramalan** menyediakan pratinjau otomatis, grafik riwayat/proyeksi/batas,
  horizon 15–360 menit, validasi, penyimpanan hasil, pencocokan aktual,
  umpan balik petambak, filter periode dan ekspor. Pratinjau tidak menyimpan
  hasil; riwayat dan MAE aktual mengikuti parameter serta sumber terpilih.

Analisis mengambil pengukuran valid 24 jam terakhir dari **satu kolam dan
satu sumber**. Pengukuran manual terpisah dari tiap perangkat. Paket rapat
diringkas menggunakan pengukuran terakhir yang benar-benar ada pada setiap
interval waktu, minimal satu menit, maksimal sekitar 241 titik. Celah
telemetri panjang memutus seri. Data harus segar sesuai konfigurasi perangkat
(manual 15 menit), sedikitnya enam titik dan rentang lima menit; estimasi
saat ini membutuhkan riwayat tambahan karena sampel target dikeluarkan.

Regresi lokal memakai maksimal 60 titik terakhir dan dibandingkan dengan
model nilai terakhir melalui 3–12 uji kronologis pada horizon yang diminta.
Setiap uji hanya memakai data sebelum targetnya. Regresi dipilih bila MAE
historisnya lebih kecil; seri konstan atau regresi yang kurang akurat memakai
nilai terakhir. Horizon dengan riwayat validasi kurang ditolak dengan alasan
yang terlihat. Hasil dibatasi pada rentang parameter aplikasi, **bukan** batas
SOP; pembacaan berbahaya tidak disembunyikan. Ini model statistik lokal,
tanpa klaim akurasi masa depan, probabilitas/keyakinan, atau diagnosis ikan.

Hasil tersimpan menyertakan sumber, rentang/jumlah data, interval, model,
MAE kedua pembanding, jumlah uji, timeline dan batas saat dibuat. Data lama
tetap kompatibel. Evaluasi aktual hanya menerima pengukuran sumber/parameter
yang sama pada atau setelah target, setelah pembuatan ramalan, dengan toleransi
1–15 menit mengikuti interval model; sampel terdekat yang memenuhi syarat
dipilih. Evaluasi versi lama yang memakai sampel sebelum target ditandai
untuk ditinjau dan dikeluarkan dari MAE aktual.

Saran kualitas air mengutamakan alat pembanding, pencatatan dan SOP tanpa
dosis bahan kimia atau perintah aktuator. Rujukan:
[SRAC 4603 — Managing Ammonia in Fish Ponds](https://extension.rwfm.tamu.edu/wp-content/uploads/sites/8/2013/09/SRAC-Publication-No.-4603-Managing-Ammonia-in-Fish-Ponds.pdf)
dan [FAO — Tilapia culture](https://www.fao.org/4/t8389e/T8389E10.htm),
bersama rujukan profil nila di bawah. Basis kimia nitrogen, strain dan
aklimatisasi perlu dikonfirmasi sebelum tindakan lapangan.

Verifikasi khusus: `npm run check:analysis` mencakup paket dua detik,
pemisahan sumber, data lama/gap, validasi tanpa kebocoran target, pemilihan
model, batas fisik dan pencocokan aktual. `npm run check:ai` menguji API
serta tiga halaman melalui browser pada SQLite QA terisolasi, termasuk
penyimpanan/umpan balik/ekspor, akses akun, desktop/ponsel, bahasa Inggris
dan dark mode. Uji tulis tidak dijalankan pada database produksi.

Hasil rilis: build Docker, TypeScript dan ESLint lulus; 59 pemeriksaan analisis,
94 API/browser AI, 128 API operasional, 203 threshold, 199 UI operasional,
66 kalkulasi dan 1.271 preferensi/komponen lulus. Suite AI juga lulus pada
image rilis; metadata ramalan, evaluasi aktual dan umpan balik bertahan setelah
restart QA. Domain `https://ebii.sivia.web.id` lulus 28 pemeriksaan baca saja
dan probe MQTT tanpa telemetri/perintah. Akun, hash password/kunci perangkat,
konfigurasi, threshold nila dan 4.120 pembacaan sebelum pergantian tetap utuh;
container IoT tidak direstart. Saat verifikasi produksi pada 13 Oktober 2026
sekitar 19.44 WIB, paket terakhir tercatat 16.38 WIB: status data lama dan
penahanan prediksi/peramalan terkini telah diverifikasi. Pengujian tidak
menggunakan sensor/aktuator fisik atau mengirim data uji ke produksi.

## Profil awal nila · Kolam 1 BUMDes Amanah · 13 Oktober 2026

Pemilik mengonfirmasi komoditas **nila**. Pada `pond-001`, lima batas berikut
diisi melalui API `pond.threshold` untuk pemantauan awal yang konservatif.
Nilai adalah ambang peringatan operasional, bukan batas kematian ikan atau
jaminan bahwa air di dalam rentang selalu sehat. Profil mengasumsikan nila
air tawar; strain salin, fase benih, dan keluaran kimia sensor belum dikonfirmasi.

| Parameter | Minimum | Maksimum | Satuan |
| --- | ---: | ---: | --- |
| Signal (`signalDbm`) | -70 | 0 | dBm |
| Ammonia | 0 | 0.02 | mg/L |
| Nitrate | 0 | 10 | mg/L |
| Nitrite | 0 | 0.03 | mg/L |
| Salinitas | 0 | 5 | ppt |

Dasar pemilihan dan keterbatasan:

- [SRAC 283 — Tilapia: Life History and Biology](https://aquaculture.ca.uky.edu/sites/aquaculture.ca.uky.edu/files/srac_283_tilapia_life_history_and_biology.pdf)
  membahas amonia bebas dan variasi toleransi salinitas antarspesies/fase nila.
  Batas ammonia 0.02 dipilih sebagai peringatan awal, di bawah kadar 0.08 mg/L
  amonia bebas yang dilaporkan mulai menekan konsumsi pakan.
- [Ringkasan penelitian Universitas Airlangga](https://news.unair.ac.id/2021/07/02/dosis-optimal-probiotik-nitrosomonas-sp-and-nitrobacter-sp-untuk-turunkan-kandungan-nitrit-pada-budidaya-ikan-nila-aquaponik-sistem-aquaponik/)
  menggunakan 0.1 mg/L sebagai acuan nitrit untuk nila. Karena basis alat belum
  pasti, batas proyek 0.03 dipilih lebih ketat: jika alat melaporkan NO₂-N,
  nilainya setara sekitar 0.099 mg/L NO₂, sedangkan keluaran NO₂ langsung
  sudah lebih rendah. Ini pilihan margin proyek, bukan angka baku dari artikel.
- [Panduan aplikasi akuakultur HORIBA](https://static.horiba.com/fileadmin/Horiba/Water_Quality/03_Application/General/Application_Note_LAQUA_All_Industry_Aquaculture_Fishfarming_EN_52025.pdf),
  halaman 7 dan 9, membahas target salinitas rendah untuk nila air tawar dan
  nitrat NO₃ di bawah 50 mg/L. Batas nitrate proyek 10 mg/L sengaja lebih
  ketat: jika alat memakai NO₃-N, setaranya sekitar 44.3 mg/L NO₃. Salinitas
  0–5 ppt merupakan target pemantauan air tawar, bukan batas toleransi semua
  strain nila. Pembacaan 12–14 ppt perlu diperiksa terhadap strain, aklimatisasi
  dan kalibrasi; alarm tersebut tidak menyatakan ikan pasti mati.
- [Cisco — Troubleshooting a Traditional Wireless Network](https://www.cisco.com/c/en/us/support/docs/smb/wireless/CB-Wireless-Mesh/1902-tz-Troubleshooting-Traditional-Cisco-Wireless-Network.html)
  memberi acuan -70 dBm untuk pengiriman paket yang andal. Maksimum 0 adalah
  ujung rentang RSSI yang diterima aplikasi. Acuan ini mengasumsikan Wi-Fi;
  evaluasi ulang bila logger memakai RSSI seluler atau LoRa.

Pembacaan asli tetap disimpan tanpa konversi TAN/NH₃, NO₂-N/NO₂, atau NO₃-N/NO₃.
Batas nitrogen awal dapat menghasilkan peringatan lebih dini bila alat ternyata
melaporkan TAN. Periksa datasheet dan hasil uji pembanding sebelum melonggarkan
batas. DO 4–12 mg/L, pH 6.8–8.2, suhu 26–32 °C dan parameter lain dipertahankan.
Profil hanya diterapkan pada Kolam 1; bukan default otomatis semua kolam baru.
Verifikasi: 48 pemeriksaan profil lulus; API dan formulir produksi desktop/ponsel
menampilkan kelima pasangan yang tersimpan. Backup SQLite dibuat sebelum
perubahan; akun/hash password, kunci dan konfigurasi perangkat, metadata kolam,
batas lain, serta seluruh pembacaan sebelum perubahan tetap utuh. Telemetri
baru terus masuk. Batas dipasang melalui API tanpa restart/build aplikasi.

## Threshold Signal dan kualitas air · 13 Oktober 2026

**Threshold Sensor → Edit batas kualitas air** menyediakan minimum–maksimum
per kolam/tambak untuk Signal (`signalDbm`, dBm), Ammonia, Nitrate, Nitrite
(mg/L), dan Salinitas (ppt), bersama Temp, pH dan DO. Signal memakai RSSI
negatif, terpisah dari `signalStrength` persen lama. Nilai tepat pada minimum
atau maksimum termasuk normal; di luar rentang menghasilkan alarm warning
dan status Danger pada parameter tersebut. Status gabungan kualitas air tetap
mengikuti tujuh parameter air; alarm signal dipantau terpisah.

Kelima batas opsional diaktifkan dengan mengisi kedua angka; kosongkan keduanya
untuk menonaktifkan. Satu batas kosong, minimum ≥ maksimum, tipe bukan angka,
atau angka di luar rentang parameter ditolak tanpa menyimpan sebagian perubahan.
API `pond.threshold` memakai `signalDbmMin`/`signalDbmMax` dan pola yang sama
untuk parameter lainnya. Field yang tidak dikirim mempertahankan konfigurasi;
pasangan `null` menghapus batas dan menutup alarm aktif dengan audit operator.
Pada rilis fitur ini tidak ada angka budidaya yang diisikan otomatis. Lima batas
Kolam 1 kemudian diisi atas permintaan pemilik dengan profil nila di atas.

Perubahan batas menilai ulang pembacaan segar terbaru **per parameter dan
sumber**, termasuk saat paket terakhir hanya memuat parameter lain. Telemetri
lama tidak menggantikan bukti yang lebih baru; data stale tidak memicu alarm
kondisi terkini. Pemulihan satu parameter tidak menutup alarm parameter lain.
Verifikasi khusus: `npm run check:thresholds` pada QA loopback dengan SQLite
terisolasi, serta suite kalkulasi, preferensi, API operasional dan formulir UI.
Hasil QA: build, TypeScript dan ESLint lulus; 203 pemeriksaan threshold,
199 alur UI, 120 API operasional, 66 kalkulasi dan 1.094 preferensi/komponen
lulus. Formulir threshold juga diperiksa pada desktop/ponsel, dark mode dan
bahasa Inggris. Perangkat/aktuator fisik tidak dipakai dalam pengujian.

## Periode, modal dan manajemen pengguna · 10 Oktober 2026

Filter laporan dashboard, monitoring sensor, aerator, alarm/notifikasi, logbook,
perawatan dan hasil peramalan memakai preset serta **Custom**. Rentang custom
inklusif dari 00:00:00 tanggal awal sampai 23:59:59,999 tanggal akhir, dalam WIB,
terlepas dari zona browser. Rentang kosong/tidak valid/terbalik tidak menampilkan
data atau menghasilkan ekspor. Filter sensor berlaku pada grafik, ringkasan,
riwayat dan ekspor; laporan biaya juga memfilter energi, logbook dan perawatan.
Energi tetap hanya menghitung interval meter yang kedua ujungnya berada dalam
periode, tanpa prorata. Kinerja seluruh siklus diberi label terpisah. Kartu
kondisi terkini, alarm aktif dan rekomendasi operasional tidak berubah menjadi
status historis ketika pengguna mengganti periode laporan.

Semua formulir tambah/edit, detail alarm/peramalan, pengaturan dan penghapusan
pengguna memakai dialog dengan penguncian fokus/scroll dan penutupan yang
diblokir saat menyimpan. Tabel aktif dashboard, termasuk parameter panduan IoT,
memakai pagination delapan baris, jumlah data dan tombol navigasi. Ekspor tetap
mencakup seluruh baris yang sesuai filter, bukan hanya halaman tabel aktif.

Admin dapat tambah/edit/hapus akun melalui **Manajemen User**. Nomor HP unik;
password baru minimal 10 karakter; password kosong saat edit mempertahankan
password. Role Petambak wajib memilih satu mitra dan boleh berbagi mitra dengan
akun lain. Semua kolam/tambak mitra tersebut dapat diakses melalui HTTPS,
snapshot realtime MQTT dan kontrol brush yang sudah diaktifkan. Petambak tidak
dapat melihat daftar kontak akun lain. Akun lama tanpa `partnerId` tetap memakai
`pond.userId` sampai admin menautkannya; tidak ada migrasi penugasan otomatis.

Perubahan role/status/mitra/password mencabut sesi akun terkait. Akun sendiri
tidak dapat dihapus/dinonaktifkan/diturunkan role-nya; admin aktif terakhir
dipertahankan. Penanggung jawab kolam/tambak harus dialihkan sebelum akun
dihapus, dinonaktifkan atau dipindahkan mitra. Penghapusan akun adalah pengarsipan
nonaktif dengan `deletedAt`: akses dicabut dan akun disembunyikan, tetapi
referensi riwayat serta nomor HP dipertahankan, termasuk saat server restart.
Password dan konfigurasi logger yang sudah ada tidak diubah oleh rilis ini.

Pengujian baru: `scripts/check-date-ranges.mjs`, `scripts/check-users.mjs`,
`scripts/check-workspace-ui.mjs` dan `scripts/check-user-realtime.mjs` (MQTT,
SSE, brush dan pencabutan sesi lintas akun satu mitra). Pengujian tulis wajib memakai QA loopback dan
SQLite terisolasi, tidak pernah database produksi.

Verifikasi rilis aplikasi `e811474`: TypeScript dan ESLint bersih; 54 pemeriksaan
perhitungan, 1.062 preferensi/SSR, 34 tanggal/akses, 120 API operasional,
65 CRUD akun, 51 hirarki/backup, 160 alur UI baru, 156 monitoring sensor,
43 modal perangkat, 11 UI mitra, 121 UI regresi, 91 MQTT dan 35 integrasi
akun–mitra melalui MQTT/SSE/brush lulus. Build Linux diuji dengan SQLite
sementara tanpa volume/kredensial produksi; 431 pemeriksaan baca-saja pada
domain produksi lulus. Uji restart proses juga memastikan akun awal yang
diarsipkan tidak muncul kembali. Fingerprint data, akun dan kunci perangkat
produksi identik sebelum/sesudah rilis. Tidak ada pengujian aktuator fisik.

## Panduan koneksi perangkat · revisi 5 · 10 Oktober 2026

**Lanjutan → Perangkat & IoT → Panduan koneksi alat ke EBII** memakai Times New
Roman dengan judul rata tengah. Device ID, Client ID/username, nama, batas
stale/offline, status brush, topik dan contoh ACK mengikuti perangkat terdaftar
pada kolam/tambak pilihan. Pembacaan panduan tidak mengambil atau menampilkan
password tersimpan; password tetap hanya muncul saat dibuat/diganti.

Enam langkah mengikuti modal registrasi/edit/password dan satu field MQTT,
13 parameter numerik, HTTPS/WSS pada `ebii.sivia.web.id`, ACK, buffer,
kontrol brush serta interval 30 detik. Narasi yang sudah tidak digunakan dan
penyebutan polling 15 detik di panduan dihapus. PDF privat disimpan terpisah
di `deliverables/panduan`, tidak dimasukkan ke Git atau aset publik.

Pemeriksaan SSR memastikan pemilihan perangkat, font, perataan, unit, parameter,
identitas serta batas kesegaran; `scripts/check-release.mjs` memeriksa kondisi
yang sama melalui browser tanpa mengirim telemetry atau mengganti password.

## Mitra dan Kolam/Tambak

Struktur operasional: **mitra → banyak kolam/tambak → perangkat dan riwayat**.
Mitra bertipe BUMDes, Perusahaan, atau Mitra lainnya. Admin mengelola mitra dan
unit pada **Mitra & Kolam/Tambak**; pemilih Mitra membatasi pilihan unit pada
semua modul operasional. `partnerId` menghubungkan unit dengan mitra;
`kind` membedakan `kolam`/`tambak`. `pondId`, URL/API lama dan kontrak MQTT/HTTPS
perangkat tetap dipertahankan. Bukan satu perangkat/database baru per mitra.

Akses Petambak yang sudah ditautkan berdasarkan `user.partnerId`; beberapa
akun dapat mengakses kolam/tambak mitra yang sama. Akun lama tanpa tautan tetap
memakai `userId` per unit. Metadata mitra pada snapshot HTTPS/MQTT difilter
berdasarkan mitra akun dan unit yang dapat diakses.
Mitra yang sudah terkait unit tidak dapat diganti pada unit tersebut; penambahan
kolam/tambak pada mitra yang sama dilakukan melalui formulir unit baru.
Nama unit unik dalam satu mitra, namun boleh sama pada mitra yang berbeda.
Luas opsional: kosong/null berarti belum diketahui, bukan angka contoh/nol.

Database baru dimulai dari **BUMDes Amanah → Kolam 1 (`pond-001`)**.
Database lama tidak otomatis dihapus/diubah menjadi BUMDes saat startup.
`scripts/configure-bumdes.mjs` menyediakan dry-run dan koreksi eksplisit
`--apply --backup PATH` khusus tiga unit contoh Sekuro yang masih kosong.
Script menolak data perangkat, pembacaan, alarm, siklus, logbook, perawatan,
AI, notifikasi, kredensial atau brush yang sudah ada. Backup SQLite wajib
dibuat sebelum koreksi; identitas unit pertama, akun penanggung jawab,
threshold, akun/password dan tabel operasional lain dipertahankan.
Pengulangan setelah mitra mempunyai tambahan kolam tidak menghapusnya.

Pengujian tulis hanya pada QA loopback: `scripts/check-partners.mjs`
(hirarki, RBAC, koreksi/backup SQLite), `scripts/check-partners-ui.mjs`
(formulir nyata dan tampilan), serta suite MQTT/API/browser sebelumnya.
Jangan menjalankan suite penulisan terhadap database produksi.

## Monitoring Sensor

**Monitoring Sensor → Grafik riwayat sensor** menyediakan 13 parameter terukur
(delapan sensor dan lima pembacaan meter), jenis grafik **Garis/Area/Batang**,
sumber perangkat/manual dan periode 24 jam/7 hari/30 hari/1 tahun. Grafik memakai
maksimal 200 pembacaan terakhir dari satu sumber dan satu kolam/tambak; tidak
menggabungkan pembacaan manual dengan perangkat lain. Ringkasan dan riwayat
parameter mengikuti sumber yang dipilih. Tabel seluruh parameter tetap tersedia.
Status kualitas air bukan nilai numerik sehingga tidak dijadikan kurva sensor.

Tombol **Input manual** membuka modal native dengan 13 input opsional, waktu
ukur dan catatan. Validasi rentang, angka nol, kolom kosong, error server dan
penandaan `source=manual` tetap memakai backend semula. Modal mengunci scroll
latar, menahan fokus, bisa ditutup melalui Tutup/Escape, dan tidak dapat ditutup
selama penyimpanan berjalan. Menutup modal tidak mengirim pengukuran. Pergantian
kolam membuang isian modal lama; tidak ada pengisian nilai sensor buatan.

Pengujian tulis hanya QA loopback: `scripts/check-sensor-ui.mjs`. Suite memeriksa
13 parameter × tiga renderer grafik, sumber/periode/kolam terpisah, modal,
validasi, penyimpanan, fokus keyboard, ponsel, serta ID/EN dan dark mode.
`check-release.mjs` hanya membuka/menutup modal di produksi, tanpa submit.

## Aksi tabel dan modal Perangkat & IoT

Aksi di tabel memakai ikon berlabel aksesibilitas dan tooltip (edit, password,
detail, hasil perawatan, evaluasi, dan ulang notifikasi). Registrasi, edit dan
ganti password perangkat dibuka melalui modal, bukan formulir pada section lain.
Modal menggunakan dialog native yang sama dengan input manual sensor: fokus
terkunci, Escape/Tutup, scroll internal, dan penutupan ditahan saat menyimpan.

Form perangkat memiliki **Device ID**, satu **Client ID / Username MQTT**, dan
**Password perangkat**. Nilai input MQTT disimpan ke kedua identitas protokol;
Device ID tidak dapat diubah setelah registrasi. API tetap mendukung identitas
legacy yang berbeda; form menampilkan peringatan sebelum menyamakannya saat
Admin menyimpan edit. Tidak ada migrasi otomatis identitas atau password.

Edit dengan password kosong mempertahankan key lama. Modal ganti password
memakai `device.rotate`: password 12–128 ASCII dapat diisi atau dikosongkan
untuk menghasilkan key acak. Kredensial lama langsung dicabut setelah simpan.
Password khusus memakai salted scrypt; key acak memakai hash seperti sebelumnya.
Kredensial baru hanya muncul dalam modal, tersembunyi secara default, dan tidak
ikut snapshot. Petambak tetap baca-saja. Menutup modal tidak mengubah perangkat.
Firmware/logger harus diperbarui jika Admin sengaja mengubah identitas/password.

QA tulis loopback: `scripts/check-device-modals.mjs`, suite API/MQTT dan browser
IoT. `check-release.mjs` hanya membuka/menutup modal produksi tanpa submit.

## Rilis aktif · ikon aksi dan modal perangkat · 10 Oktober 2026

Frontend/Node API produksi `89240b6` sudah diterapkan di
`https://ebii.sivia.web.id`; Go tetap `114e348` tanpa restart. Tidak ada perubahan
dependensi, skema database, akun atau kredensial perangkat saat deploy.

- Build Linux webpack/TypeScript dan lint lulus; 969 pemeriksaan komponen,
  54 kalkulasi dan audit produksi nol kerentanan. Candidate tanpa volume/token
  produksi lulus 120 API, 102 UI operasional (termasuk semua tombol aksi tabel),
  43 modal/kredensial, 156 UI sensor, 91 MQTT/provisioning dan 45 UI IoT.
- Uji modal mencakup penyatuan identitas, fallback kosong/spasi ke Device ID,
  identitas legacy dan pembatalan, Device ID read-only, password lama tetap
  valid saat edit kosong, password khusus/acak, pencabutan key, error validasi,
  pending save, fokus/scroll, 320/390/768/1440, ID/EN dan light/dark.
  Tampilan desktop/ponsel dan dark mode diperiksa secara visual.
- Produksi lulus 299 pemeriksaan browser baca-saja Admin/Petambak. Modal
  perangkat dibuka/ditutup tanpa submit; tidak ada reset password, telemetri
  contoh, input manual uji atau perintah brush dikirim ke perangkat produksi.
  Tidak ada runtime/console error. Screenshot modal produksi diperiksa visual.
- Kedua layanan sehat, tunnel empat koneksi siap. Sidik state, akun/hash
  password dan device key identik sebelum/sesudah switch dan setelah browser
  publik. BUMDes Amanah, Kolam 1, lima akun dan satu perangkat tetap utuh.
- Backup SQLite konsisten, source bundle, build log, fingerprint dan rollback:
  `/home/sivia/sivia-ebii/ebii-releases/device-modals-20261010.coPOHr`.
  Image rollback `ebii-green-system-frontend:before-device-modals-coPOHr`;
  rollback mengganti image saja, tidak menimpa transaksi database terbaru.
  Alat fisik tidak diuji; penggantian password nyata tetap memerlukan pembaruan
  konfigurasi logger oleh teknisi berwenang.

## Riwayat rilis · grafik sensor dan modal manual · 10 Oktober 2026

Frontend produksi `fad9b21` sudah diterapkan di `https://ebii.sivia.web.id`.
Go tetap `114e348` tanpa restart; tidak ada perubahan API, dependensi, migrasi
database atau reset akun/perangkat. Implementasi menggunakan kembali komponen
grafik dan formulir yang ada, dengan renderer Recharts dan dialog native.

- Build Linux webpack/TypeScript normal lulus. Candidate terisolasi dengan
  SQLite sementara lulus 114 API, 83 UI operasional, 156 UI sensor/modal,
  85 MQTT/provisioning, dan 45 browser IoT. Tidak memakai volume/token produksi.
  Lint/TypeScript lokal, 956 pemeriksaan komponen/preferensi dan 54 kalkulasi
  lulus. Audit dependency produksi melaporkan nol kerentanan.
- Uji sensor mencakup semua 13 parameter × tiga renderer nyata, angka nol,
  pemisahan perangkat/manual/kolam, periode, validasi browser/server, satu
  penyimpanan manual, pencegahan penutupan saat pending, fokus keyboard,
  scroll modal, ukuran 320/390/768/1440 serta ID/EN/light/dark. Screenshot
  grafik, modal desktop/ponsel dan dark mode diperiksa secara visual.
- Produksi lulus 291 pemeriksaan browser baca-saja untuk Admin/Petambak,
  grafik terpilih, modal buka/tutup tanpa submit, MQTT WSS sesungguhnya,
  polling HTTPS 30 detik, logo, bahasa/tema, sensor/meter dan seluruh modul.
  Tidak ada runtime/console error. Tidak ada data sensor contoh, input manual
  uji atau perintah brush dikirim ke produksi.
- Dua layanan sehat, tunnel Cloudflare mempunyai empat koneksi siap. Sidik
  state operasional, akun/hash password dan device key identik sebelum/sesudah
  deploy dan pemeriksaan browser. BUMDes Amanah, Kolam 1, lima akun serta
  `ebii-amanah-kolam-01` dipertahankan. Belum ada pembacaan sensor di produksi;
  grafik sengaja menampilkan belum ada pengukuran, bukan angka simulasi.
- Backup SQLite konsisten sebelum build/switch, source bundle, log build,
  fingerprint dan script rollback berada di
  `/home/sivia/sivia-ebii/ebii-releases/sensors-ui-20261010.q3l9Zb`.
  Image rollback: `ebii-green-system-frontend:before-sensors-ui-q3l9Zb`.
  Pemulihan mengganti image saja, tidak menimpa transaksi database terbaru.
  Sensor, meter energi dan brush fisik belum diuji.

## Riwayat rilis · mitra dan kolam/tambak · 10 Oktober 2026

Frontend produksi menggunakan `80429db` pada `https://ebii.sivia.web.id`, di
`/home/sivia/sivia-ebii`. Go tetap `114e348`: transport tidak berubah dan
container Go tidak direstart. Hierarki baru memakai SQLite, penugasan akun,
protokol perangkat dan modul yang sama; tidak ada database tambahan.

- Data produksi telah dikoreksi menjadi **BUMDes Amanah → Kolam 1** dengan
  jenis unit **Kolam**. `pond-001`, akun penanggung jawab, threshold, serta
  lima akun/hash password dipertahankan. Luas belum diketahui ditampilkan
  **Belum diisi**, bukan luas contoh. Dua unit contoh kosong Sekuro B/C
  dikeluarkan setelah backup; tidak ada perangkat/riwayat terkait kedua unit.
- Admin dapat menambah mitra BUMDes/Perusahaan/lainnya, kemudian beberapa
  kolam/tambak pada mitra tersebut. Pemilih Mitra dan Kolam/Tambak berlaku
  lintas modul; pendaftaran alat mencantumkan nama mitra dan unit.
  Hak akses tetap per penugasan unit, bukan otomatis seluruh mitra.
- Image Linux `ebii-green-system-frontend:partners-tCfUKa` dibangun normal
  dengan webpack/TypeScript. Candidate memakai SQLite sementara, bukan volume
  produksi: 51 pemeriksaan hirarki/backup/RBAC, 114 API, 83 browser operasional,
  85 MQTT/provisioning, 45 browser IoT dan 11 browser mitra lulus.
  Lokal juga lulus lint/TypeScript, 54 kalkulasi, 928 komponen, Go race/vet,
  50 integrasi dan 36 pengiriman HTTP/MQTT nyata pada T+0/30/60 detik.
  Go race/vet Linux lulus. Audit dependency produksi: nol kerentanan.
- Kedua layanan sehat, tunnel memiliki empat koneksi siap, HTTPS publik normal
  dan HTTP dialihkan 308. Probe MQTT WSS menolak identitas tak terdaftar.
  MQTT realtime serta polling HTTPS 30 detik tidak berubah. Pengujian tulis
  hanya pada QA; tidak ada telemetry/brush uji atau mitra contoh baru di produksi.
- Produksi lulus 277 pemeriksaan browser baca-saja: login dan cakupan kedua
  role, hierarki mitra/unit, formulir admin, snapshot MQTT sesungguhnya,
  pergantian HTTPS/MQTT, sensor/meter, panduan, modul, tema/bahasa, logo dan
  viewport 320/390/768/1440. Screenshot dashboard, manajemen mitra dan ponsel
  diperiksa; tidak ada runtime/console error. Sidik data operasional setelah
  browser identik dengan sesudah koreksi konfigurasi.
- Backup SQLite konsisten sebelum koreksi, salinan backup wajib script,
  source bundle, log build dan sidik data berada di
  `/home/sivia/sivia-ebii/ebii-releases/partners-20261010.tCfUKa`. Seluruh state selain
  konfigurasi mitra/unit, tabel akun/hash password, device key dan tabel brush
  identik sebelum/sesudah koreksi. Integrity check SQLite lulus.
  Image sebelumnya: `ebii-green-system-frontend:before-partners-tCfUKa`.
  Rollback image tidak boleh menimpa database dengan backup lama setelah
  terdapat transaksi baru. Dua unit contoh lama masih dapat ditelaah dari backup.
- Volume workspace lokal sempat tidak terpasang; pengerjaan memakai salinan
  Git terpisah. Setelah volume kembali tersedia, commit disinkronkan ke
  repository server dan workspace asli tanpa mengubah berkas pengguna di luar
  scope. Sensor, energy meter dan brush fisik belum diuji.

## Riwayat rilis · realtime dan registrasi perangkat · 10 Oktober 2026

Frontend dan Go produksi memakai commit `114e348` pada
`https://ebii.sivia.web.id`, di `/home/sivia/sivia-ebii`. Kedua container sehat;
tunnel Cloudflare memiliki empat koneksi siap. HTTPS normal sudah dapat diakses
dari workspace tanpa penggantian DNS; HTTP publik dialihkan 308 ke HTTPS.

- Tombol **Realtime MQTT** aktif menerima snapshot database yang dibatasi per
  sesi melalui MQTT WSS `/mqtt`. Snapshot diterima langsung sebagai pesan MQTT,
  bukan event SSE yang memicu pengambilan data HTTPS. Status aktif baru muncul
  setelah pesan valid diterima. Bootstrap dan Perbarui tetap HTTPS.
- Tombol dimatikan menutup koneksi MQTT dan mengambil `/api/operations` melalui
  HTTPS setiap 30 detik. Gangguan MQTT juga memakai polling cadangan dan mencoba
  koneksi kembali. Pembaruan berhenti saat logout, termasuk fetch yang berjalan.
- **Admin → Lanjutan → Perangkat & IoT** dapat mendaftarkan Device ID, Client ID
  MQTT, username MQTT, dan password. Client ID/username boleh berbeda dari
  Device ID; identitas unik dan Device ID tidak dapat diubah setelah dibuat.
  Identitas kosong dibuat otomatis/default Device ID; password kosong saat
  registrasi dibuat acak, saat edit berarti tidak diganti.
- Password pilihan sendiri 12–128 karakter ASCII tanpa spasi awal/akhir, disimpan
  sebagai salted scrypt. Password/API key hanya ditampilkan saat dibuat/reset;
  tidak dikirim dalam snapshot. Browser memakai tiket MQTT baca-saja berumur
  lima menit yang terpisah dari password alat. Topik/payload tetap Device ID.
  Kredensial acak lama tetap diterima tanpa reset; rotasi dan nonaktif menolak
  kredensial lama. Panduan web dan Markdown firmware sudah disesuaikan.
- Linux candidate dengan SQLite sementara lulus 85 pemeriksaan MQTT/provisioning,
  112 API, dan 45 browser IoT: payload 13 field, ACL perangkat/sesi, logout,
  reset/rotasi, Client ID yang diganti, snapshot >100 KB, polling tepat 30 detik,
  fallback, serta brush virtual dengan ACK. Go race/vet lulus di lokal dan Linux;
  48 integrasi serta 36 pengiriman HTTP/MQTT nyata T+0/30/60 lulus di QA lokal.
  TypeScript/lint/build Linux, 54 kalkulasi, dan 903 komponen juga lulus.
- Produksi lulus 266 pemeriksaan browser baca-saja: MQTT WSS sebenarnya,
  pergantian mode kedua role, akses akun, modul, sensor/meter, JSON panduan,
  light/dark, ID/EN, logo dan viewport ponsel/desktop. WSS publik menolak
  identitas tak terdaftar; audit dependency produksi melaporkan nol kerentanan.
  Tidak ada publish sensor atau perintah brush uji ke produksi.
- Volume `ebii-green-system_ebii_data` dipertahankan. Sidik state, akun/hash
  password, serta device key identik sebelum/sesudah deploy dan QA browser.
  Cadangan SQLite konsisten, image sebelumnya, bundle dan log build berada di
  `/home/sivia/sivia-ebii/ebii-releases/realtime-20261010.441bwb`. Pemulihan image tidak
  mengganti database. Perangkat sensor, meter, dan brush fisik belum diuji.
- Snapshot penuh mempertahankan riwayat/grafik; untuk armada besar perlu delta
  terindeks dan pengukuran beban. PDF revisi 4 tetap menjadi panduan sebelumnya;
  pengaturan identitas MQTT khusus terbaru dijelaskan di web/Markdown.

## Migrasi domain dan server · 10 Oktober 2026

Target project: `/home/sivia/sivia-ebii`; domain `https://ebii.sivia.web.id`.
HTTPS dan MQTT WSS memakai domain yang sama, melalui tunnel Cloudflare khusus
EBII; frontend host hanya mendengarkan loopback port 8094. Konfigurasi privat
berada di `/home/sivia/sivia-ebii/ebii-config`, bukan di Git. Compose menggunakan nama
project `ebii-green-system` agar nama volume tetap `ebii-green-system_ebii_data`.

Perintah operasional server baru dari root project:

```sh
docker compose --env-file /home/sivia/sivia-ebii/ebii-config/project.env up -d --no-build
docker compose --env-file /home/sivia/sivia-ebii/ebii-config/project.env ps
systemctl status ebii-cloudflared.service ebii-mqtt-tls.timer
```

Pada migrasi awal: runtime frontend `daa6847`; image
`ebii-green-system-frontend:migration-20261010-2BcgNa`. Image Go `74fce91`
dipindahkan utuh; kode transport tidak berubah. Kedua container sehat, tunnel
memiliki empat koneksi siap, serta unit tunnel/timer TLS aktif saat boot.

- SQLite disalin konsisten setelah menghentikan hanya dua layanan EBII lama;
  pemeriksaan integritas lulus dan berkas hasil restore identik. Sidik state,
  akun/hash password, serta API key tetap sama setelah login/logout QA. Lima
  akun dan tiga tambak dipertahankan; tidak ada pembacaan sensor yang dikarang.
- Build Linux webpack/TypeScript normal, Go race/vet/build, 112 API terisolasi,
  54 kalkulasi, 880 komponen, dan 260 browser HTTPS baca-saja lulus. Browser
  memeriksa Admin/Petambak, delapan sensor, meter, JSON, tema/bahasa, logo,
  serta responsivitas. Screenshot dashboard, dark/mobile, dan panduan diperiksa.
- DNS publik Cloudflare/Google/Tailscale sudah menjawab domain baru. Cache
  NXDOMAIN macOS sempat tertinggal; QA eksternal memakai A record publik
  dengan hostname/SNI dan verifikasi sertifikat tetap aktif. HTTPS normal
  dari server baru, WSS publik dari server baru dan workspace, serta penolakan
  endpoint tanpa autentikasi lulus. Tidak ada publish sensor/brush ke produksi.
- Token integrasi dan CA lama identik; sertifikat MQTT baru sesuai hostname,
  chain valid, dan renewal kedua tidak menerbitkan ulang sertifikat yang valid.
  Toolchain Go 1.27.1/dependensi tersedia di `/home/sivia/sivia-ebii/ebii-tools`; rebuild
  tanpa stamp VCS menghasilkan binary identik dengan binary yang dipindahkan.
- Server lama hanya menjalankan pengalihan HTTP 308 ke domain baru pada port
  8094. Container frontend/Go lama dan timer TLS lama dihentikan; volume lama
  disimpan untuk pemulihan. Tidak ada dua database produksi aktif. Aplikasi
  lain di server baru mempertahankan container ID yang sama.
- Backup SQLite, source/config awal, bundle, dan log verifikasi tersedia di
  `/home/sivia/sivia-ebii/ebii-releases/migration-20261010.2BcgNa`. Cadangan asal tetap di
  `/home/ebii-releases/migration-20261010.RkHcUn` pada server lama. Jangan
  mengaktifkan database lama sebagai produksi setelah ada transaksi baru;
  hentikan penulisan dan salin balik backup konsisten terbaru terlebih dahulu.
- PDF panduan revisi 4 memakai domain baru, empat halaman A4 dan Times New
  Roman tersemat; seluruh halaman diperiksa. Dokumen sebelumnya dipertahankan.
  Logger harus memakai endpoint baru; sensor, meter, dan brush fisik belum diuji.

Bagian rilis sebelumnya di bawah adalah riwayat server/domain lama.

## Riwayat rilis · sensor dan energy meter · 10 Oktober 2026

- DO `do` (mg/L), salinitas `salinity` (ppt), serta energy meter V/A/W/kWh/PF
  tersedia pada input, grafik, riwayat, dan ekspor. Kartu air tetap terpisah dari
  panel meter agar dashboard sederhana. Batas DO dan salinitas dapat diatur;
  alarm/notifikasi DO lama ditampilkan kembali tanpa mengubah penyimpanan.
- Logger gabungan dapat mengirim 13 nilai numerik dalam satu frame. Payload
  lama tetap diterima; parameter tidak terbaca boleh dihilangkan. Identitas
  perangkat, autentikasi, interval 30 detik, domain, dan isolasi akun tetap sama.
- Panduan web memakai blok JSON berindentasi, field yang ditandai, serta contoh
  ACK dan brush terpisah. PDF revisi 3 berisi empat halaman A4, font Times New
  Roman tersemat; setiap halaman dirender dan diperiksa. PDF lama dipertahankan.
- QA lokal: Go race/vet dan cross-build Linux; lint/TypeScript; build produksi
  webpack Node 22 tanpa mock font; validasi/rentang, alarm, kalibrasi, raw values,
  serta HTTP/MQTT/SQLite diuji. Pengiriman nyata T+0/30/60 lulus untuk semua field.
  Browser memeriksa Admin/Petambak, responsivitas, font/domain, JSON, dan ekspor.
- Deploy berhasil ke `https://ebii.sivia.id` setelah akses SSH pulih. Runtime
  frontend/validasi penyimpanan memakai `e8b4372`, image
  `ebii-green-system-frontend:sensors-20261010-xK5eAQ`. Build webpack normal
  Node 22/Linux dan TypeScript lulus tanpa mock font. Transport Go tetap
  `74fce91`; kode service tidak berubah sehingga container tidak direstart.
- Calon image diuji dengan SQLite sementara dan Go runtime yang sama, tanpa
  volume/kredensial produksi: 13 field, raw values, HTTP bridge, ACK, deduplikasi,
  batas salinitas, rewrite MQTT, serta 112 pemeriksaan API/RBAC lulus.
- 260 pemeriksaan browser HTTPS produksi baca-saja lulus: Admin/Petambak,
  delapan sensor, lima pembacaan meter, JSON valid untuk seluruh contoh,
  font/domain panduan, light/dark, ID/EN, logo, dan viewport 320/390/768/1440.
  Tangkapan layar landing, kedua dashboard, dark mode, ponsel, dan panduan
  diperiksa. Health publik serta WSS/subprotocol/autentikasi negatif lulus.
- Kedua service sehat. Named volume `ebii-green-system_ebii_data` tidak diganti;
  sidik state, akun/hash password, dan API key identik sebelum/sesudah deploy
  serta setelah pemeriksaan browser. Tidak ada migrasi, reset akun, atau
  injeksi sensor ke produksi. Login/logout hanya mengubah sesi.
- Backup source dan SQLite konsisten (integrity check lulus), bundle, hasil
  pemeriksaan, serta rollback ada di `/home/ebii-releases/sensors-20261010.xK5eAQ`.
  Image rollback `ebii-green-system-frontend:before-sensors-20261010-xK5eAQ`;
  `rollback.sh` mengembalikan image saja, bukan database. Sensor, meter,
  dan brush fisik belum diuji; tidak ada perintah brush dikirim ke produksi.

## Delapan modul

1. **Perangkat & Integrasi IoT**: registrasi meter/sensor, API key per perangkat (hanya tampil sekali), rotasi, online/stale/offline, waktu pengukuran dan waktu diterima.
2. **Pusat Alarm**: Temp/pH/DO dan batas Ammonia, Nitrate, Nitrite, Salinitas, kehilangan telemetri, anomali daya, pemulihan, acknowledgement terpisah, penanggung jawab, catatan tindakan, antrean Telegram/WhatsApp dan retry. Worker memeriksa kondisi setiap 60 detik walaupun browser ditutup. Alarm Alkali/Acid tidak ditampilkan, tanpa menghapus rekamannya.
3. **Aerator Intelligence**: V/A/W/kWh/PF, status running, jam operasi terkonfirmasi, alarm beban rendah/tinggi/operasi di luar ekspektasi yang menetap selama durasi konfigurasi. expectedOn adalah ekspektasi, bukan perintah kendali atau scheduler otomatis.
4. **Monitoring Sensor**: Signal (dBm), Temp (°C), pH, Ammonia (mg/L), Nitrate (mg/L), Nitrite (mg/L), DO (mg/L), Salinitas (ppt), dan Status. Input manual, grafik, riwayat, dan ekspor juga menerima V/A/W/kWh/PF; data manual tidak dianggap sebagai konsumsi meter IoT. Dashboard menempatkan lima pembacaan meter pada panel tersendiri. Alkali dan Acid tetap tidak ditampilkan, tanpa menghapus data lama.
5. **Logbook & Siklus**: tebar, pakan, pergantian air, kematian, sampling, panen, biaya/tindakan, tutup siklus, estimasi survival dan FCR berbasis catatan. Siklus ditutup tidak menerima catatan tambahan.
6. **Biaya, Energi & Karbon**: selisih meter aktual, tarif terkonfigurasi, biaya logbook/perawatan, intensitas kWh/kg panen, perbandingan baseline estimasi, faktor emisi dengan sumber/tahun/wilayah. Tidak ada faktor emisi atau tarif universal yang dikarang.
7. **Perawatan & Kalibrasi**: rencana/jatuh tempo, penyelesaian dan biaya, koefisien skala/offset sensor. Data mentah disimpan; koreksi hanya berlaku untuk pembacaan berikutnya, tidak menulis ulang sejarah.
8. **Peramalan & Evaluasi**: regresi linier sederhana per sumber/parameter, holdout kronologis terakhir 25%, MAE dibanding baseline nilai terakhir, aktual yang cocok waktu/sumber, error aktual dan umpan balik petambak. Minimum 6 sampel dalam 24 jam, rentang minimal 5 menit dan sampel terakhir tidak lebih lama dari 30 menit; horizon 15–360 menit. Prediksi bukan diagnosis dan tidak memakai persentase confidence buatan.

## Menjalankan

### Preferensi tampilan · pembaruan workspace 8 Oktober 2026

Landing page, login, demo tamu, dan dashboard memakai light mode serta bahasa Indonesia secara bawaan, termasuk ketika tema perangkat pengguna gelap. Tombol bulan/matahari dan pemilih ID/EN tersedia di navigasi. Pilihan disimpan setahun pada cookie `ebii_theme` dan `ebii_language`; server memvalidasi nilainya dan menginisialisasi HTML sebelum halaman dirender. Tidak ada perubahan pada cookie autentikasi, akun, password, atau database.

Logo tetap menggunakan aset asli `EBII Green System Logo - Light.png` dan `EBII Green System Logo - Dark.png`. Delapan field sensor beserta Status berlaku pada kartu, riwayat, formulir manual, pilihan grafik/model, dan kalibrasi sensor air. Batas DO dapat diubah kembali; salinitas memakai pasangan batas opsional. URL lama `/dashboard/do` tetap dialihkan ke halaman sensor terpadu. Data/API legacy tetap kompatibel, tanpa menghapus data historis. Nama tambak/perangkat, catatan pengguna, rupiah, dan waktu WIB tetap mempertahankan data asal.

`npm run check:preferences` memeriksa render komponen kedua role, inisialisasi cookie, ID/EN, logo, parameter, data kosong, dan non-mutasi data tanpa membuka server atau database. Router/jaringan dan dimensi grafik menggunakan stub; ini bukan pemeriksaan visual browser. Pengujian Playwright pada `scripts/check-release.mjs` juga mencakup penggantian tema/bahasa dan persistensi setelah reload.

Panduan koneksi alat tersedia pada **Lanjutan → Perangkat & IoT**, dalam enam langkah: registrasi Admin, parameter/payload, HTTPS, MQTT WSS, brush dan fallback HTTP, serta verifikasi/troubleshooting. Bagian dapat dibuka satu per satu. Contoh angka hanya ilustrasi dan tidak mengirim data atau mengaktifkan relay. Device ID mengikuti perangkat yang diedit atau baru diregistrasikan; API key tidak dimasukkan dalam contoh.

Pengujian penulisan dilakukan pada database lokal terisolasi; pengujian rilis produksi hanya membaca data operasional. Build produksi normal membutuhkan akses Google Fonts dan harus dijalankan pada Linux untuk image server. Bagian rilis bertanggal sebelumnya di bawah merupakan riwayat, bukan penunjuk versi aktif.

Verifikasi lokal pembaruan ini: lint, TypeScript, build webpack normal, 47 pemeriksaan perhitungan, 829 pemeriksaan komponen/preferensi, 90 pemeriksaan API, 83 interaksi UI, dan 202 pemeriksaan rilis baca-saja lulus. Browser memeriksa viewport 320/390/768/1440 piksel, persistensi tema/bahasa, panduan HTTP/MQTT/brush, serta cakupan akun. Indikator scroll landing page tidak bertumpuk dengan kartu sensor pada layar pendek. Pemeriksaan logo menunggu gambar selesai dimuat setelah perubahan tema. Tangkapan layar light/dark desktop dan ponsel diperiksa secara visual. Tidak memakai mock Google Fonts pada build rilis.

### Riwayat rilis · domain dan Device ID · 9 Oktober 2026

| Item | Hasil |
| --- | --- |
| Revisi runtime frontend / Go | `74fce91` |
| MQTT publik | `wss://ebii.sivia.id/mqtt`, port 443; client wajib WSS |
| HTTPS perangkat | `POST https://ebii.sivia.id/api/iot/telemetry` |
| Payload / interval | deviceId, timestamp, enam nilai sensor / 30 detik |
| Font panduan | Times New Roman; bagian web lain tidak diubah |
| QA terisolasi | 834 komponen, 47 kalkulasi, 36 interval nyata, 48 integrasi, 20 UI IoT |
| Produksi baca-saja | 212 pemeriksaan browser Admin/Petambak, light/dark, ID/EN, responsivitas |
| Build / pemeriksaan | Linux webpack dan TypeScript; lint; Go test/race dan vet lulus |
| Data | Volume, state operasional, akun/hash password dan API key tetap sama |
| Backup / rollback | `/home/ebii-releases/domain-guide-20261009.GUrFBw` |

Probe tanpa kredensial terdaftar: `node scripts/check-mqtt-domain.mjs`.
Memverifikasi TLS publik, upgrade `/mqtt`, subprotocol `mqtt`, dan penolakan
autentikasi; tidak publish sensor atau perintah brush. Verifikasi domain dilakukan
dari luar host VPN: host tersebut timeout saat mengakses domain publik, termasuk
ketika runtime lama aktif. Kedua service aktif sehat. PDF revisi 2: tiga halaman
A4, Times New Roman tertanam; semua halaman diperiksa. Sensor/brush fisik belum diuji.

### Riwayat rilis light mode · 9 Oktober 2026

- Situs aktif: `https://ebii.sivia.id`. Image aplikasi memakai revisi `965f458`, dengan perubahan utama pada `fe1cb6b`. Build webpack normal dilakukan di Linux menggunakan Node 22, tanpa mock font, sebelum dikemas dengan `Dockerfile.runtime`. Container calon diuji memakai SQLite sementara, bukan volume produksi.
- Image aktif: `ebii-green-system-frontend:light-guide-20261009-DKuIZa`. Frontend dan MQTT/HTTP Go sehat; backend Go tidak direstart karena kode service tidak berubah. `go test ./...` dan `go vet ./...` juga lulus.
- 208 pemeriksaan browser HTTPS baca-saja lulus: login/logout Admin dan Petambak, HttpOnly/Secure, cakupan tambak, enam parameter sensor plus Status, light/dark, ID/EN, logo asli, panduan alat, serta responsivitas. Lima pemeriksaan endpoint tanpa autentikasi menghasilkan 401; unduhan CA dan handshake MQTT TLS dengan verifikasi CA/IP berhasil. SHA-256 kedua logo publik cocok dengan aset asli workspace.
- Volume `ebii-green-system_ebii_data` tetap dipakai. Sidik gabungan state operasional, pengguna/password hash, dan API key identik sebelum/sesudah deploy serta sesudah pengujian browser. Sesi login/logout tidak termasuk sidik tersebut. Terdapat lima akun dan tiga tambak; perangkat/pembacaan tetap nol sebagaimana sebelum rilis. Tidak ada reset password, injeksi data demo, atau pemulihan mundur database.
- Backup source, SQLite konsisten dengan pemeriksaan integritas, sidik data, bundle Git, dan script deploy: `/home/ebii-releases/light-guide-20261008.DKuIZa` (akses root). Image rollback: `ebii-green-system-frontend:before-light-guide-20261008-DKuIZa`. Rollback memakai image sebelumnya dan tetap mempertahankan volume database.
- Commit hanya berisi perubahan dalam `frontend/` dan `backend/`. `docker-compose.yml` tidak berubah; berkas proposal, paten, spreadsheet, serta logo tambahan pengguna tidak disertakan. Source server diperbarui secara fast-forward, tanpa push atau penulisan ulang riwayat. Pembaruan sesudah revisi image hanya catatan rilis dan pemeriksaan pengujian; tidak membutuhkan pergantian container.
- Belum menguji sensor/brush fisik. Firmware tetap wajib memverifikasi TLS, menangani application ACK, dan menjalankan auto-OFF lokal. Root server tersisa sekitar 2,5 GB (95% terpakai) saat rilis; tidak melakukan prune atau menghapus data aplikasi lain.

Node.js **22.13+** diperlukan (node:sqlite). Tidak perlu broker/database tambahan untuk pilot ini. Dependensi dipin melalui lockfile. Next.js diperbarui ke 16.3.8; SheetJS 0.20.3 diambil dari [CDN resmi maintainer](https://docs.sheetjs.com/docs/getting-started/installation/nodejs/), karena paket registry lama tidak menerima pembaruan tersebut.

    npm ci
    npm run build -- --webpack
    npm run start

EBII_DB_PATH menentukan lokasi database (default data/ebii.sqlite). Jangan menggunakan database produksi untuk pengujian. Cookie sesi HttpOnly berlaku 12 jam; password di-hash scrypt. Admin melihat semua tambak, petambak hanya tambak yang ditugaskan. Otorisasi ditegakkan oleh API, bukan localStorage.

Migrasi awal mempertahankan akun yang telah tersedia di proyek. EBII_ADMIN_PASSWORD dapat menentukan password admin **hanya saat database pertama dibuat**. Setelah itu gunakan menu **Keamanan Akun**. Ganti password awal masing-masing akun sebelum pemakaian operasional; jangan menyimpan password, API key, atau kredensial provider dalam repository/frontend. Password/API key tidak dikirim dalam snapshot dashboard.

## Menghubungkan ESP32 / gateway

1. Admin mendaftarkan tambak dan perangkat pada /dashboard/devices. Simpan API key yang ditampilkan sekali pada konfigurasi firmware secara aman.
2. Sinkronkan waktu perangkat (NTP), gunakan HTTPS dan verifikasi sertifikat server. Simpan paket lokal saat jaringan terputus lalu kirim batch dengan waktu ukur asli.
3. Kirim POST https://ebii.sivia.web.id/api/telemetry:

    Authorization: Bearer <API_KEY_PERANGKAT>
    Content-Type: application/json

    {
      "deviceId": "device-ID-DARI-DASHBOARD",
      "timestamp": "2026-10-04T02:00:00.000Z",
      "running": true,
      "values": {
        "voltage": 220,
        "current": 0.15,
        "power": 30,
        "energy": 12.345,
        "powerFactor": 0.91
      }
    }

Contoh angka di atas adalah contoh format, bukan data produksi. energy wajib berupa **meter kumulatif kWh**, bukan kWh per paket. running hanya dikirim jika firmware memang memiliki bukti status operasional. Meter aerator harus mengirim minimal power atau energy; parameter lain opsional. Sensor air dapat mengirim signalDbm, temperature, ph, ammonia, nitrate, nitrite, do, alkali, acid, dan signalStrength lama. DO/nitrogen dalam mg/L, suhu °C, alkali/acid dalam mg/L CaCO₃. signalDbm dalam dBm (-200 sampai 0); signalStrength lama tetap persen (0 sampai 100), tanpa konversi otomatis. Identitas kimia/amonia dan metode alat harus konsisten dengan SOP mitra; aplikasi tidak mengonversi otomatis TAN/NH₃ atau satuan nitrogen.

Untuk batch gunakan { "deviceId": "...", "readings": [{ "timestamp": "...", "values": {...}, "running": true }] }, maksimal 100 pembacaan/100 KB. Batch invalid ditolak seluruhnya (transaksi), identitas key harus cocok perangkat, paket duplikat perangkat+waktu diabaikan. Respons sukses berisi accepted, inserted, duplicates. Pengukuran manual duplikat menampilkan konflik agar pengguna tidak mengira data baru tersimpan. Pembacaan lebih tua dari 366 hari atau lebih dari 2 menit ke depan ditolak. Paket buffer historis tetap tercatat tetapi tidak menggantikan bukti alarm terkini. Rotasi key langsung mencabut key sebelumnya; perangkat nonaktif ditolak.

Gunakan endpoint realtime `POST https://ebii.sivia.web.id/api/iot/telemetry`.
MQTT melalui domain tersedia pada `wss://ebii.sivia.web.id/mqtt` (443, subprotocol
`mqtt`, client mendukung WSS), diproxy ke listener Go internal tanpa port baru
yang dipublikasikan. Client ID = username = deviceId; password = API key.
Payload mempertahankan deviceId, timestamp, delapan field sensor (termasuk DO
dan salinitas), serta lima field energy meter opsional; kirim setiap 30 detik.
Logger tanpa WSS dapat menggunakan HTTPS jika didukung. Panduan ringkas:
[PANDUAN-DATA-LOGGER-IOT.md](../backend/PANDUAN-DATA-LOGGER-IOT.md).
Panduan di Perangkat & IoT memakai Times New Roman; font bagian web lain tidak
diubah. Instalasi firmware, pemasangan meter aman, dan validasi sensor tetap
pekerjaan lapangan.

Gateway gabungan jenis water dapat mengirim sensor dan meter pada Device ID yang
sama. Selisih meter kWh dari gateway ini masuk laporan energi, tanpa mencampur
sumber/tambak. Meter terpisah memakai Device ID berbeda. Hindari penghitungan
ganda meter induk/submeter yang mengukur beban sama. Satu pembacaan belum cukup
untuk konsumsi; tanpa cakupan interval, konsumsi/emisi ditampilkan belum tersedia.

## Makna perhitungan

- Energi = selisih dua meter berurutan dari perangkat yang sama; reset negatif dilewati dan jumlah reset ditampilkan. Hanya interval dengan kedua ujung di dalam periode yang dihitung, tanpa prorata batas yang tidak diketahui. Angka bukan estimasi integral W. Satu sampel belum cukup menghitung konsumsi.
- Baseline = daya konfigurasi × jam-perangkat pada interval meter yang sama. Selisihnya **estimasi pembanding**, bukan klaim penghematan terverifikasi. Jika konfigurasi baseline/tarif diubah, laporan dihitung ulang memakai konfigurasi sekarang.
- Jam operasi hanya interval kedua ujung running=true dan gap ≤ batas offline; tidak mengarang uptime ketika koneksi hilang. Energi kumulatif dapat mencakup gap, runtime tidak.
- Survival = (tebar − kematian tercatat)/tebar, masih estimasi tanpa sensus/jumlah panen. FCR aktif memakai sampling bobot × estimasi ikan hidup dikurangi biomassa awal. Sesudah panen parsial FCR aktif tidak dihitung karena jumlah ikan tersisa tidak diketahui. FCR siklus ditutup memakai total kg panen − biomassa awal. Gain ≤ 0 atau data kurang menghasilkan “Belum tersedia”, bukan nol.
- Grafik menampilkan maksimum 200 sampel per sumber; tabel/ekspor memakai seluruh data yang masih disimpan dan cocok filter periode/parameter. CSV/Excel/PDF tersedia untuk sensor/DO, logbook dan energi. CSV/Excel menetralkan awalan formula dari teks pengguna.
- Batas kimia opsional diatur sebagai pasangan min/max. Mengosongkan pasangan menonaktifkan alarm parameter tersebut, dengan catatan audit. Nilai awal DO/pH/suhu merupakan template, bukan standar universal.

## Notifikasi eksternal

Pengiriman aktif hanya melalui bot WhatsApp dengan n8n dan WAHA. Kredensial
`EBII_WHATSAPP_BOT_TOKEN_FILE` dan `EBII_WAHA_API_KEY_FILE` dipasang sebagai Docker
secrets; URL, sesi, dan sakelar otomatis memakai `EBII_WAHA_URL`,
`EBII_WAHA_SESSION`, serta `EBII_WHATSAPP_AUTOMATION_ENABLED`. Nomor penerima dan
pilihan peringatan/ringkasan berasal dari akun serta preferensi masing-masing
Petambak. Pengiriman tidak memerlukan variabel Cloud API atau kanal Telegram.
Penjadwalan, cooldown, validasi bukti alarm, dan penolakan pengiriman ganda
dijelaskan pada bagian peringatan otomatis di bawah.

### Riwayat kejadian dan pengiriman WhatsApp · 15 Oktober 2026

Dashboard membaca `whatsapp_outbox` yang sama dengan bot. Setiap pesan memuat
semua ID alarm terkait, penerima, waktu proses, ID pesan dari gateway, serta
konfirmasi pemeriksaan atau permintaan bantuan melalui WhatsApp. Status nyata
dibedakan menjadi menunggu, sedang dikirim, diterima WhatsApp, gagal, hasil
belum pasti, dan dibatalkan. Penerimaan gateway tidak dianggap sebagai bukti
pesan dibaca atau kondisi kolam telah pulih. Status campuran untuk beberapa
penerima ditampilkan per jumlah hasil, bukan dianggap semuanya terkirim.

**Kondisi**, **Pengiriman WhatsApp**, dan **Petugas** pada Riwayat kejadian
dipisahkan. Peringatan yang belum memiliki pesan menunjukkan pilihan penerima
aktif/nonaktif; kejadian pulih tanpa catatan tidak dibuatkan status terkirim.
Petugas baru dianggap mengonfirmasi setelah tindakan web atau WhatsApp tercatat.
Tabel pengiriman juga memuat ringkasan harian yang berkaitan dengan kolam yang
dapat diakses penerima. Petambak hanya melihat catatan nomor sendiri; admin
melihat penerima di kolam yang dapat dikelolanya. Riwayat pengiriman dibatasi
tujuh hari, sedangkan riwayat kejadian tetap tersimpan.

Catatan antrean lama dipertahankan di database sebagai arsip, tanpa ditampilkan
sebagai pengiriman bot atau dijalankan kembali. Generator dan pengirim Telegram/
Cloud API lama beserta tombol retry-nya telah dihapus dari jalur aktif. Pengiriman
baru hanya dijalankan scheduler n8n melalui endpoint WhatsApp terautentikasi,
sehingga membuka dashboard atau mengirim telemetri tidak menggandakan pesan.

## Pengujian terisolasi

Terminal pertama (gunakan file database baru sementara):

    EBII_DB_PATH=/tmp/ebii-test-unique.sqlite npm run start -- --hostname 127.0.0.1 --port 3104

Terminal kedua:

    npm run lint
    npx tsc --noEmit
    npm run check:calculations
    npm run check:preferences
    EBII_TEST_URL=http://127.0.0.1:3104 npm run check:operations
    EBII_TEST_URL=http://127.0.0.1:3104 EBII_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs npm run check:ui

Pemeriksaan API/UI **membuat data pengujian**; hanya menerima hostname loopback. Jangan gunakan database yang akan dipasang ke produksi. check:ui memakai Playwright yang tersedia di lingkungan pengujian, bukan dependency aplikasi; channel browser default msedge, dapat diubah lewat EBII_BROWSER_CHANNEL. Artifact visual disimpan di .work/ebii-feature-qa. EBII_TEST_ADMIN_PASSWORD diperlukan jika password admin pengujian berbeda. Kasus mencakup RBAC, origin/CSRF, atomisitas/deduplikasi, key rotation, alarm/recovery/offline, kalibrasi raw, siklus/FCR, kimia opsional, AI holdout, ekspor, browser errors dan viewport mobile.

## Deployment & data

Dari root proyek server baru: `docker compose --env-file /home/sivia/sivia-ebii/ebii-config/project.env build frontend`, kemudian `docker compose --env-file /home/sivia/sivia-ebii/ebii-config/project.env up -d --no-deps frontend`. Port host **127.0.0.1:8094**, named volume `ebii-green-system_ebii_data` dipasang pada `/app/data`, healthcheck `/api/health`. File env mempertahankan nama project; jangan menjalankan Compose tanpa file tersebut pada direktori baru. Tunnel HTTPS meneruskan Host/X-Forwarded-Host serta X-Forwarded-Proto agar pemeriksaan origin dan cookie secure sesuai domain publik. Database lokal pengujian tidak ikut build.

Sebelum update simpan archive source dan tag image container aktif untuk rollback. Setelah pemasangan periksa health lokal/domain publik, login, log container, dan mount volume. Untuk rollback gunakan source/image backup, **pertahankan volume database**. Jangan menjalankan docker compose down -v.

SQLite memakai WAL dan transaksi. Backup konsisten: gunakan perintah .backup SQLite jika tersedia, atau hentikan container aplikasi sebentar, salin seluruh direktori data (sqlite/WAL/SHM), lalu hidupkan kembali. Jangan hanya menyalin file utama ketika writer aktif karena WAL juga berisi perubahan. Simpan backup di media lain dan uji pemulihan.

Implementasi saat ini cocok untuk pilot: state operasional JSON dalam satu row SQLite dan maksimum **50.000 pembacaan terbaru global**. Pembacaan lebih lama dapat terhapus dari retensi; ekspor/backup berkala sebelum batas tercapai. Saat jumlah perangkat/frekuensi meningkat, pindahkan telemetry ke tabel terindeks dengan pagination/retensi eksplisit dan buat backup terjadwal. Jangan menganggap retensi ini sebagai arsip tahunan tanpa batas.

### Build saat ruang Docker terbatas

Siapkan source pada direktori staging di partisi yang cukup ruang. Jalankan npm ci dan build webpack dalam container node:22-alpine dengan direktori staging/frontend di-bind ke /app. Cache npm dapat diarahkan ke /app/.npm-cache; CIRCLE_NODE_TOTAL=3 membatasi pekerja build Next.js ke dua. Setelah build sukses, dari staging/frontend jalankan docker build -f Dockerfile.runtime -t ebii-green-system-frontend:latest . untuk menghasilkan runtime standalone yang sama, tanpa menyimpan dependency build besar dalam layer Docker. Dockerfile.runtime.dockerignore hanya menyertakan standalone, static, dan public. Jangan menyalin standalone macOS ke container Linux; bangun pada OS/arsitektur target.

Audit setelah pembaruan: npm audit --omit=dev tidak menemukan advisory pada dependensi produksi saat pemeriksaan. npm audit lengkap masih melaporkan 5 temuan high pada rantai development ESLint/fast-glob/micromatch/braces. Registry menawarkan downgrade lint breaking sebagai perbaikan paksa; tidak diterapkan. Rantai lint tidak masuk runtime standalone, dan bukan berarti aplikasi mendapat jaminan bebas kerentanan. Audit perlu diulang berkala.

## Rilis terverifikasi · 4 Oktober 2026

- Aktif di https://ebii.sivia.id/; health versi 2026.10.operations, storage sqlite, container healthy.
- Lint, TypeScript, build produksi webpack serta **149 assertions** lokal lulus: API 84, perhitungan 22, browser 43. Browser menguji login, 13 halaman, pencatatan DO, format CSV/Excel/PDF dan delapan viewport mobile tanpa error console/runtime aplikasi.
- Build target Linux/Node 22 juga lulus. HTTPS publik memverifikasi login/logout admin dan petambak, cookie Secure/HttpOnly, cakupan tambak, dan delapan route baru. Fingerprint state database tetap sama setelah container stop/start.
- Database produksi tidak menerima fixture pengujian: saat rilis terdapat tiga tambak bawaan, nol perangkat dan nol pembacaan. Perangkat lapangan belum dihubungkan; kredensial Telegram/WhatsApp belum dikonfigurasi. Daftarkan perangkat dan sesuaikan SOP/tarif sebelum mulai. Ganti password awal akun melalui Keamanan Akun.
- Volume produksi: ebii-green-system_ebii_data. Backup source, database awal lengkap, dan source rilis berada di /home/ebii-releases/operations-20261004.HcNP4F (direktori terbatas root). Image sebelumnya: ebii-green-system-frontend:rollback-20261004; image rilis: ebii-green-system-frontend:operations-20261004.
- Untuk rollback aplikasi: pulihkan source-before.tar.gz ke /home/ebii-green-system, tag image rollback sebagai ebii-green-system-frontend:latest, lalu jalankan docker compose up -d --no-deps --no-build frontend. **Jangan hapus atau pulihkan mundur volume data jika telah ada transaksi baru**. Aplikasi lama tidak memiliki backend baru; penggunaan data operasional memerlukan versi baru kembali.
- Backup database awal ada dalam data-initial-backup, memuat sqlite/WAL/SHM yang disalin saat writer berhenti. Ini titik pemulihan awal, bukan backup transaksi setelah tanggal rilis. Jadwalkan backup operasional setelah sistem mulai menghasilkan data.
- Tidak ada commit/push ke GitHub. Source server dan workspace diperbarui; berkas proposal dan pekerjaan lain tidak diubah.

## Dashboard sederhana · 4 Oktober 2026

Tampilan dashboard kembali mengikuti susunan lama: pemilih tambak, kartu kualitas air, peringatan, status aerator, energi dan karbon. Lima parameter utama adalah suhu, pH, amonia, nitrat, dan nitrit. Data kosong tetap ditampilkan sebagai belum tersedia; data lama tidak diberi status normal.

- Menu utama kembali menjadi 9 item untuk Admin dan 7 untuk Petambak. Sembilan menu tambahan tetap tersedia dalam bagian **Lanjutan**, yang tertutup secara bawaan dan terbuka ketika halaman lanjutannya aktif.
- Tampilan sederhana menjadi bawaan kedua role. Tombol **Tampilan Detail** membuka grafik; pilihan disimpan dengan kunci preferensi `ebii_dashboard_view_v2`. Preferensi lama tidak memaksakan kembali tampilan detail.
- Kartu dan grafik mengikuti tambak serta sumber yang dipilih. Paket terlambat tidak menggantikan pengukuran terbaru; sumber manual dan perangkat tidak digabung. Nilai nol hasil ukur tetap valid.
- Estimasi emisi tetap khusus penggunaan listrik. Energi memerlukan interval meter valid; faktor emisi memerlukan sumber, tahun, dan wilayah. Tidak ada kontrol aerator atau angka simulasi yang ditambahkan.
- Lint, TypeScript, build macOS/Linux, 30 pemeriksaan perhitungan, 84 pemeriksaan API, 62 pemeriksaan UI, dan 10 pemeriksaan UI dengan data terukur lulus. Pengujian yang menulis data hanya memakai database lokal terisolasi.
- Setelah pemasangan, 33 pemeriksaan UI HTTPS produksi lulus, termasuk login/logout Admin dan Petambak. Sidik isi tabel pengguna, state operasional, dan API key tetap identik sebelum/sesudah pembaruan; password hasil reset dipertahankan.
- Cadangan source dan SQLite konsisten berada di `/home/ebii-releases/dashboard-simple-20261004.3VV6Yz`. Image aktif: `ebii-green-system-frontend:simple-20261004-3VV6Yz`; image sebelumnya: `ebii-green-system-frontend:before-simple-20261004`. Volume database tidak diganti atau dipulihkan mundur.

## Pemulihan tampilan commit lama · 4 Oktober 2026

Bagian rilis di atas adalah riwayat, bukan penunjuk versi aktif setelah pemulihan.
Pemulihan menggunakan tata letak asli commit `2ec40cf`, bukan redesain dashboard
sederhana sebelumnya. Perubahan operasional sebelum pemulihan dicadangkan dalam
commit `d0f9314`.

- Sidebar kembali ke sembilan menu Admin atau tujuh menu Petambak, tanpa kelompok
  Lanjutan. Admin memakai dashboard detail asli; preferensi Petambak kembali
  menggunakan `ebii_petambak_mode`, dengan detail sebagai bawaan.
- Dashboard memakai kartu KPI, tombol pemilih tambak, delapan posisi kartu sensor,
  susunan dua kolom, panel aerator/alarm/ringkasan, dan bagian tren dari versi lama.
  Lima parameter kualitas air utama tetap suhu, pH, amonia, nitrat, dan nitrit;
  slot alkalinitas, keasaman, dan sinyal hanya menampilkan nilai jika memang ada
  pengukuran. Tampilan sederhana Petambak juga menggunakan komponen asli.
- Hanya presentasinya dipulihkan. Login database, cookie sesi, hash password,
  otorisasi API, volume SQLite, riwayat pengukuran, dan fungsi operasional
  dipertahankan. Akun demo, fluktuasi sensor acak, prediksi enam hari simulasi,
  klaim penghematan, serta sakelar kendali lokal tidak dikembalikan.
- Nilai nol terukur tetap valid. Paket parsial tidak menghapus parameter lain;
  paket lama masuk riwayat tanpa mengganti kartu terkini. Data kosong, data lama,
  dan batas yang belum diatur tetap diberi status netral. Kehilangan koneksi tidak
  ditampilkan sebagai kondisi air normal.
- Kartu KPI menghubungkan menu operasional yang sesuai, termasuk registrasi
  perangkat. Alarm dan keamanan akun tetap dapat dibuka dari topbar. Route modul
  tambahan tidak dihapus, walaupun tidak lagi memenuhi sidebar utama.
- Landing page dan login mempertahankan desain commit lama, dengan pengecualian
  label data demo yang jujur pada halaman publik dan penghapusan kredensial demo
  pada login. Tidak ada perubahan password atau migrasi database dalam pemulihan.

Cadangan sebelum pemulihan: `/home/ebii-releases/legacy-dashboard-20261004.zgVFtP`,
termasuk archive source, backup SQLite konsisten, dan sidik isi tabel pengguna,
state operasional, serta API key. Image rollback:
`ebii-green-system-frontend:before-legacy-20261004-GHy5AO`.
Image awal pemulihan: `ebii-green-system-frontend:legacy-20261004-zgVFtP`.
Rilis dengan label aksesibilitas tombol keluar pada ponsel menggunakan image
`ebii-green-system-frontend:legacy-20261004-zgVFtP-mobile`. Pemeriksaan rilis
menggunakan viewport ponsel 390 piksel dan memastikan dashboard tidak terduplikasi.
Git menyimpan perubahan sebagai commit baru; riwayat lama tidak ditulis ulang dan
tidak dilakukan push tanpa permintaan.

## Dashboard terbaru dan parameter sensor · 5 Oktober 2026

Tampilan operasional sebelum pemulihan (`d0f9314`) kembali digunakan, dengan
parameter utama yang diminta: Signal (dBm), Temp (°C), pH, Ammonia (mg/L),
Nitrate (mg/L), Nitrite (mg/L), dan Status. Mode ringkas/detail tersedia untuk
Admin maupun Petambak; modul tambahan dapat dibuka melalui Lanjutan atau menu
ponsel. Semua nilai tetap berasal dari database, bukan simulator.

- Signal baru dikirim sebagai `values.signalDbm` (angka antara -200 dan 0 dBm).
  `signalStrength` lama tetap persen; nilai dan riwayatnya tidak dikonversi,
  diganti satuan, atau dihapus. Jika hanya ada persen, kartu Signal dBm belum
  tersedia. Parameter DO, alkalinitas, keasaman, dan listrik tetap didukung
  pada modul terkait dan riwayat lama.
- Status dihitung dari lima parameter kualitas air, kesegaran setiap parameter,
  dan batas tambak. Data kosong atau batas belum lengkap tidak diberi status
  Normal. Paket terlambat dan sumber lain tidak mengganti kartu terkini.
  Pada tabel riwayat, status kesegaran dinilai saat halaman dibuka, bukan
  klaim bahwa kondisi historis masih berlangsung.
- Login, hash password, role, penugasan tambak, perangkat, API key, kalibrasi,
  pengukuran, alarm, biaya, siklus, dan hasil AI tetap dipertahankan. Tidak ada
  reset database, penggantian volume, atau pemulihan mundur data.
- Logo asli `public/EBII Green System Logo - Light.png` digunakan pada latar
  terang dan versi `Dark.png` pada latar gelap. Berkas Dark dengan nama asli
  `.png.png` disalin tanpa mengubah gambarnya; berkas pengguna tidak dihapus.
  Rasio gambar asli dipertahankan pada beranda, login, demo, sidebar, dan topbar.
- Pemeriksaan yang menulis data (`check:operations`, `check:ui`) hanya untuk
  database lokal terisolasi. `scripts/check-release.mjs` memeriksa situs aktif
  tanpa menulis data operasional; login/logout hanya mengelola sesi pengujian.
- Lint, TypeScript, dan build produksi macOS/Linux lulus. Database lokal terpisah
  digunakan untuk 47 pemeriksaan perhitungan, 90 pemeriksaan API, 84 pemeriksaan
  interaksi web, serta 157 pemeriksaan rilis baca-saja. Ekspor sensor CSV,
  Excel, dan PDF diuji dengan data dBm negatif; viewport 320/390/768/1440 piksel
  diperiksa dan tangkapan layar desktop/ponsel ditelaah secara visual.

Cadangan source dan SQLite sebelum pembaruan:
`/home/ebii-releases/latest-dashboard-20261005.PeWjZo`.
Image rollback: `ebii-green-system-frontend:before-latest-20261005-PeWjZo`.
Image rilis: `ebii-green-system-frontend:latest-20261005-PeWjZo`.

## MQTT / HTTP Go dan kontrol brush · 5 Oktober 2026

Transport MQTT TLS dan HTTP Go, SSE untuk dashboard, serta antrean/ACK brush
ditambahkan tanpa mengganti volume SQLite atau autentikasi akun. Petunjuk
payload, topik, autentikasi perangkat, CA MQTT, fallback HTTP, kontrak pengaman
firmware, build, dan pengujian ada di [backend/README.md](../backend/README.md).
Kontrol brush ada pada dashboard dan Perangkat & IoT, tetapi dinonaktifkan
secara bawaan. Status ON/OFF memerlukan laporan perangkat, bukan perubahan
optimistis di browser. Cadangan sebelum penambahan service berada pada
`/home/ebii-releases/go-services-20261005.5ziI76`.

## Chatbot WhatsApp Petambak · 14 Oktober 2026

Pesan pribadi WAHA diterima n8n pada `/webhook/sivia-waha-incoming`. Backend
EBII memeriksa nomor Petambak aktif dan hubungan akun–mitra, lalu Gemini
`gemini-3.8-flash` mengklasifikasikan pertanyaan. Nilai, satuan, batas kolam,
dan waktu pengukuran WIB disusun langsung dari database. n8n mengirim jawaban
melalui sesi WAHA `ebii_green_system` dan mencatat hasil pengiriman ke EBII.

Admin memakai menu Pengguna yang sudah ada untuk mendaftarkan nomor dan mitra;
registrasi tersebut dibaca pada setiap pesan. Format `08...`, `62...`, dan
`+62...` dinormalisasi; nomor ganda yang ambigu ditolak. Nomor tidak terdaftar,
akun nonaktif/dihapus, grup, broadcast, pesan sendiri, sesi lain, dan pesan
berumur lebih dari lima menit diabaikan. Identitas `@lid` diverifikasi melalui
pemetaan nomor WAHA. Gemini hanya menerima pertanyaan dan nama/ID kolam yang
diizinkan; tidak menerima nomor telepon, password, atau data mitra lain.

Contoh: `Sekarang pH air di kolam saya berapa?`, `Berapa suhu dan oksigen
terlarut di Kolam 1?`, `Tampilkan kondisi semua kolam saya`, `Ada peringatan?`,
atau `Berapa tegangan dan daya aktif alat?`. Data kosong, lama, alat offline,
dan simulasi ditandai sesuai kondisinya. kWh kumulatif tidak dinyatakan sebagai
pemakaian per hari; grafik riwayat dan pemakaian per periode diarahkan ke dashboard.

Kirim `Menu` atau `/Menu` (huruf besar/kecil bebas) untuk membuka pesan daftar
WhatsApp dengan tombol **Pilih layanan**. Sepuluh pilihan: kondisi air (suhu, pH,
DO, salinitas), senyawa nitrogen (amonia, nitrat, nitrit), listrik dan energi
(termasuk meter kumulatif dan frekuensi), sinyal alat, peringatan kolam,
dashboard, bantuan, pengaturan pesan, prediksi saat ini, dan peramalan satu jam.
Nomor menu 1–8 dipertahankan; prediksi dan peramalan memakai nomor 9 dan 10.
Pilihan memakai data terbaru dari seluruh kolam yang
diizinkan; untuk kolam tertentu, tulis pertanyaan beserta nama kolamnya.
Menu dan klik diproses langsung tanpa Gemini, sementara pertanyaan bebas tetap
memakai chatbot Gemini sebelumnya. Setiap klik memeriksa ulang akun dan mitra.

Balasan daftar WAHA NOWEB dibaca dari `listResponseMessage` di `_data.message`,
termasuk pembungkus ephemeral/view-once. Hanya ID pilihan `ebii:*` yang dikenal
diterima; judul pilihan tidak dijadikan instruksi. Balas angka `1`–`10` juga
memilih layanan yang sama. Jika gateway secara pasti menolak daftar (HTTP
400/404/405/422/501), n8n mengirim satu menu teks bernomor. Respons sukses,
timeout, dan gangguan server tidak memicu pengiriman ulang. Jika aplikasi
WhatsApp tidak membuka daftar, gunakan angka sesuai nomor pada pilihan.

`POST /api/integrations/whatsapp` memerlukan header privat `X-Sivia-Bot-Token`.
Kunci Gemini, token integrasi, dan API key WAHA dipasang sebagai Docker secrets,
tidak dimasukkan ke Git/browser. Frontend dan n8n memakai jaringan
`sivia-automation`. Tabel `whatsapp_bot_messages` menyimpan deduplikasi, ID akun,
waktu, model, dan status pengiriman selama tujuh hari, tanpa teks pertanyaan.
Batasnya 12 pesan per menit per akun, termasuk menu dan klik. Selain cadangan
untuk penolakan daftar di atas, pengiriman gagal/meragukan tidak diulang
otomatis agar tidak menggandakan pesan; kirim pertanyaan baru untuk mencoba
lagi. ID pengiriman menerima format normal `id` dan format NOWEB `key.id`;
respons 2xx tanpa ID dicatat `unknown`. Gangguan Gemini memakai pengenal lokal
untuk pertanyaan sederhana.

`npm run check:whatsapp-bot` memakai SQLite terisolasi dan provider tiruan.
Uji kandidat memakai salinan privat database serta API Gemini asli. Alur n8n
diuji sampai pencatatan pengiriman melalui penampung pesan lokal; pengujian
tersebut tidak mengirim pesan WhatsApp. Pengiriman nyata dipicu pesan Petambak.

### Prediksi dan peramalan melalui WhatsApp · 15 Oktober 2026

- **9. Prediksi saat ini** mengestimasi sampel terbaru memakai riwayat sebelum
  sampel tersebut. Nilai terukur, estimasi, dan galat sampel ditampilkan terpisah;
  status kondisi mengikuti pengukuran, bukan angka estimasi.
- **10. Peramalan 1 jam** menghitung proyeksi 60 menit dari waktu permintaan.
  Pertanyaan langsung seperti `Peramalan pH di Kolam 1 untuk 2 jam lagi`
  dapat memilih horizon 15–360 menit. Tanpa durasi, horizon 60 menit;
  permintaan besok, jam absolut, atau di luar rentang dijelaskan tanpa diam-diam
  diganti dengan horizon pendek. Durasi gabungan dapat ditulis `90 menit`.
- Bot memakai `sensorSeries`, `currentEstimate`, `sensorForecast`, dan evaluasi
  yang sama dengan web: regresi lokal dibanding model nilai terakhir, dipilih
  melalui validasi kronologis. Default menampilkan tujuh parameter air dengan
  DO lebih dahulu; sinyal dapat ditanyakan khusus. Listrik/meter energi tidak
  diperlakukan sebagai parameter prediksi kualitas air.
- Sumber dengan pengukuran valid terbaru dipilih per parameter dan diberi label.
  Riwayat manual dan perangkat tidak digabung. Data simulasi, waktu mendatang,
  alat offline/nonaktif, monitoring nonaktif, data lama, jeda telemetri, atau
  riwayat yang tidak cukup tidak menghasilkan estimasi yang dianggap terkini.
- Balasan menyertakan waktu WIB, batas kolam, model terpilih, MAE, RMSE,
  jumlah uji, dan akurasi historis dalam toleransi ±10% lebar batas kolam.
  Akurasi ini bukan persentase kepastian masa depan. Tanpa batas, status dan
  akurasi tidak dinyatakan aman/tersedia. Pemeriksaan berdasarkan nilai terukur
  di luar batas diprioritaskan, disusul potensi risiko proyeksi; arahan memakai
  SOP yang sama dengan web tanpa dosis kimia atau perubahan peralatan otomatis.
- Hasil merupakan pratinjau sesuai waktu permintaan dan tidak mengubah sensor,
  alarm, atau arsip AI. Untuk menyimpan dan mencocokkan proyeksi dengan nilai
  aktual nanti, gunakan **Simpan peramalan terbaru** di web. Laporan panjang
  dibatasi secara utuh per parameter; rincian tersisa ditandai dan dapat
  ditanyakan kembali dengan nama kolam/parameter.
- Menu/angka/klik tidak memanggil Gemini. Pertanyaan bebas tetap memakai Gemini
  sebagai pengenal maksud; perhitungan angka selalu dari database dan model
  lokal. Pengenal lokal juga mendukung prediksi/peramalan saat Gemini gagal.
  Pembatasan akun/mitra diperiksa ulang setelah panggilan Gemini. Mematikan
  pesan otomatis tetap mengizinkan balasan prediksi/peramalan yang diminta.

`npm run check:whatsapp-bot` mencakup menu lama/baru, kesamaan hasil model dengan
web, horizon, galat/akurasi, batas akses, sumber terpisah, mutu data, dan kegagalan
provider menggunakan database terisolasi, tanpa pengiriman WhatsApp nyata.

### Peringatan otomatis dan ringkasan harian WhatsApp

Workflow n8n `SIVIA — Peringatan dan ringkasan harian Petambak` memanggil
`POST /api/integrations/whatsapp/notifications` setiap menit dengan token
integrasi yang sama. Backend merekonsiliasi alat offline tanpa menunggu
dashboard dibuka, menyiapkan antrean persisten, memeriksa ulang akun/mitra,
lalu mengirim melalui WAHA. Panggilan ini tidak memakai Gemini.

Petambak membuka `Menu` → **8. Pengaturan pesan**. Pilihan mencakup aktifkan
semua, hidup/matikan peringatan, ringkasan 07.00 WIB, 17.00 WIB, keduanya,
matikan ringkasan, atau hentikan semua. Perintah teks yang sama tersedia jika
daftar tidak dapat dibuka. Akun lain mulai tanpa langganan; nomor pemilik
proyek yang telah diverifikasi dan meminta fitur ini diaktifkan saat deployment.
Mengganti nomor pada akun menghapus langganan lama. Chatbot tetap tersedia
meskipun semua pesan otomatis dihentikan.

Peringatan menggabungkan kejadian baru per kolam. Bukti parameter harus masih
segar, berada di luar batas saat ini, dan berasal dari alat aktif atau catatan
manual yang ditandai. Data simulasi/future/terlambat tidak menjadi bukti kondisi
air terkini. Peringatan konektivitas mengikuti status perangkat. Jeda minimum
antar pesan kolam mengikuti pengaturan cooldown sistem (minimum lima menit).
Kejadian yang sama tidak dikirim berulang, termasuk setelah restart. Jika alat
pulih sebelum antrean terkirim, peringatan dibatalkan. Antrean kedaluwarsa
setelah satu jam sehingga gangguan gateway tidak membanjiri pesan lama.
Saat gateway kembali siap, kejadian yang belum pernah terkirim diperiksa ulang
dengan bukti terbaru sebelum dibuatkan pesan baru.

Pilihan **Sudah dicek** mencatat penerimaan dan tindakan pada detail peringatan
yang sudah ada; kondisi aktif tidak diubah. **Perlu bantuan** mencatat permintaan
bantuan di detail peringatan dashboard admin, bukan mengirim chat langsung
kepada admin. Aksi dibatasi penerima aslinya, cakupan kolam terkini, serta tujuh
hari sejak peringatan disiapkan, dan tidak mencatat tindakan ganda.

Ringkasan berisi suhu, pH, DO, salinitas, batas, waktu WIB, jumlah
peringatan tercatat/bukti terkini, dan konsumsi energi tercatat 24 jam terakhir.
Energi dihitung dari selisih meter per perangkat memakai perhitungan dashboard;
interval reset, data manual, dan simulasi tidak dijumlahkan. Estimasi biaya
hanya muncul jika tarif admin sudah diisi. Jadwal memakai tanggal WIB,
deduplikasi per akun/tanggal/jam, dan jendela pengiriman maksimal satu jam. Aktivasi
setelah jadwal tidak memicu ringkasan susulan untuk jam yang sudah lewat.

Mulai 16 Oktober 2026, sakelar peringatan menjadi sakelar **Pengiriman otomatis
ke WhatsApp**: OFF menghentikan peringatan **dan** ringkasan, walaupun jadwal
07.00/17.00 masih tersimpan. Pemilihan jadwal saat OFF hanya menyimpan jadwal;
bot dan web menandainya **dijeda**. Mengaktifkan kembali sakelar setelah waktu
jadwal tidak mengirim laporan susulan untuk jadwal yang terlewat.

Ringkasan hanya memenuhi syarat bila semua kolam yang terhubung sedang dipantau,
semua perangkat aktif selain simulasi berstatus online, dan masing-masing kolam
memiliki suhu, pH, DO, serta salinitas yang valid dan segar. Catatan manual tetap
didukung saat tidak ada logger yang offline. Monitoring nonaktif, perangkat
offline/stale/belum pernah mengirim, data kosong/parsial/lama, sumber nonaktif,
simulasi, dan waktu alat terlalu maju membuat laporan dilewati. Slot tersebut
dicatat **Dibatalkan** beserta alasan dan tidak dikirim ulang saat alat kembali
online, termasuk bila masih dalam jam jadwal. Antrean yang tadinya sehat juga
dibatalkan jika data menjadi offline/lama sebelum pengiriman. Pemeriksaan
diulang setelah gateway siap, tepat sebelum pesan dikirim. Peringatan
konektivitas tetap mengikuti sakelar otomatis; chatbot yang diminta pengguna
tidak ikut dihentikan.

`whatsapp_preferences`, `whatsapp_outbox`, dan `whatsapp_alert_events` menyimpan
langganan, status gateway, serta deduplikasi. Riwayat antrean disimpan tujuh hari;
ID kejadian yang masih aktif dipertahankan agar tidak dikirim ulang. `sent`
berarti gateway menerima pesan dengan ID, bukan bukti penerima membacanya.
Timeout/interupsi ditandai `unknown` dan tidak dicoba ulang otomatis. Penolakan
daftar yang pasti memakai satu cadangan teks. Dua pekerjaan diproses per
panggilan; akun nonaktif/ambigu/tidak terkait kolam dibatalkan sebelum dikirim.

`EBII_WHATSAPP_AUTOMATION_ENABLED=false` menonaktifkan pengiriman otomatis pada
backend. Untuk menghentikan jadwal, unpublish workflow notifikasi di n8n;
workflow chatbot tetap dipertahankan. Jangan memulihkan database lama untuk
rollback kode karena pengukuran baru harus tetap tersimpan.

Pengujian: `npm run check:whatsapp-notifications` memakai SQLite terisolasi dan
WAHA tiruan, mencakup akses, jadwal WIB, deduplikasi, cooldown, tindakan alarm,
gateway putus, serta pengiriman yang meragukan. Uji integrasi kandidat memakai
salinan database dan penampung pesan lokal, tanpa mengirim WhatsApp pengguna.

### Menghentikan pesan melalui website atau HP

Kartu **Pengiriman WhatsApp** tersedia di halaman **Peringatan**, **Akun**,
dan **Pengguna**. Tata letak menyesuaikan desktop maupun tampilan sederhana
Petambak di HP, dengan tombol sentuh minimal 44 piksel.

- Sakelar **Pengiriman otomatis ke WhatsApp** menghentikan/mengaktifkan seluruh
  pesan otomatis untuk nomor tersebut. OFF langsung membatalkan antrean
  peringatan dan ringkasan. Jadwal harian tetap tersimpan sebagai pilihan yang
  dijeda dan baru berlaku kembali pada jadwal berikutnya setelah diaktifkan.
- **Ringkasan harian WhatsApp** memilih nonaktif, 07.00 WIB, 17.00 WIB,
  atau keduanya.
- **Hentikan semua pesan otomatis** mematikan peringatan dan ringkasan sekaligus.
- Petambak mengatur nomornya sendiri. Admin dapat memilih nomor Petambak yang
  akan diatur. Nomor tidak valid/ambigu atau akun nonaktif tidak dapat diaktifkan,
  tetapi admin tetap bisa menghentikan pengirimannya.

Perubahan langsung disimpan pada preferensi yang sama dengan bot WhatsApp
(`Menu` → **Pengaturan pesan**). Website memperbarui status saat kembali ke
tab dan setiap 30 detik selama tab terlihat. Pengaturan yang gagal disimpan
tidak ditampilkan seolah berhasil. Sensor, batas kualitas air, dan riwayat
alarm tetap berjalan. Pesan yang telah diproses gateway tidak dapat dijamin
berhenti masuk setelah sakelar dimatikan.

API sesi `GET/PATCH /api/whatsapp-preferences` memakai cookie HttpOnly dan
validasi Origin. PATCH menerima `userId` serta perubahan `alerts` (boolean)
dan/atau `hours` (array kosong, 7, 17, atau keduanya). Hak akses diperiksa
ulang dari akun terkini; Petambak tidak dapat membaca atau mengubah nomor lain.
Pengaturan tidak menerima nomor penerima bebas maupun kredensial gateway.

Penyimpanan preferensi dan pembatalan antrean dilakukan dalam satu transaksi.
Mematikan sakelar otomatis segera membatalkan antrean alarm dan ringkasan; mematikan jadwal ringkasan
membatalkan antrean jadwal yang dinonaktifkan. Pesan yang telah dibatalkan
sebelum pengiriman tidak menghalangi evaluasi baru saat diaktifkan kembali.
Jika daftar ditolak gateway, akses dan preferensi diperiksa ulang sebelum
pengiriman menu teks cadangan.

Uji browser: `npm run check:whatsapp-preferences-ui` memerlukan kandidat
terisolasi pada `http://127.0.0.1:3105`, gateway penampung pesan lokal pada
port 18097, dan modul Playwright melalui `PLAYWRIGHT_MODULE`. Pengujian ini
memeriksa desktop, HP, kontrol admin, kepemilikan akun, sinkronisasi WhatsApp,
pembatalan antrean, serta kegagalan penyimpanan; jangan arahkan ke produksi.

## Baseline Model

Admin dapat membuka `/dashboard/ai-baseline` dari menu AI. Halaman menampilkan
dataset simulasi nila, ramalan 15/30/60 menit, dan galat uji per kolam dan parameter.
Unduhan ZIP memakai sesi admin di `/api/ai-baseline/dataset`.

Latih ulang snapshot yang sama dengan Python dan scikit-learn 1.9.1:

```sh
python scripts/train-baseline.py --source /path/to/verified-dataset \
  --output /path/to/new-release --run-id ebii-nila-YYYYMMDD
```

Direktori sumber berisi `sensor_synthetic.csv.gz`, `targets_1h.csv.gz`, dan
`EBII_SINTETIS_NILA_1_TAHUN_ML.zip` dari dataset Google Sheets terkait. Script
memeriksa checksum, urutan waktu, dan kecocokan target 60 menit sebelum
menyimpan model, dataset, dan laporan. Ridge serta Histogram Gradient Boosting
dipilih dengan MAE validasi. Galat akhir dihitung pada periode uji terpisah.

Letakkan `report.json` dan `dataset.zip` di direktori `ai-baseline` di samping
`EBII_DB_PATH`. Dashboard membaca hasil inferensi yang dibuat saat pelatihan,
dengan waktu asal dari snapshot dataset. Simpan `models.joblib` dari pelatihan
sebagai artefak versi model di direktori rilis privat.
