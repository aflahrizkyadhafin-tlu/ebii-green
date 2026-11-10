# Stand 3D EBII

Frontend statis untuk `https://sivia.web.id/stand`. Semua alat dibuat sebagai
mesh bervolume dengan Three.js 0.187.0, bukan gambar sensor yang diputar.
Kamera diminta otomatis saat halaman dibuka untuk pelacakan telunjuk lokal.
Video kamera tidak pernah ditampilkan. Video presentasi tampil pada panel
terpisah. Halaman tidak menggunakan layanan inferensi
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
  ujung jari untuk mengarahkan. Pilihan hanya terjadi saat ibu jari dan
  telunjuk dicubitkan, tanpa timer hover. Menahan telunjuk pada tombol atau
  model tidak memilih apa pun. Buka jari sebelum mencubit kembali. Tekuk
  telunjuk atau keluarkan tangan dari bingkai untuk membatalkan arah penunjuk.
- Keyboard pada model: panah memutar, +/− zoom, 0 mengembalikan sudut. Di luar
  model, panah kiri/kanan memilih panduan dan Spasi menjeda.
- Preferensi reduced motion memulai animasi dalam keadaan dijeda. Interaksi
  manual tetap tersedia. Dialog dapat ditutup dengan Escape.

Tinggi aplikasi mengikuti viewport tanpa scroll halaman. Pada layar kecil,
pilihan alat memakai tombol Panduan dan tab Model 3D/Panduan menampilkan isi secara
bergantian. Penjelasan lengkap tersedia melalui tombol tersendiri. Dialog
panjang dapat digulir tanpa menggeser halaman.

## Video presentasi dan susunan layar

Desktop dibagi dengan perbandingan 8:4: panduan interaktif, header dan kontrol
berada di kiri; kolom video berada di kanan dengan tinggi penuh layar,
menempel ke tepi atas, bawah, dan kanan. Panel video hanya berisi video, tanpa
judul, keterangan, status, tombol, bingkai, atau padding. `object-fit: cover`
mengisi seluruh panel tanpa distorsi; tepi gambar dapat terpotong sesuai rasio
layar. Teks yang sudah menyatu pada frame sumber tidak diedit atau dihapus.
Container query menyesuaikan isi panduan berdasarkan lebar panelnya, sehingga
menu, model dan penjelasan tetap muat meskipun area interaktif lebih sempit.
Pada viewport selebar 900 px atau kurang, tab **Video** bergantian dengan Model
3D/Panduan tanpa menambah scroll halaman. Menonton tab Video menunda idle reset
serta waktu animasi panduan sampai pengunjung kembali ke bagian interaktif.

`presentation-video.js` memakai pemutar HTML native dengan `autoplay`,
`loop`, dan `playsinline`, tanpa kontrol native atau overlay. Suara diaktifkan
secara bawaan dengan volume awal 100%; atribut `muted` tidak dipasang pada
video presentasi. Tombol **Jeda** yang sudah tersedia di kiri
menjeda animasi dan video bersama-sama; **Lanjutkan** meneruskannya.
Pemutaran berhenti saat panel disembunyikan, tab ditinggalkan, atau dialog
dibuka. Jeda manual tetap dihormati saat kembali. Preferensi reduced motion
memulai tampilan dalam keadaan dijeda, lalu pengguna dapat melanjutkannya.
Jika autoplay ditahan atau unduhan gagal, interaksi mouse/keyboard berikutnya
dan aktivasi ulang panel mencoba pemutaran lagi. Informasi kegagalan memakai
live region pembaca layar yang sudah ada, tanpa teks/tombol pada panel video.

Browser tetap menentukan izin autoplay bersuara. Jika percobaan bersuara
ditolak dengan `NotAllowedError`, video berjalan senyap sementara agar gambar
tetap bergerak. Keterangan di kiri meminta satu klik, tap, atau tombol keyboard
yang nyata; setelah itu suara diaktifkan dan tetap aktif saat jeda/lanjut.
Klik sintetis dari pinch tidak dianggap sebagai izin audio browser. Tidak ada
upaya memalsukan aktivasi pengguna, serta tidak ada tombol/status pada panel
kanan. Pengaturan browser/perangkat yang sudah mengizinkan autoplay langsung
memutar dengan suara tanpa interaksi awal.

URL sumber yang diberikan pengguna adalah
`https://drive.sivia.id/s/Yee3oG2wbppYXWt`. Master 1080×1920, 30 fps, 54.016
detik, berukuran 94.834.632 byte disimpan dalam rilis privat. Versi web
`assets/media/pond-video-two-ponds-720p.mp4` berukuran 25.090.349 byte (73,54% lebih kecil),
720×1280, H.264 High/yuv420p, dengan seluruh 1.620 frame video tetap 30 fps.
Audio AAC disalin tanpa perubahan 2.534 paket maupun timestamp. Poster WebP
`pond-video-two-ponds-poster.webp` berukuran 16.104 byte. Nama aset baru serta
versi URL modul mencegah browser memakai video atau teks tombol dari cache lama.
Path media sebelumnya tetap dilayani agar halaman yang sudah terbuka sebelum
pembaruan dapat melanjutkan pemutaran; HTML terbaru hanya memakai aset baru.

Encode memakai H.264 NVENC pada RTX 5070. Semua frame dibandingkan dengan
referensi sumber yang diskalakan ke 720×1280 menggunakan filter/rentang warna
yang sama: SSIM 0,995521 dan PSNR 49,577527 dB. Ini perbandingan pada resolusi
720p, bukan bukti bahwa seluruh detail sumber 1080p tetap ada. VMAF tidak diukur.
MP4 memakai faststart dan layanan statis mendukung byte range. Browser memuat
MP4 hanya ketika panel terlihat; ponsel tidak mengunduhnya sebelum tab Video
dibuka. Tidak ada iframe Drive, layanan video baru, atau proses encode saat
halaman dibuka. Sumber asli, perintah, probe, hash, dan QC tersimpan dalam rilis privat.

Saat animasi dijeda dan sudut/penunjuk tidak berubah, renderer 3D melewatkan
frame yang identik. Zoom, putar, pemilihan, pemulihan context dan perubahan
skenario membatalkan cache ini. Posisi komponen tidak ditulis ulang pada setiap
frame setelah transisi selesai. Penunjuk dan model tetap dapat digerakkan saat
Jeda; ini mekanisme pengurangan kerja, bukan klaim FPS pada perangkat pengguna.

Perilaku autoplay mengikuti [panduan browser](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay).

Tombol Panduan membuka 12 pilihan sebagai tombol HTML, sehingga pilihan
bisa diaktifkan dengan telunjuk tanpa popup select bawaan browser. Daftar yang
sama dipindahkan antara sidebar dan dialog; tidak ada salinan kontrol atau
handler pilihan yang berbeda. Setelah dipilih, menu menutup dan penjelasan
mengikuti alatnya. Escape tetap menutup menu dan mengembalikan fokus.

Penunjuk tangan tetap aktif di jendela panduan, petunjuk, dan penjelasan.
Canvas efek dipindahkan ke lapisan dialog aktif agar cincin pemilihan terlihat
di atas modal. Tombol Baca atas/Baca bawah menggulir isi dengan header dan
tombol tutup tetap terlihat. Arahkan titik lalu lakukan pinch untuk memilih.
Tidak ada pemilihan otomatis atau indikator hitung mundur ketika menahan
telunjuk. Pinch yang masih tertutup tidak mengulang aksi atau menekan elemen
di belakang dialog yang baru ditutup. Lepaskan jari sebelum pilihan berikutnya.

## Kegiatan melalui Interaksi

- **Kenali bagian** membuka daftar kelompok fungsi alat. Dari tampilan kolam,
  pilih salah satu dari 11 alat terlebih dahulu. Nomor pada model menunjuk
  kelompok yang sama; memilihnya mendekatkan kamera dan menyorot bagian dengan
  bingkai emas. Layar sempit tetap dapat memakai daftar bagian.
- **Uraikan komponen** memisahkan kelompok bagian, kemudian **Susun kembali**
  mengembalikan transformasinya. Gerak mekanis dan kolam disembunyikan atau
  dihentikan saat bagian diperiksa agar model terbaca. Ini bukan model CAD
  internal, prosedur pembongkaran, atau petunjuk pengawatan pabrikan.
- **Simulasi kolam** berisi aerasi terhenti, permukaan probe kotor, dan koneksi
  terputus. Tindakan pengunjung mengubah status dan animasi dari keadaan yang
  sama. Sapuan pembersihan berlangsung tiga detik simulasi. Tidak ada skor,
  kuis, nilai prediksi DO, atau perintah ke perangkat. Pada ponsel, tab Panduan
  menampilkan tindakan dan hasil, sedangkan Model 3D memperlihatkan animasinya.
- **Tur berpemandu** mengunjungi tujuh topik dengan teks Bahasa Indonesia,
  narasi, jeda, lewati, kembali, suara aktif/mati, dan penghentian. Panah footer
  berpindah pemberhentian; Jeda membekukan waktu dan membatalkan narasi.
  Lanjutkan memulai narasi pemberhentian tersebut kembali. Membuka dialog atau
  meninggalkan tab menjeda tur agar penjelasan tidak terlewati.
- **Cubit untuk memilih** adalah satu-satunya metode pemilihan lewat kamera. Buka jari
  dahulu, arahkan penunjuk, lalu dekatkan ibu jari dan telunjuk. Rasio terhadap
  ukuran telapak, dua bingkai konfirmasi, dan ambang pelepasan berbeda menahan
  jitter. Titik dibekukan saat mencubit. Satu cubitan hanya memilih sekali;
  lepaskan sebelum mencubit lagi, termasuk pada tombol yang sama. Tangan yang
  masuk dalam posisi sudah mencubit tidak memilih. Mode tahan telunjuk dan
  tombol untuk mengembalikannya dihapus. Dua bingkai konfirmasi menahan noise
  deteksi, bukan penundaan pilihan beberapa detik.
- **Mode pameran** aktif pada awal halaman. Setelah 60 detik tanpa aktivitas,
  dialog memberi 20 detik untuk melanjutkan atau kembali sekarang. Aktivitas
  mouse, keyboard, sentuhan, dan telunjuk yang terdeteksi memperpanjang waktu.
  Jeda dan tur aktif menunda penghitung. Pengembalian membersihkan kegiatan,
  menyusun komponen, menutup dialog, dan menampilkan kolam awal tanpa reload.
  Kamera yang dimatikan tetap mati. Mode pameran bisa dimatikan; pilihan berlaku
  selama halaman terbuka, tanpa penyimpanan preferensi atau data pengunjung.

Narasi memakai `SpeechSynthesis` dan suara Bahasa Indonesia yang disediakan
browser/perangkat, setelah tur dimulai pengunjung. Jika suara tidak tersedia,
diblokir, atau gagal mulai, teks dan kontrol tetap berfungsi dengan status
yang menjelaskan kendalanya. Tidak ada layanan TTS atau kunci API tambahan
di aplikasi; suara sistem tertentu dapat memakai layanan jaringan milik
penyedia browser. Keluaran speaker fisik belum diuji.

API narasi mengikuti [dokumentasi SpeechSynthesis](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis).
Hitung mundur dan tombol nonaktif mengikuti [pedoman batas waktu W3C](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html).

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

Matikan menghentikan semua track, worker, efek, dan deteksi pinch. Meninggalkan tab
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
`stand.js` menghubungkan panduan, kegiatan, narasi, idle, dan waktu simulasi.
`parts-3d.js` mengelompokkan mesh yang sudah ada tanpa mengubah koordinat aslinya.
`experiences.js` berisi skenario, teks tur, durasi baca, dan batas waktu idle.
`topics.js` berisi teks
serta angka contoh. `assets/` memakai logo asli EBII.

Tipografi memakai **Plus Jakarta Sans** variable pada judul, angka, tombol,
teks panduan, dialog, dan label alat 3D. Font WOFF2 Latin berukuran 27.348 byte
disajikan dari `assets/fonts/`, disertai lisensi SIL Open Font License 1.1.
Preload dan `font-display: swap` menjaga teks tetap terlihat; jika font gagal
diunduh, browser memakai sans-serif sistem. Tekstur label 3D dibuat setelah
font selesai diproses agar memakai keluarga huruf yang sama.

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
node stand/tests/check-experiences-core.mjs
STAND_QA_DIR=/tmp/sivia-stand-three-qa node stand/tests/check-browser.mjs
STAND_QA_DIR=/tmp/sivia-stand-experiences node stand/tests/check-experiences-browser.mjs
STAND_QA_DIR=/tmp/sivia-stand-mobile node stand/tests/check-experiences-mobile.mjs
STAND_QA_DIR=/tmp/sivia-stand-video node stand/tests/check-video.mjs
curl -fL https://storage.googleapis.com/mediapipe-assets/right_hands.jpg -o /tmp/sivia-hand-fixture.jpg
STAND_QA_DIR=/tmp/sivia-stand-camera-qa node stand/tests/check-camera.mjs
```

Tes browser memakai Playwright melalui `PLAYWRIGHT_MODULE` atau instalasi
yang tersedia, Chromium `/usr/bin/chromium`, dan kandidat Nginx terisolasi
`http://127.0.0.1:8298/stand`. QA headless menggunakan WebGL SwiftShader;
dukungan GPU, layar sentuh, dan kamera fisik pengunjung belum diukur. Tes 3D
memeriksa fallback izin ditolak; tes kamera menggunakan perangkat virtual
Chromium, model asli dengan foto tangan resmi, serta landmark terkontrol
untuk pemilihan tombol, cubit, bagian, dan alat 3D. Foto tangan terbuka pada
model asli memeriksa bahwa hover tidak memilih; aktivasi pinch seluruh menu
diperiksa dengan landmark terkontrol. Audio MP4 diperiksa melalui PCM yang
benar-benar didekode browser, autoplay yang diizinkan, serta kebijakan native
yang membatasi audio sampai interaksi mouse/keyboard/touch. Siklus narasi diperiksa
dengan API terkontrol serta fallback API/suara yang tidak tersedia pada browser;
ini bukan bukti suara terdengar pada speaker. Bukti dicatat di `QA.md` dan rilis privat.

## Publikasi

Publikasikan hanya `index.html`, `stand.css`, `stand.js`, `topics.js`,
`models-3d.js`, `scene-3d.js`, `parts-3d.js`, `experiences.js`, `camera-tracking.js`, `hand-pointer.js`,
`hand-worker.js`, `presentation-video.js`, `assets/`, dan `vendor/` ke
`/home/sivia/sivia-web-id/site/stand` melalui pergantian direktori rilis.
Simpan backup di luar site root.
Jangan publikasikan dokumentasi, konfigurasi, atau tes.

`nginx-location.conf` mempertahankan HTTPS, membatasi kamera ke origin sendiri,
dan menonaktifkan mikrofon. CSP memakai `wasm-unsafe-eval` untuk model WASM,
tanpa mengizinkan JavaScript `unsafe-eval`. Perubahan header dibatasi
route stand; landing page, tunnel, EBII, n8n, WAHA, dan IoT tidak berubah.
