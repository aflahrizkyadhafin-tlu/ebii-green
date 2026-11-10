# Stand 3D EBII

Frontend statis untuk `https://sivia.web.id/stand`. Semua alat dibuat sebagai
mesh bervolume dengan Three.js 0.187.0, bukan gambar sensor yang diputar.
Halaman tidak menggunakan kamera, pelacakan tangan, layanan AI, database,
API perangkat, atau perintah kontrol kolam.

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
- Sentuhan menampilkan indikator kontak. Browser tidak dapat membedakan
  telunjuk dari jari lain. Deteksi tangan di udara memerlukan kamera atau
  perangkat khusus; fitur tersebut tidak diklaim tersedia.
- Keyboard pada model: panah memutar, +/− zoom, 0 mengembalikan sudut. Di luar
  model, panah kiri/kanan memilih panduan dan Spasi menjeda.
- Preferensi reduced motion memulai animasi dalam keadaan dijeda. Interaksi
  manual tetap tersedia. Dialog dapat ditutup dengan Escape.

Tinggi aplikasi mengikuti viewport tanpa scroll halaman. Pada layar kecil,
pilihan alat menjadi dropdown dan tab Model 3D/Panduan menampilkan isi secara
bergantian. Penjelasan lengkap tersedia melalui tombol tersendiri. Dialog
panjang dapat digulir tanpa menggeser halaman.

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
dependensi runtime dari CDN, font eksternal, atau model pelacak tangan.
Pola renderer dan raycasting mengikuti [sumber resmi Three.js](https://github.com/mrdoob/three.js).

```sh
node stand/tests/check-core.mjs
STAND_QA_DIR=/tmp/sivia-stand-three-qa node stand/tests/check-browser.mjs
```

Tes browser memakai Playwright melalui `PLAYWRIGHT_MODULE` atau instalasi
yang tersedia, Chromium `/usr/bin/chromium`, dan kandidat Nginx terisolasi
`http://127.0.0.1:8298/stand`. QA headless menggunakan WebGL SwiftShader;
dukungan GPU dan layar sentuh fisik pengunjung belum diukur. Tes tidak
meminta kamera. Bukti dan delivery gate dicatat di `QA.md` dan rilis privat.

## Publikasi

Publikasikan hanya `index.html`, `stand.css`, `stand.js`, `topics.js`,
`models-3d.js`, `scene-3d.js`, `assets/`, serta `vendor/three/` ke
`/home/sivia/sivia-web-id/site/stand`. Hapus aset kamera lama dari direktori
publik melalui pergantian direktori rilis. Simpan backup di luar site root.
Jangan publikasikan dokumentasi, konfigurasi, atau tes.

`nginx-location.conf` mempertahankan HTTPS dan menonaktifkan izin kamera
serta mikrofon. CSP tidak memerlukan `unsafe-eval`. Perubahan header dibatasi
route stand; landing page, tunnel, EBII, n8n, WAHA, dan IoT tidak berubah.
