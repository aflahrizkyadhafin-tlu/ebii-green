# Stand 3D EBII

Frontend statis untuk `https://sivia.web.id/stand`. Semua alat dibuat sebagai
mesh bervolume dengan Three.js 0.187.0, bukan gambar sensor yang diputar.
Kamera diminta otomatis saat halaman dibuka untuk pelacakan telunjuk lokal.
Video tidak pernah ditampilkan. Halaman tidak menggunakan layanan inferensi
cloud, database, API perangkat, atau perintah kontrol kolam.

## Model dan animasi

- Kolam: dasar, dinding dengan bukaan ilustrasi, bibir, volume air, riak,
  gelembung, serta empat ikan nila dengan badan, mata, sirip, dan ekor.
- Tujuh probe: suhu, pH, DO, salinitas, amonia, nitrit, dan nitrat. Model
  memiliki badan, kepala, seal, kabel, label, serta bentuk ujung yang berbeda.
  Senyawa nitrogen dilengkapi model bola dan ikatan untuk rumusnya.
- Logger: rumah, panel, layar, sekrup, port, dudukan, dan antena.
- Meter listrik: rumah, layar enam pembacaan, tombol, terminal, dan kabel.
- Aerator: pelampung, rangka, motor, poros, hub, dan dua kincir berbilah.
- Brush: probe, bracket, motor, poros, lengan, kepala, dan bulu brush.

Ikan berenang, ekor bergerak, riak dan gelembung berubah, kincir berputar,
brush menyapu, molekul berputar, serta paket dan sinyal memperagakan alur
informasi. Semua gerakan memakai waktu simulasi yang sama. Jeda membekukan
waktu tersebut. Model dibuat sekali dan digunakan kembali saat berganti
panduan. Geometri, material, dan tekstur dilepas saat halaman ditutup.

Ukuran, bentuk, dan mekanisme adalah ilustrasi edukasi, bukan model CAD
pabrikan atau bukti spesifikasi perangkat. Angka layar berlabel contoh dan
tidak terhubung ke pembacaan kolam. Panduan bukan petunjuk pengawatan,
pengoperasian motor, atau kalibrasi model sensor tertentu.

## Interaksi

- Animasi otomatis berganti panduan setiap 18 detik. Jelajah 3D mempertahankan
  alat yang dipilih. Menyentuh model masuk ke mode jelajah.
- Satu jari atau drag mouse memutar pandangan. Pinch dua jari atau roda mouse
  melakukan zoom. Tombol +, −, dan Atur ulang sudut tersedia sebagai alternatif.
- Ketuk komponen pada model keseluruhan untuk membuka panduannya. Raycaster
  memilih geometri alat; titik emas berada pada permukaan model yang terkena.
- Sentuhan menampilkan indikator kontak. Kamera yang sudah diizinkan melacak
  telunjuk di udara menggunakan MediaPipe Hand Landmarker. Titik mengikuti
  ujung jari; tahan selama satu detik pada kontrol utama atau alat 3D untuk
  memilih. Menahan target yang sama tidak mengulang aksi. Tekuk telunjuk
  atau keluarkan tangan dari bingkai untuk membatalkan pilihan.
- Keyboard pada model: panah memutar, +/− zoom, 0 mengembalikan sudut. Di luar
  model, panah kiri/kanan memilih panduan dan Spasi menjeda.
- Preferensi reduced motion memulai animasi dalam keadaan dijeda. Interaksi
  manual tetap tersedia. Dialog dapat ditutup dengan Escape.

Tinggi aplikasi mengikuti viewport tanpa scroll halaman. Pada layar kecil,
pilihan alat memakai tombol Panduan dan tab Model 3D/Panduan menampilkan isi secara
bergantian. Penjelasan lengkap tersedia melalui tombol tersendiri. Dialog
panjang dapat digulir tanpa menggeser halaman.

Tombol Panduan membuka 12 pilihan sebagai tombol HTML, sehingga pilihan
bisa diaktifkan dengan telunjuk tanpa popup select bawaan browser. Daftar yang
sama dipindahkan antara sidebar dan dialog; tidak ada salinan kontrol atau
handler pilihan yang berbeda. Setelah dipilih, menu menutup dan penjelasan
mengikuti alatnya. Escape tetap menutup menu dan mengembalikan fokus.

Penunjuk tangan tetap aktif di jendela panduan, petunjuk, dan penjelasan.
Canvas efek dipindahkan ke lapisan dialog aktif agar cincin pemilihan terlihat
di atas modal. Tombol Baca atas/Baca bawah menggulir isi dengan header dan
tombol tutup tetap terlihat. Setiap pilihan perlu ditahan satu detik; setelah
berhasil, pindahkan telunjuk atau tekuk jari sebelum memilih kembali. Ini
mencegah pilihan pada dialog ikut menekan elemen di belakangnya saat ditutup.

## Kamera di latar

`camera-tracking.js` langsung meminta `getUserMedia` tanpa menunggu klik.
Akses pertama tetap memerlukan persetujuan browser; penolakan tidak dapat
dilewati oleh halaman. Beberapa browser memerlukan satu klik untuk memulai
playback, sehingga tersedia tombol Aktifkan sebagai pemulihan. Menunggu izin
dapat dibatalkan; stream yang tiba setelah pembatalan segera dihentikan.

Elemen video memiliki atribut `hidden`, tanpa kontrol preview, dan tetap
tersembunyi pada seluruh mode tampilan. Mikrofon tidak diminta. Tidak ada perekaman,
penyimpanan gambar, atau unggahan frame. Model MediaPipe Tasks Vision 1.2.2
beserta WASM dan bundle hand-landmarker dimuat dari domain sendiri sesudah
kamera diizinkan. Inferensi berjalan di Web Worker; hasilnya 21 titik tangan,
bukan identitas orang. Browser dan lampu indikator perangkat tetap menunjukkan
bahwa kamera aktif.

Matikan menghentikan semua track, worker, efek, dan dwell. Meninggalkan tab
juga menghentikannya; kembali ke tab memulai lagi hanya bila sebelumnya
diizinkan dan pengguna belum memilih Matikan. Penutupan halaman menghentikan
capture. Kegagalan izin, perangkat, model, atau playback memiliki status dan
retry. Pelacakan dan kontrol dialog tetap berjalan selama kamera aktif.
Fullscreen memakai mouse, sentuhan atau keyboard karena memerlukan aktivasi
langsung pengguna. Preferensi reduced motion
menonaktifkan jejak; titik dan cincin pemilihan tetap tersedia.

Pemetaan dicerminkan, dengan area tengah 70% kamera menjangkau seluruh layar.
Posisi telunjuk menentukan tombol DOM atau permukaan alat lewat raycasting
Three.js. Bentuk alat 3D, mouse, pinch dan sentuhan tetap berfungsi tanpa izin
kamera. Akurasi kamera fisik belum diukur; pencahayaan dan posisi tangan
memengaruhi hasil.

WebGL 2 diperlukan untuk render. Jika tidak tersedia, penjelasan dan pilihan
panduan tetap dapat digunakan, disertai pesan penyebab dan tombol coba lagi.
Render dibatasi sekitar 30 frame per detik, pixel ratio maksimum 1,5, dan
berhenti ketika halaman atau tab model tidak terlihat. Ini batas konfigurasi,
bukan klaim kecepatan pada perangkat pengunjung.

## Sumber dan pemeriksaan

`models-3d.js` membangun geometri dan pose. `scene-3d.js` menangani renderer,
lampu, kamera virtual, raycasting, putar, pinch, zoom, dan pembuangan resource.
`stand.js` menghubungkan panduan dan waktu simulasi. `topics.js` berisi teks
serta angka contoh. `assets/` memakai logo asli EBII.

Three.js 0.187.0 berasal dari paket npm resmi `three`, berlisensi MIT. Dua
module build, lisensi, serta checksum disimpan di `vendor/three/`. Tidak ada
dependensi runtime dari CDN atau font eksternal. MediaPipe Tasks Vision 1.2.2
dan model tangan berada di `vendor/mediapipe/`, beserta lisensi Apache 2.0 dan
checksum. Aset model dimuat setelah kamera diizinkan.
Pola renderer dan raycasting mengikuti [sumber resmi Three.js](https://github.com/mrdoob/three.js).
Pelacakan mengikuti [Hand Landmarker resmi](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker).
Perilaku izin mengikuti [API kamera browser](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia).

```sh
node stand/tests/check-core.mjs
STAND_QA_DIR=/tmp/sivia-stand-three-qa node stand/tests/check-browser.mjs
curl -fL https://storage.googleapis.com/mediapipe-assets/right_hands.jpg -o /tmp/sivia-hand-fixture.jpg
STAND_QA_DIR=/tmp/sivia-stand-camera-qa node stand/tests/check-camera.mjs
```

Tes browser memakai Playwright melalui `PLAYWRIGHT_MODULE` atau instalasi
yang tersedia, Chromium `/usr/bin/chromium`, dan kandidat Nginx terisolasi
`http://127.0.0.1:8298/stand`. QA headless menggunakan WebGL SwiftShader;
dukungan GPU, layar sentuh, dan kamera fisik pengunjung belum diukur. Tes 3D
memeriksa fallback izin ditolak; tes kamera menggunakan perangkat virtual
Chromium, model asli dengan foto tangan resmi, serta landmark terkontrol
untuk pemilihan tombol dan alat 3D. Bukti dicatat di `QA.md` dan rilis privat.

## Publikasi

Publikasikan hanya `index.html`, `stand.css`, `stand.js`, `topics.js`,
`models-3d.js`, `scene-3d.js`, `camera-tracking.js`, `hand-pointer.js`,
`hand-worker.js`, `assets/`, dan `vendor/` ke
`/home/sivia/sivia-web-id/site/stand` melalui pergantian direktori rilis.
Simpan backup di luar site root.
Jangan publikasikan dokumentasi, konfigurasi, atau tes.

`nginx-location.conf` mempertahankan HTTPS, membatasi kamera ke origin sendiri,
dan menonaktifkan mikrofon. CSP memakai `wasm-unsafe-eval` untuk model WASM,
tanpa mengizinkan JavaScript `unsafe-eval`. Perubahan header dibatasi
route stand; landing page, tunnel, EBII, n8n, WAHA, dan IoT tidak berubah.
