# Stand 3D delivery gate

Design read: pameran edukasi budidaya nila, dengan model alat 3D yang dapat
disentuh dan diputar, mengikuti hijau, krem, mint, dan aksen emas EBII.
ENERGY 2 / RHYTHM 2 / MOTION 3. Model kolam dan alat menjadi fokus; navigasi
dan teks tetap tenang. Cahaya 3D memperjelas volume dan bahan. Titik emas
menandai kontak pada permukaan model. Kamera otomatis dipakai di latar untuk
telunjuk, dengan izin browser, status terlihat, dan tanpa preview video.

## Evidence

- Core: 305 assertions; 12 susunan model, 243 geometri unik, 54.388 triangle
  pada geometri yang diperiksa. Semua vertex finite, setiap alat bervolume,
  gerak kincir/brush deterministik, dan resource geometri dibuang.
- Browser: 120 assertions pada Chromium dengan renderer Three.js r187 dan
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
- Kamera: 29 assertions. Kamera diminta saat halaman dibuka tanpa klik,
  video hidup tetapi tersembunyi. Model MediaPipe asli memproses foto tangan
  resmi melalui stream virtual; landmark terkontrol memilih Next dan alat 3D
  melalui raycasting sebenarnya. Mikrofon tidak diminta dan tidak ada unggahan.
- Stop, perpindahan tab/resume, izin ditolak, perangkat tidak ada, stream yang
  terlambat setelah pembatalan, pembatalan model, timeout model, dan pembatasan
  playback diuji. Kamera fisik pengunjung dan akurasi lapangan belum diukur.
- Seluruh request aplikasi pada pengujian adalah GET ke origin statis. WASM
  berhasil berjalan dengan `wasm-unsafe-eval` tanpa JavaScript `unsafe-eval`.
- Pemeriksaan browser publik lulus: permintaan kamera otomatis, tanpa video
  terlihat, inferensi model lokal sebenarnya, 3D tetap berfungsi, mobile tanpa
  scroll, dan semua track berhenti setelah Matikan. Tidak ada unhandled error.
- Produksi: 89 assertions; 20 aset cocok dengan source, izin kamera dibatasi
  ke origin sendiri dan mikrofon nonaktif. Empat file homepage dan 12 container
  yang sudah berjalan terjaga. Injeksi analytics Cloudflare yang sudah ada hanya
  dikecualikan dari perbandingan byte HTML.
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
- R-26 PASS: semua kontrol memiliki perilaku; kontrol 3D dinonaktifkan ketika renderer belum tersedia.
- R-27 PASS: status izin/kamera/model, gagal dan retry, serta WebGL gagal/pulih diuji tanpa menghalangi panduan.
- R-28 PASS: bantuan menjelaskan sentuhan dan kontrol yang ada, tanpa FAQ generik.
- R-32 PASS: tombol, select, dialog, fokus model, indikator fokus, panah, +/−, 0, Spasi, dan Escape tersedia.
- R-33 PASS: UI dan geometri ditulis langsung dalam source menggunakan patch, bukan script pengganti source.
- R-34 PASS: satu tema pameran yang berfungsi, tanpa tombol tema kosong.
- R-35 PASS: kandidat Nginx dijalankan dan seluruh kontrol diperiksa dengan Chromium/WebGL 2.
- R-36 PASS: tidak ada persentase akurasi telunjuk, benchmark GPU, atau hasil sensor sebenarnya.
- R-37 PASS: 3D tetap dominan; brief terbaru mengaktifkan kamera di latar tanpa video preview.
- R-38 PASS: model serta angka disebut ilustrasi, bukan CAD pabrikan atau data kolam.
- R-39 PASS: target 44 px, label aksesibel, fokus terlihat, pause dan reduced motion; zoom browser tidak diblokir.
- R-40 PASS: logo/canvas memiliki ukuran; module lokal nonblocking; SDK tangan dimuat setelah izin, dan inferensi berjalan dalam worker.

## Purpose gate

- R-01 PASS: hijau/mint mengikuti EBII; emas menandai contoh, paket data dan lokasi sentuhan.
- R-04 PASS: tanda +/−, arah dan fullscreen menyatakan aksi kontrol, bukan ikon dekoratif.
- R-06 PASS: serif untuk judul edukasi dan Arial untuk kontrol; keduanya tersedia lokal.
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
- C-4 PASS: 13 viewport, input manual, WebGL, izin kamera, stream terlambat, timeout dan lifecycle kamera diperiksa.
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
