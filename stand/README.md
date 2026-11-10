# Stand interaktif EBII

Halaman statis untuk `https://sivia.web.id/stand`. Tidak memakai database,
login, API EBII, Gemini, atau perintah perangkat. Target utama satu layar
1920 × 1080. Tinggi aplikasi mengikuti viewport tanpa scroll halaman. Pada
layar kecil, pilihan panduan menjadi dropdown dan tab Animasi/Kamera atau
Panduan menampilkan isi secara bergantian. Penjelasan lengkap tetap tersedia
melalui tombol tersendiri. Dialog panjang dapat digulir tanpa menggeser halaman.

## Penggunaan

- **Animasi otomatis** memutar 12 panduan. Pilih panduan atau tahapan untuk
  membuka penjelasan tertentu. Tombol Jeda menghentikan ilustrasi dan perpindahan
  otomatis. Preferensi reduced motion memulai tampilan dalam keadaan dijeda.
- **Gerakan kamera** melacak 21 titik tangan dengan MediaPipe Hand Landmarker.
  Luruskan telunjuk untuk menampilkan titik bercahaya, jejak gerakan, dan
  penunjuk pada layar utama. Tahan penunjuk pada tombol panduan, tahap, panah,
  tab tampilan, atau penjelasan selama satu detik untuk memilih. Cincin menunjukkan
  waktu tunggu. Menahan tombol yang sama hanya menjalankan satu pilihan;
  keluar dari tombol untuk memilihnya kembali. Tekuk telunjuk atau keluarkan
  tangan dari kamera untuk membatalkan. Tombol izin, fullscreen, dan pengajaran
  tetap memakai mouse atau sentuhan agar tidak terpicu tanpa sengaja.
- **Kenali alat** mencocokkan ciri visual kamera dengan contoh yang direkam
  operator. Aktifkan kamera, pilih **Ajari kamera**, lalu rekam sedikitnya tiga
  contoh per alat untuk sekurangnya dua alat. Gunakan sudut sedikit berbeda
  dengan alat mendominasi bingkai. Maksimum delapan contoh per alat.
- Panah kiri/kanan memilih panduan. Spasi menjeda ketika fokus tidak berada
  pada tombol/formulir. Dialog dapat ditutup dengan Escape. Layar penuh
  menggunakan permintaan eksplisit pengguna dan dapat ditutup kembali.

Model pengenal bukan model khusus sensor EBII yang sudah dilatih. Ia memakai
MobileNet V1 0.25 sebagai pengekstrak ciri umum, kemudian membandingkan contoh
lokal yang dinormalisasi. Sistem memerlukan kecocokan yang cukup kuat, selisih
terhadap kelas kedua, serta tiga hasil konsisten sebelum mengganti panduan.
Nilai kemiripan bukan persentase akurasi. Probe yang tampak sama dapat tidak
terbedakan. Akurasi perangkat fisik belum diukur; pilih panduan manual ketika
hasil tidak yakin. Perekaman contoh adalah bagian dari persiapan stand.

Video hanya digunakan untuk analisis bingkai di memori. Aplikasi tidak merekam
video atau menyimpan foto. Ciri visual berupa vektor angka disimpan pada key
`sivia.stand.examples.mobilenet025.v1` di localStorage browser. Hapus contoh
melalui panel pengajaran. Jika penyimpanan diblokir, contoh hanya berlaku
selama sesi tersebut. Mode kamera memerlukan HTTPS, izin kamera, dan perangkat
yang mendukung. Mikrofon tidak diminta. Semua track kamera dihentikan ketika
berganti ke animasi, mematikan kamera, meninggalkan tab, atau menutup halaman.

Pelacakan telunjuk aktif pada kedua mode kamera. Model, WASM, dan SDK dimuat
hanya setelah kamera dinyalakan, seluruhnya dari domain sendiri. Inferensi
berjalan pada Web Worker agar pemilihan panduan tetap merespons. Mematikan
kamera juga menghentikan worker, menghapus efek, dan membatalkan waktu tunggu.
Jeda dan dialog menghentikan pemilihan telunjuk. Preferensi reduced motion
meniadakan jejak dan cahaya tambahan; penunjuk serta cincin tetap menunjukkan
posisi dan pilihan. Efek memakai Canvas 2D, tanpa dependensi renderer 3D.

Pemetaan dicerminkan seperti video kamera. Area tengah 70% kamera menjangkau
seluruh layar agar tombol di tepi dapat dicapai. Efek di video tetap berada
pada koordinat ujung telunjuk sebenarnya. Cahaya, ukuran tangan dalam bingkai,
dan kemampuan perangkat memengaruhi pelacakan; mouse, sentuhan, dan keyboard
tetap dapat digunakan.

Semua angka pada ilustrasi berlabel contoh. Bentuk alat adalah ilustrasi
prinsip dan dapat berbeda dari perangkat yang dipasang. Halaman ini bukan
petunjuk pengawatan listrik atau kalibrasi merek tertentu. Nilai contoh tidak
digunakan sebagai batas budidaya atau hasil sensor sebenarnya.

## Susunan dan pemeriksaan

`index.html`, `stand.css`, `stand.js`, `topics.js`, `art.js`, dan `recognition.js`
menangani panduan dan pengenalan alat. `hand-pointer.js` menggambar penunjuk
dan memproses pemilihan; `hand-worker.js` menjalankan model tangan. `assets/`
memuat logo asli proyek. `vendor/` memuat library,
model, lisensi, dan checksum yang dipin. Tidak ada dependensi runtime dari CDN.
Model alat dimuat ketika pengenalan diaktifkan; model tangan setelah kamera dinyalakan.

```sh
node stand/tests/check-core.mjs
STAND_QA_DIR=/tmp/sivia-stand-qa node stand/tests/check-browser.mjs
curl -fL https://storage.googleapis.com/mediapipe-assets/right_hands.jpg -o /tmp/sivia-hand-fixture.jpg
STAND_QA_DIR=/tmp/sivia-stand-qa node stand/tests/check-viewport-finger.mjs
```

Tes browser memakai Playwright yang tersedia melalui `PLAYWRIGHT_MODULE` dan
Chromium `/usr/bin/chromium`. Target tes kamera hanya kandidat terisolasi
`http://127.0.0.1:8298`. `nginx-preview.conf` adalah konfigurasi kandidat.
Pengujian memakai kamera virtual, objek sintetis, dan foto tangan resmi Google
untuk model tangan sebenarnya. Pemilihan tombol dan kehilangan tangan diuji
dengan keluaran landmark terkontrol. Tidak mengklaim akurasi kamera atau sensor
fisik. Bukti tata letak, kamera, model, dan gate desain dicatat di
`QA.md` beserta direktori rilis privat.

## Publikasi pada host yang sudah ada

Salin enam file aplikasi, `hand-pointer.js`, `hand-worker.js`, serta `assets/` dan `vendor/` ke
`/home/sivia/sivia-web-id/site/stand/`. Jangan publikasikan konfigurasi, tes,
atau dokumentasi sebagai aset aplikasi. Tambahkan isi `nginx-location.conf`
di dalam blok server yang sudah ada, lalu jalankan `nginx -t` dan reload
container web. Landing page Sivia dan konfigurasi tunnel tidak berubah.

Route stand mengalihkan permintaan HTTP dari proxy ke HTTPS. Kebijakan kamera
dan CSP dibatasi route stand. TensorFlow.js 4.22 memakai kompilasi JavaScript
dinamis; `unsafe-eval` diperlukan pada route ini dan telah diuji dengan model
lokal. Kebijakan CSP landing page tetap seperti semula. Tidak ada kredensial
atau script dari input pengguna pada halaman stand.

## Sumber dan versi

- TensorFlow.js 4.22.0 dari paket npm resmi `@tensorflow/tfjs`, Apache 2.0.
- MediaPipe Tasks Vision 1.2.2 dari npm resmi `@mediapipe/tasks-vision`, Apache 2.0.
  `vision_bundle.mjs` disajikan sebagai `.js` untuk MIME JavaScript pada Nginx.
  Loader dan WASM memakai varian module untuk Web Worker.
- [Hand Landmarker resmi](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker)
  memakai bundle float16 versi 1 dari bucket resmi `mediapipe-models` Google.
- Model MobileNet V1 0.25 / 224 dari bucket resmi TensorFlow.js Google.
  [Contoh resmi pemuatan MobileNet](https://blog.tensorflow.org/2018/04/a-gentle-introduction-to-tensorflowjs.html).
- [API TensorFlow.js](https://js.tensorflow.org/api/latest/) untuk LayersModel,
  pengambilan piksel, dan pembuangan tensor.
- [Dokumentasi kamera browser](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)
  untuk izin, secure context, dan aliran video.
- Konten parameter dan alat mengikuti parameter yang sudah didukung proyek:
  `frontend/lib/operations-types.ts`, `frontend/lib/sensor-analysis.ts`, serta
  alur logger dan brush yang ada. Tidak ada data produksi yang disalin ke stand.
