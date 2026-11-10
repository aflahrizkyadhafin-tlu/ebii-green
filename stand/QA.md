# Stand 3D delivery gate

Design read: pameran edukasi budidaya nila, dengan model alat 3D yang dapat
disentuh dan diputar, mengikuti hijau, krem, mint, dan aksen emas EBII.
ENERGY 2 / RHYTHM 2 / MOTION 3. Model kolam dan alat menjadi fokus; navigasi
dan teks tetap tenang. Cahaya 3D memperjelas volume dan bahan. Titik emas
menandai kontak pada permukaan model. Kamera otomatis dipakai di latar untuk
telunjuk, dengan izin browser, status terlihat, dan tanpa preview video.
Kegiatan interaktif tetap memakai panggung dan kontrol yang sama. Nomor emas
menunjuk kelompok fungsi; bingkai emas menandai bagian terpilih. Tampilan urai
menyembunyikan kolam agar tidak menutupi bagian alat. Kamera memperhitungkan
delapan sudut bounding box dari arah pandangnya agar komponen tetap muat.
Skenario memakai keadaan yang sama untuk teks dan pose, dengan label edukasi.
Tur memiliki narasi opsional dan teks. Tidak ada kuis atau pengembalian akibat tidak aktif.
Tipografi terbaru memakai Plus Jakarta Sans untuk seluruh teks UI dan label 3D.
Bobot 600 membedakan judul/angka dari body 400; angka memakai tabular numerals.
Font lokal 27.348 byte menghindari permintaan font ke penyedia eksternal.
Brief terbaru meminta kolom kanan diisi video setinggi layar tanpa judul,
status, tombol, bingkai, atau padding. Kolom interaktif tetap di kiri dengan
perbandingan 8:4. Gambar tidak didistorsi; `cover` memangkas tepi agar tidak
ada letterbox. Header dan footer dibatasi ke kolom kiri. Pada ponsel, tiga tab
bergantian mengisi ruang yang sama. Tombol Jeda yang sudah ada di kiri
mengontrol animasi dan video, dengan target 44 px. Video kamera tetap tersembunyi.
Suara video kini aktif secara bawaan. Jika browser menolak autoplay bersuara,
video tetap berjalan senyap dan keterangan di kiri meminta satu interaksi nyata
untuk mengaktifkan suara. Pemilihan kamera hanya memakai pinch; hover tidak
memilih, tidak memiliki hitung mundur, dan tidak dapat diaktifkan kembali.

## Evidence

Brief terbaru menghapus peringatan "Masih menjelajah?". Dialog, hitung mundur,
pengembalian akibat tidak aktif, toggle Mode pameran, dan callback pencatat
aktivitas yang hanya dipakai penghitung tersebut dihapus. Jelajah 3D dan
kegiatan yang dipilih tidak ditutup setelah pengunjung berhenti bergerak.
Mode Animasi otomatis serta waktu tur tetap mengikuti kontrol yang dipilih.

- Lima suite lokal lulus: core 312, skenario core 170, kegiatan browser 92,
  kamera 76, dan pemutar video 107, total 757 assertions. Bekas batas 60/80
  detik serta penantian lima menit diuji memakai jam browser terkontrol.
  Pilihan alat, susunan komponen, kegiatan, jeda membaca, dan tab Video tetap
  terbuka tanpa dialog tidak aktif. Kamera yang dimatikan tetap mati.
- Model tangan asli, pinch terkontrol, 12 panduan, tiga skenario, tujuh tahap
  tur, serta video pada 15 viewport tetap lulus. Tidak ada unhandled error.
  MP4, poster, dan konfigurasi server tidak diubah; pengujian bukan pengukuran
  akurasi kamera atau keluaran speaker perangkat fisik.
- Browser publik lulus 10 pemeriksaan pada 1366×768 dan 390×844. Pilihan pH,
  bantuan yang dibuka, panduan mobile, jeda membaca, serta tab Video bertahan
  melewati batas lama dan penantian lima menit. Menu Interaksi tetap terbuka
  tanpa toggle Mode pameran; screenshot ditinjau. Tidak ada unhandled error.
- Publikasi lulus 96 pemeriksaan: 29 aset cocok, peringatan/toggle tidak ada
  dalam HTML, media mendukung byte range, file privat 404, homepage/Nginx
  serta 52 container tetap sesuai baseline. Satu permintaan awal modul
  mendapat HTTP 520 sementara; verifikasi ulang berhasil untuk semua aset.

## Evidence rilis penggantian video

Pembaruan terbaru menghapus label "Model ilustrasi, bukan data kolam" pada
panggung, menyederhanakan tombol menjadi Jeda/Lanjutkan, dan mengganti MP4
serta poster dari tautan baru pengguna. Model dan angka contoh tetap dikenali
melalui judul panduan, keterangan, serta "Contoh untuk penjelasan" yang sudah ada.

- Media baru: master 94.834.632 byte menjadi 25.090.349 byte, turun 73,54%.
  H.264 NVENC pada RTX 5070 menghasilkan 720×1280, yuv420p, 30 fps, 1.620
  frame, durasi container 54,016 detik. Faststart lulus. Seluruh 2.534 paket
  AAC serta timestamp identik dengan sumber; audio tidak diedit.
- Seluruh frame dibandingkan dengan sumber yang diskalakan menggunakan
  filter/rentang warna sama: SSIM 0,995521 dan PSNR 49,577527 dB. VMAF tidak
  diukur. Contact sheet enam bagian video ditinjau. Poster diambil dari
  video baru, bukan dibuat dari video lama.
- Nama MP4/poster baru serta versi URL `stand.js` menghindari cache rilis lama.
  Konfigurasi Nginx, backend, kamera, dan pemilihan pinch tidak diubah.
- Tiga suite lokal lulus: core 312, browser panduan 146 pada 13 viewport, dan
  pemutar video 107 pada 15 viewport, total 565 assertions. Audio baru terdekode
  menjadi PCM yang tidak senyap. Autoplay, loop, Jeda/Lanjutkan, dialog,
  visibilitas, retry HTTP 503, serta pemulihan izin audio lewat mouse/keyboard/
  sentuhan tetap lulus. Pemeriksaan browser terpisah memastikan label yang
  diminta telah hilang dan tombol berganti persis Jeda/Lanjutkan/Jeda.
- Screenshot desktop dan ponsel ditinjau. Aset media lama tetap dilayani untuk
  pengunjung yang halamannya sudah terbuka; halaman baru hanya memuat video
  dan poster baru. Tidak ada kontrol atau teks tambahan pada panel kanan.
- Publikasi terbaru: 98 pemeriksaan mencocokkan 29 aset, MP4 baru beserta
  byte range 1.024 byte, label HTML, URL baru, kebijakan kamera/CSP, file privat
  404, homepage, Nginx, dan 52 container. Browser publik mengulang 107
  pemeriksaan video pada 15 viewport tanpa unhandled error. MP4 publik cocok
  dengan SHA-256 `2984956daedce3826f9a288a4f5e8bafc2c5e35bc0c3efbba8dcf19bba94cb92`.

## Evidence rilis audio dan pinch

- Rilis audio dan pinch: tujuh suite lokal berjumlah 1.004 assertions, terdiri
  dari core 312, skenario core 177, browser panduan 146, kegiatan browser 95,
  kegiatan mobile 91, kamera 76, dan pemutar video 107.
- Browser yang mengizinkan autoplay memulai MP4 tanpa mute, dengan volume 1.
  Capture audio browser mendekode satu track dengan RMS puncak 0,221191;
  ini membuktikan adanya PCM yang tidak senyap, bukan keluaran speaker fisik.
- Browser Chromium baru dengan kebijakan autoplay terbatas tetap memutar gambar
  senyap sementara. Klik, keyboard, dan tap nyata mengaktifkan audio; klik
  sintetis dari pinch tidak mengubah izin browser. Jeda/lanjut mempertahankan
  suara. Semua 15 viewport dan pemulihan HTTP 503 tetap lulus.
- Model MediaPipe asli dengan foto tangan terbuka resmi menghasilkan penunjuk;
  hover menu dan pH selama 2,5 detik tidak memilih. Landmark pinch terkontrol
  menguji aktivasi 12 panduan, raycast alat, dialog, tab Video, dan jeda/lanjut.
  Dua bingkai mengonfirmasi pinch tanpa timer tunggu; menahan pinch tidak
  mengulang klik. Buka jari sebelum mencubit lagi; masuk dengan tangan sudah
  mencubit tidak memilih. Tidak ada toggle untuk mengembalikan dwell.
- MP4, poster, tata letak video penuh, backend dan konfigurasi layanan tidak
  diubah. Kamera/speaker fisik dan akurasi gestur pengunjung belum diukur.
- Publikasi audio dan pinch: 93 pemeriksaan mencocokkan 27 aset publik, route
  HTTPS, CSP/izin kamera, byte range, file privat 404, empat file homepage,
  Nginx, dan identitas/image/status 52 container. Browser publik mengulang
  107 pemeriksaan video pada 15 viewport, termasuk PCM dan kebijakan autoplay.
  Enam belas pemeriksaan publik tambahan menguji SDK asli untuk hover tanpa
  aktivasi, serta landmark pinch terkontrol untuk menu, DO, dialog, dan video
  mobile. Tidak ada unhandled error. Audio telah diizinkan lewat klik nyata
  sebelum gestur pinch menguji jeda/lanjut bersuara.

## Evidence rilis sebelumnya

- Rilis video penuh: tujuh suite lokal berjumlah 1.001 assertions, terdiri
  dari core 318, skenario core 178, browser panduan 146, kegiatan browser 95,
  kegiatan mobile 91, kamera 74, dan pemutar video 99.
- Pemutar diperiksa pada 15 viewport, termasuk 901×700 dan 960×640 di dekat
  breakpoint desktop. Kolom kanan menempel ke atas/bawah/kanan layar; rasio
  panel 2:1 tetap tepat. Rect video sama dengan rect panel, memakai cover,
  tanpa teks/kontrol native atau elemen UI tambahan. Kontrol kiri tidak
  tertutup video. Tidak ada overflow halaman.
- Autoplay dan loop asli tetap lulus. Jeda tampilan menghentikan video serta
  animasi; menutup dialog tidak membatalkan jeda manual. Retry untuk autoplay
  diblokir atau HTTP 503 berlangsung melalui interaksi halaman tanpa menambah
  tombol/status pada video. Kamera virtual dan gestur menguji kontrol bersama.
- Screenshot desktop dan ponsel ditinjau. File MP4 dan poster tidak diubah
  dalam rilis tata letak ini. Teks yang sudah tertanam dalam frame sumber
  tidak dihapus. Crop mengikuti rasio panel; perangkat fisik belum diuji.
- Publikasi video penuh: 90 pemeriksaan mencocokkan 27 aset, byte range,
  file privat, homepage, Nginx dan 52 container. Browser publik mengulang
  99 pemeriksaan pada 15 viewport. Sepuluh pemeriksaan tambahan memakai
  MediaPipe asli dan foto tangan resmi untuk menu, pH, tab Video, serta
  jeda/lanjut melalui kontrol kiri. Tidak ada unhandled error.

- Rilis video sebelum tampilan penuh: tujuh suite lokal berjumlah 978 assertions. Core 318,
  kelompok/skenario core 178, browser panduan 146, kegiatan browser 95,
  kegiatan mobile 91, kamera 74, dan video 76.
- Video sebelum tampilan penuh: autoplay tanpa klik, muted, inline, loop kembali ke awal, suara
  aktif/mati, jeda manual, pause/resume saat tab atau dialog berubah, dan
  preservasi jeda manual diuji pada MP4 sebenarnya. Autoplay diblokir dan
  unduhan 503 memiliki pemulihan yang berhasil. HTTP range mengembalikan
  206 dan hanya 1.024 byte yang diminta. Video ponsel tidak diunduh sebelum
  tab Video dibuka. Menontonnya menunda idle reset dan animasi panduan.
- Rasio panel desktop 2:1 terukur. Video, status, dan kontrol tetap muat pada
  13 viewport, tanpa scroll halaman. Native browser mendekode H.264/AAC
  720×1280, 30 fps, 54.016 detik. Performa pada perangkat fisik belum diukur.
- Tangan membuka Video, menjeda, melanjutkan, lalu kembali ke Model 3D;
  video yang disembunyikan berhenti. Pemilihan 12 panduan menggunakan menu
  ringkas di samping panel video. Inferensi asli dengan foto tangan tetap lulus.
- Renderer 3D yang dijeda tidak menambah frame identik saat video berjalan.
  Zoom membatalkan cache dan menghasilkan render baru; drag, pinch, marker,
  pemulihan WebGL, dan seluruh kegiatan tetap lulus suite panduan/kegiatan.
- Media: master 96.157.330 byte menjadi 24.536.366 byte, turun 74,48%.
  Encoding H.264 NVENC pada RTX 5070 mempertahankan 1.620 frame dan seluruh
  2.534 paket AAC. Faststart dibuktikan dari urutan atom MP4. Poster 6.324 byte.
  Seluruh frame didekode dan dibandingkan dengan referensi yang diskalakan ke
  720p: SSIM 0,996136 dan PSNR 50,059521 dB. Tidak ada klaim VMAF atau bahwa
  detail 1080p dipertahankan. Contact sheet enam bagian video ditinjau.
- Publikasi video: 90 pemeriksaan mencocokkan 27 aset CDN, byte range MP4,
  route HTTPS, file privat 404, empat file homepage, konfigurasi Nginx,
  dan identitas/image/status seluruh 52 container yang telah berjalan.
- Browser publik mengulang 76 pemeriksaan pemutar pada 13 viewport.
  Sepuluh pemeriksaan tambahan memakai model MediaPipe asli dengan foto
  tangan resmi melalui stream virtual: menu panduan, pH, tab Video, jeda,
  lanjut, dan kembali ke Model 3D berhasil. Video kamera tetap tersembunyi.
  Tidak ada unhandled error. Speaker dan kamera fisik belum diuji.

- Pembaruan font: 8 pemeriksaan memastikan face 400/600 dimuat dan CDP
  mendeteksi Plus Jakarta Sans sebagai font yang benar-benar merender judul,
  body, angka, dan tombol. Label canvas 3D memakai keluarga yang sama.
  Kegagalan unduhan font tetap menampilkan 3D dan fallback sans-serif sistem.
- Setelah penggantian font, 142 pemeriksaan browser pada 13 viewport serta
  91 pemeriksaan seluruh kegiatan pada enam viewport diulang dan lulus.
  Screenshot desktop dan ponsel ditinjau; pengujian memakai browser emulasi.
- Publikasi font: 82 pemeriksaan mencocokkan 24 aset, MIME WOFF2, homepage,
  Nginx dan 52 container. Delapan pemeriksaan browser publik memastikan font
  benar-benar dirender pada judul/body/angka/tombol, ponsel tidak overflow,
  dan tidak ada unhandled error. Hasil ada pada laporan rilis font privat.

- Core: 318 assertions; 12 susunan model, 255 geometri unik, 59.668 triangle
  pada geometri yang diperiksa. Semua vertex finite, setiap alat bervolume,
  gerak kincir/brush deterministik, dan resource geometri dibuang.
- Browser sebelum penambahan video: 142 assertions pada Chromium dengan renderer Three.js r187 dan
  WebGL 2 sebenarnya. QA headless memakai SwiftShader; ini bukan pengukuran
  kemampuan GPU atau layar sentuh fisik milik pengunjung.
- 13 viewport: 320×568, 360×640, 390×844, 568×320, 844×390, 768×1024,
  1024×600, 1280×720, 1366×768, 1536×864, 1600×950, 1920×800, 1920×1080.
  Semua 12 panduan muat; halaman tidak scroll; kontrol terlihat tetap 44 px.
- Raycaster benar-benar menemukan meter listrik dan ketukan membuka panduan
  yang sesuai. Drag dan pinch CDP dua jari mengubah hasil render. Reset
  mengembalikan gambar awal. Jeda membuat gambar tetap identik.
- Bantuan, tahap, penjelasan, keyboard, fullscreen, reduced motion, kegagalan
  WebGL, retry dan kehilangan/pemulihan context grafis diuji.
- Kamera sebelum penambahan video: 70 assertions. Kamera diminta saat halaman dibuka tanpa klik,
  video kamera hidup tetapi tersembunyi. Model MediaPipe asli memproses foto tangan
  resmi melalui stream virtual; landmark terkontrol memilih Next dan alat 3D
  melalui raycasting sebenarnya. Mikrofon tidak diminta dan tidak ada unggahan.
- Model tangan asli membuka menu Panduan dan memilih pH dari foto tangan
  resmi yang digerakkan pada stream virtual. Landmark terkontrol memilih
  seluruh 12 panduan di sidebar, menu ringkas, tab Panduan mobile, penjelasan,
  gulir petunjuk dua arah dan tombol tutup. Menahan setelah menu menutup
  tidak memilih elemen di belakangnya; penunjuk tetap pada lapisan modal.
- Stop, perpindahan tab/resume, izin ditolak, perangkat tidak ada, stream yang
  terlambat setelah pembatalan, pembatalan model, timeout model, dan pembatasan
  playback diuji. Kamera fisik pengunjung dan akurasi lapangan belum diukur.
- Kegiatan core: 178 assertions, mencakup 46 kelompok bagian pada 11 alat,
  anchor finite, bounds berubah dan kembali persis saat disusun, pembekuan
  rakitan, tiga skenario dengan animasi/status yang sesuai, batas idle 60+20
  detik, validasi pinch, hysteresis, dua bingkai, pelepasan, dan ujung di luar frame.
- Kegiatan browser: 95 assertions. Seluruh alat diuraikan, bagian difokuskan,
  skenario diselesaikan dan diulang, tujuh teks tur ditampilkan dan dilewati.
  Jeda, lanjut, mute, selesai, dialog yang menjeda tur, hitung mundur, lanjut,
  kembali sekarang, jeda pembaca, dan mode pameran nonaktif diuji.
- Narasi: siklus API terkontrol memeriksa bahasa, mulai, pembatalan saat jeda,
  lanjut dan mute. API tidak tersedia dan Chromium asli tanpa suara Indonesia
  menampilkan fallback teks. Speaker fisik dan suara OS pengunjung belum diuji.
- Kamera memilih melalui cubit sebelum dwell selesai, menahan tanpa pengulangan,
  melepas dan mencubit lagi pada tombol sama, masuk dengan tangan sudah mencubit,
  serta menonaktifkan cubit sambil mempertahankan dwell. Tangan membuka Interaksi,
  menguraikan, menyusun, dan memilih bagian. Idle tidak mengaktifkan kamera yang mati.
- Kegiatan mobile: 91 assertions pada 320×568, 390×844, 568×320, 844×390,
  1366×768, dan 1920×1080. Seluruh tujuh teks tur, fokus bagian, uraian, tiga
  skenario, label simulasi dan status narasi muat. Kontrol tetap 44 px dan
  halaman tidak overflow. Jumlah seluruh enam suite lokal: 894 assertions.
- Seluruh request aplikasi pada pengujian adalah GET ke origin statis. WASM
  berhasil berjalan dengan `wasm-unsafe-eval` tanpa JavaScript `unsafe-eval`.
- Browser publik: model tangan asli membuka menu dan memilih pH di laptop,
  lalu memilih tab Panduan dan DO pada viewport ponsel. Penunjuk berada pada
  lapisan dialog, tanpa video terlihat, scroll halaman atau unhandled error.
- Publikasi diperiksa melalui checksum source, direktori rilis, dan aset CDN;
  injeksi analytics Cloudflare yang sudah ada dikecualikan dari byte HTML.
  Hasil publik terbaru, hash homepage, konfigurasi Nginx dan identitas container
  dicatat dalam laporan rilis privat, terpisah dari hasil browser lokal di atas.
- Rilis interaktif sebelum perubahan font: 88 assertions, 22 aset cocok, HTTP menuju HTTPS,
  dokumen/tes privat 404, empat file homepage identik, Nginx tidak berubah,
  dan seluruh 52 container yang telah berjalan mempertahankan ID, image dan statusnya.
- Browser publik: 91 assertions mengulangi seluruh isi tur dan tiga skenario
  pada enam viewport. Tujuh assertion tambahan memakai model MediaPipe asli
  dengan foto tangan resmi melalui kamera virtual: Interaksi terbuka, menu
  skenario dipilih, dan skenario aerasi dimulai; video tersembunyi dan dapat
  dimatikan. Tidak ada unhandled error. Ini bukan uji kamera atau speaker fisik.
- Kontras palet: krem/latar 13,42; muted/latar 8,85; muted/surface 7,22;
  teks pilihan/mint 9,32; emas/latar 8,80; teks layar 3D/latar layar 11,77.
- Screenshot 12 model dan contact sheet ditinjau di rilis privat yang tercatat
  pada `/home/sivia/ebii-config/stand-release-path` setelah publikasi.

## Hard gate

- R-02 PASS: teks UI tidak memakai em dash atau pengisi promosi.
- R-03 PASS: 12 panduan diperiksa pada 13 viewport; tidak ada scroll halaman atau kontrol terpotong.
- R-17 PASS: angka diberi label contoh; tidak ada statistik hasil budidaya yang dibuat-buat.
- R-18 PASS: tidak ada testimoni atau orang fiktif.
- R-23 PASS: logo asli dipakai kembali; model 3D dibuat sesuai permintaan eksplisit pengguna.
- R-24 PASS: tautan brand menuju EBII; navigasi membuka panduan yang tersedia.
- R-25 PASS: enam pasangan warna terukur melebihi 4,5:1; kontrol dan label ditinjau pada screenshot.
- R-26 PASS: pilihan Panduan berupa tombol yang dipilih telunjuk; buka, pilih, gulir dan tutup dialog diuji. Kontrol 3D tidak aktif ketika renderer belum tersedia.
- R-26 PASS tambahan: keenam kegiatan memiliki aksi nyata; tidak ada kuis atau tombol dekoratif. Daftar bagian menyediakan alternatif hotspot di layar sempit.
- R-27 PASS: status izin/kamera/model, gagal dan retry, serta WebGL gagal/pulih diuji tanpa menghalangi panduan.
- R-28 PASS: bantuan menjelaskan sentuhan dan kontrol yang ada, tanpa FAQ generik.
- R-32 PASS: tombol native, dialog, pemulihan fokus, fokus model, panah, +/−, 0, Spasi, dan Escape diuji; menu tidak memerlukan popup select browser.
- R-33 PASS: UI dan geometri ditulis langsung dalam source menggunakan patch, bukan script pengganti source.
- R-34 PASS: satu tema pameran yang berfungsi, tanpa tombol tema kosong.
- R-35 PASS: kandidat Nginx dijalankan dan seluruh kontrol diperiksa dengan Chromium/WebGL 2.
- R-36 PASS: tidak ada persentase akurasi telunjuk, benchmark GPU, atau hasil sensor sebenarnya.
- R-37 PASS: peringatan tidak aktif beserta penghitung dan pengembalian otomatis dihapus sesuai brief. Jeda/Lanjutkan, video terbaru, dan rasio 8:4 mengikuti brief sebelumnya.
- R-38 PASS: angka tetap memiliki penanda "Contoh untuk penjelasan"; model edukasi tidak diklaim sebagai CAD pabrikan atau pengukuran kolam sebenarnya.
- R-39 PASS: target 44 px, label aksesibel, fokus terlihat, pause dan reduced motion; zoom browser tidak diblokir.
- R-39 PASS tambahan: dialog hitung mundur dan pengembalian akibat tidak aktif dihapus. Narasi tur dimulai oleh pengguna; audio video aktif secara bawaan mengikuti izin autoplay browser.
- R-40 PASS: logo/canvas memiliki ukuran; module lokal nonblocking; SDK tangan dimuat setelah izin, dan inferensi berjalan dalam worker.
- R-40 PASS tambahan: MP4 lebih kecil, faststart dan byte range; pemutar yang tersembunyi tidak bekerja atau mengunduh awal. Frame 3D identik dan posisi komponen stabil tidak diproses ulang.

## Purpose gate

- R-01 PASS: hijau/mint mengikuti EBII; emas menandai contoh, paket data dan lokasi sentuhan.
- R-04 PASS: tanda +/−, arah dan fullscreen menyatakan aksi kontrol, bukan ikon dekoratif.
- R-06 PASS: Plus Jakarta Sans konsisten untuk judul edukasi, UI dan label 3D sesuai permintaan pengguna; bobot dan ukuran membedakan hierarki, dengan file font lokal serta fallback sans-serif sistem.
- R-07 PASS: tidak ada grid dekoratif; kolam dan alat mengisi ruang berdasarkan fungsi edukasi.
- R-08 PASS: panah hanya untuk navigasi dan alur informasi pada layar ilustrasi logger.
- R-09 PASS: tidak ada badge pemasaran atau indikator live palsu.
- R-10 PASS: tidak ada glassmorphism; transparansi hanya menggambarkan air dan bagian probe.
- R-12 PASS: bayangan memisahkan model fisik dan menandai modal, bukan setiap kontrol.
- R-13 PASS: tidak ada glow UI menyeluruh; paket dan kontak emas menunjukkan simulasi/interaksi.
- R-14 PASS: tidak ada kartu fitur seragam; tombol panduan seragam karena fungsi navigasinya sama.
- R-19 PASS: gerak model menjelaskan mekanisme; titik, jejak dan cincin telunjuk menunjukkan pilihan; pause dan reduced motion tersedia.
- R-22 PASS: setiap mesh menggambarkan kolam, nila, sensor, alat pendukung atau anotasinya.

## Liveliness gate

- Dials PASS: ENERGY 2 / RHYTHM 2 / MOTION 3 tercermin pada satu panggung 3D yang aktif.
- Focal point PASS: model kolam atau alat pilihan mendominasi layar.
- Whitespace PASS: memisahkan pilihan, model dan penjelasan tanpa memperpanjang halaman.
- Accent PASS: emas mengarahkan perhatian ke kontak, data dan contoh pembacaan.
- Identity PASS: kolam nila, probe dan peralatan menggunakan bentuk dan warna EBII yang konsisten.
- Design read PASS: tujuan, audiens, identitas, arah 3D dan peran gerakan dicatat di atas.

## Craftsmanship and consistency

- C-1 PASS: alasan warna, pencahayaan, layout dan gerakan ditulis di atas.
- C-2 PASS: semua kontrol dijalankan; keadaan renderer tidak tersedia tidak menyisakan kontrol aktif yang kosong.
- C-3 PASS: setiap bagian mendukung pemilihan, pemahaman, atau pemeriksaan model.
- C-4 PASS: 13 viewport panduan, enam viewport seluruh kegiatan, semua 12 panduan dengan tangan, menu/scroll/modal, cubit, input manual, WebGL, izin kamera dan lifecycle diperiksa.
- C-5 PASS: deteksi telunjuk diuji dengan model nyata dan fixture; akurasi kamera fisik tidak diklaim.
- R-05 PASS: tampilan pameran 3D mengikuti isi alat, tanpa template landing page.
- R-11 PASS: geometri mengikuti alat; radius kecil hanya untuk kontrol dan modal.
- R-15 PASS: label aksi berbahasa Indonesia dan menyatakan perilakunya.
- R-16 PASS: tidak ada klaim promosi AI atau CTA generik.
- R-20 PASS: model kolam, nila dan perangkat menjaga identitas budidaya.
- R-21 PASS: latar gelap mengikuti identitas pameran EBII yang sudah dipakai.
- R-29 PASS: hijau, mint, krem dan satu aksen emas; baja memakai warna netral.
- R-30 PASS: tata letak berasal dari panduan alat, tanpa meniru produk lain.
- R-31 PASS: keputusan utama beserta tujuannya dicatat dalam design read dan purpose gate.
