# EBII IoT Go service

Service Go menerima MQTT dan HTTP, memublikasikan pembaruan realtime ke web,
dan mengirim perintah brush. Validasi, kalibrasi, deduplikasi, otorisasi perangkat,
serta transaksi SQLite tetap memakai backend aplikasi yang sudah ada. Service ini
tidak menulis langsung blob state SQLite dan tidak membuat database sensor kedua.

Alur sensor: perangkat → MQTT WSS / HTTPS → Go → backend transaksi → SQLite lama.
Alur web: SQLite → snapshot sesuai sesi → MQTT WSS dashboard Admin/Petambak.
Mode non-realtime: SQLite → HTTPS setiap 30 detik. SSE hanya untuk klien legacy.
Alur brush: akun berwenang → antrean SQLite → Go → perangkat → ACK → status terlapor.

Panduan firmware juga tersedia pada dashboard **Lanjutan → Perangkat & IoT →
Panduan koneksi alat ke EBII**. Enam langkah mencakup registrasi Admin, satuan dan
payload, HTTPS, MQTT WSS, brush beserta fallback HTTP, serta pemecahan masalah.

## Panduan koneksi · revisi 5 · 10 Oktober 2026

Acuan teknis terbaru: [PANDUAN-DATA-LOGGER-IOT.md](PANDUAN-DATA-LOGGER-IOT.md).
Identitas contoh sesuai registrasi **BUMDes Amanah / Kolam 1**:
Device ID dan Client ID/Username MQTT `ebii-amanah-kolam-01`.
Alur Admin mengikuti modal registrasi, ikon pensil untuk edit, dan ikon kunci
untuk ganti password. Password tidak disimpan pada dokumentasi publik.

Panduan web memakai Times New Roman, judul rata tengah, identitas perangkat
aktif pada unit pilihan, batas stale/offline terdaftar, dan 13 parameter
termasuk DO, salinitas, serta meter listrik. Domain publik HTTPS/WSS tetap
`ebii.sivia.web.id`; pengiriman logger dan polling HTTPS dashboard 30 detik.
Perubahan ini tidak mengubah kontrak Go, data, atau kredensial perangkat.

Verifikasi kandidat Linux: build, TypeScript, lint, 983 pemeriksaan komponen,
54 perhitungan, 120 API, 102 UI, 43 modal perangkat, dan 45 UI IoT lulus.
Payload panduan diuji melalui HTTP dan MQTT pada T+0/30/60 detik nyata:
19 pemeriksaan parameter, ACK, deduplikasi lintas transport, dan riwayat lulus.
Semua pengiriman tersebut memakai database serta perangkat QA terpisah.
Setelah deploy frontend `46c6a55`, 309 pemeriksaan browser produksi baca-saja
Admin/Petambak lulus. Kedua layanan dan tunnel sehat; fingerprint state, lima
akun, satu kolam, satu perangkat/key, serta riwayat tetap sama. Runtime Go
tidak diganti. Backup source, SQLite dan image sebelumnya tersedia di
`/home/sivia/sivia-ebii/ebii-releases/iot-guide-20261010.FuzP42`.
Bagian rilis di bawah mencatat riwayat implementasi sebelumnya.

## Mitra dan kolam/tambak · 10 Oktober 2026

Frontend/penyimpanan produksi sekarang `80429db`; runtime Go tetap `114e348`
karena kontrak transport tidak berubah. Snapshot meneruskan `partners`,
`pond.partnerId` dan `pond.kind` tanpa membuat database kedua. `pondId`, Device
ID, kredensial, MQTT/HTTPS, brush dan interval 30 detik tetap kompatibel.
Backend aplikasi menyaring mitra berdasarkan penugasan kolam/tambak akun;
memiliki satu unit tidak otomatis memberi akses seluruh unit mitra tersebut.

Data produksi: **BUMDes Amanah → Kolam 1**. Lima akun/hash password, ID unit
pertama, penanggung jawab, threshold dan tabel perangkat/operasional dipertahankan.
Dua unit contoh kosong dicadangkan sebelum dikeluarkan. Backup konsisten dan
image sebelumnya: `/home/sivia/sivia-ebii/ebii-releases/partners-20261010.tCfUKa`.
Uji candidate Linux lulus 51 hirarki/backup/RBAC, 114 API, 83 browser operasional,
85 MQTT/provisioning, 45 browser IoT, 11 browser mitra serta Go race/vet.
Integrasi lokal lulus 50 + 36 pengiriman T+0/30/60 detik. Produksi lulus 277
pemeriksaan browser baca-saja dan penolakan MQTT WSS untuk identitas tak terdaftar;
sidik operasional tidak berubah karena QA browser. Pengujian tulis hanya di QA;
sensor, meter dan brush fisik belum diuji. Bagian di bawah adalah riwayat.

## Migrasi server dan domain · 10 Oktober 2026

### Realtime MQTT dan registrasi kredensial

Tombol dashboard **Realtime MQTT** menerima snapshot SQLite yang sudah difilter
berdasarkan sesi akun melalui MQTT WSS `/mqtt`, bukan SSE atau pemicu fetch HTTPS.
Saat dimatikan, snapshot diambil lewat HTTPS `/api/operations` setiap 30 detik.
MQTT putus/tidak mengirim snapshot selama 45 detik memakai polling cadangan,
dengan reconnect dan token baru. Bootstrap serta tombol Perbarui tetap HTTPS.
Go menggabungkan event 250 ms dan mengirim heartbeat snapshot 30 detik supaya
kesegaran data dan alarm offline tetap diperiksa meski sensor berhenti mengirim.
HTTP domain publik dialihkan 308 ke HTTPS agar dashboard memakai WSS/HTTPS,
bukan WS/HTTP. Loopback QA dan jalur internal Docker tidak dialihkan.

`POST /api/iot/mqtt` memerlukan cookie sesi dan pemeriksaan Origin. Tiket HMAC
berlaku lima menit, terikat Client ID dashboard dan hash sesi, hanya bisa subscribe
topik snapshot sendiri. Broker memeriksa sesi saat autentikasi, pengambilan
snapshot, dan pengiriman. Logout, akun nonaktif, dan perubahan cakupan tetap
diperiksa. Tidak ada password perangkat atau token internal di JavaScript/URL.
Snapshot MQTT tidak retained dan QoS 0; data sumber sudah persisten di SQLite.
SSE lama dipertahankan untuk kompatibilitas tetapi tidak dipakai dashboard.
Snapshot penuh menjaga seluruh riwayat/grafik; batas respons internal 64 MiB,
masukan telemetry tetap 100 KB. Batas memori Go 512 MiB; untuk armada/riwayat
besar gunakan delta terindeks, bukan memperbesar batas tanpa pengukuran beban.

Registrasi **Admin → Lanjutan → Perangkat & IoT** menerima Device ID, Client ID
MQTT, username MQTT, dan password. Identitas unik; Device ID tidak dapat diubah
setelah dibuat. Client ID/username default Device ID; password kosong pada
registrasi dibuat acak, pada edit dipertahankan. Password khusus 12–128 karakter
ASCII tanpa spasi awal/akhir agar dapat dipakai dalam header Bearer HTTPS,
disimpan dengan salted scrypt; API key acak lama tetap valid tanpa rehash/reset.
Password menjadi Bearer token HTTPS; hanya dikembalikan saat dibuat/direset,
tidak dalam snapshot. Topik, payload, antrean brush dan riwayat tetap Device ID,
meskipun identitas koneksi berbeda. Rotasi/nonaktif menolak koneksi lama juga.

Uji tulis hanya pada database QA: `frontend/scripts/check-mqtt-dashboard.mjs`,
`check-iot-ui.mjs`, `check-operations.mjs`, serta Go test/race/vet. Jangan
menjalankan pengiriman data simulasi atau brush untuk memverifikasi produksi.

Pada rilis realtime sebelumnya, frontend/Go `114e348` diterapkan. Kedua layanan sehat; sidik
state, akun/password dan device key identik sebelum/sesudah deploy serta setelah
QA produksi. Candidate Linux lulus 85 MQTT/provisioning, 112 API dan 45 browser
IoT; Go race/vet lulus. Integrasi lokal 48 + 36 pengiriman T+0/30/60 lulus, termasuk
Client ID/username terpisah. Produksi lulus 266 browser baca-saja dan penolakan
MQTT publik untuk identitas tak terdaftar; tidak ada telemetry/brush uji produksi.
Backup SQLite konsisten dan image lama berada di
`/home/sivia/sivia-ebii/ebii-releases/realtime-20261010.441bwb`; pemulihan hanya image, bukan
menimpa database. Alat fisik belum diuji. Uraian migrasi berikut adalah riwayat.

Project baru: `/home/sivia/sivia-ebii`. Domain HTTPS/WSS:
`ebii.sivia.web.id`. Token integrasi, CA MQTT, dan API key perangkat lama
dipertahankan; sertifikat server MQTT diperbarui untuk hostname baru.
`renew-tls.sh` memeriksa masa berlaku sekaligus kesesuaian hostname, sehingga
sertifikat domain lama tidak dilewati hanya karena belum kedaluwarsa.

Konfigurasi privat di `/home/sivia/sivia-ebii/ebii-config`; contoh variabel nonrahasia
ada pada `deployment.env.example`. Jalankan Compose dengan
`--env-file /home/sivia/sivia-ebii/ebii-config/project.env`, yang mempertahankan nama
project/volume `ebii-green-system`. Install unit `ebii-cloudflared.service`
untuk tunnel khusus EBII dan `ebii-mqtt-tls.service`/`.timer` untuk renewal.
Kredensial tunnel tidak disimpan dalam source; frontend port 8094 hanya
loopback, sedangkan HTTP Go dan WebSocket broker tetap Docker-internal.
Pada migrasi awal: frontend/penyimpanan `daa6847`, Go image `74fce91`; kedua
container sehat. DNS dan tunnel khusus aktif, sertifikat domain baru terverifikasi,
serta timer renewal aktif saat boot. Token/CA lama tetap identik. Salinan SQLite
final dan sidik akun/hash password, API key, serta state operasional cocok
sebelum/sesudah migrasi dan pemeriksaan browser. Data uji hanya pada SQLite QA.

Build Linux, 112 pemeriksaan API terisolasi, Go race/vet/build, dan 260 browser
HTTPS baca-saja lulus. HTTPS/WSS publik, autentikasi negatif, dan pembaruan
sertifikat idempoten diperiksa. QA workspace memakai A record publik selama
cache NXDOMAIN macOS tertinggal; TLS hostname tetap diverifikasi.
Toolchain/dependensi Go dipindahkan ke `/home/sivia/sivia-ebii/ebii-tools`; binary rebuild
tanpa stamp VCS identik dengan binary lama. Service Go tidak ditulis ulang.

Backup: `/home/sivia/sivia-ebii/ebii-releases/migration-20261010.2BcgNa`. Server lama hanya
mengalihkan HTTP 308 ke domain baru; kedua container penulis database dan timer
TLS lama dihentikan, volume tidak dihapus. Jangan mengaktifkan kembali database
lama tanpa menyinkronkan transaksi terbaru dari server baru. PDF panduan revisi
4 memakai domain baru; alat fisik belum diuji. Bagian berikut adalah riwayat.

## Riwayat rilis · sensor dan energy meter · 10 Oktober 2026

Kontrak telemetry diperluas dengan `do` (mg/L), `salinity` (ppt), dan pembacaan
meter `voltage`, `current`, `power`, `energy`, `powerFactor`. DO dan meter sudah
didukung oleh transport Go; validasi penyimpanan bersama sekarang menambahkan
salinitas dan alarm batas opsional. Tidak ada schema migration, reset akun,
atau penulisan ulang data historis. Perangkat water gabungan yang membawa meter
masuk laporan energi, dengan pemisahan Device ID dan tambak.

Go race/vet serta cross-build Linux lulus. QA terisolasi memeriksa semua 13 field
melalui HTTP dan MQTT WebSocket pada interval nyata 30 detik, penyimpanan raw
dan hasil kalibrasi, duplikasi, dan alarm. PDF revisi 3: empat halaman A4 Times
New Roman, tabel unit/rentang, JSON rapi, dan ACK/retry.

Deploy berhasil setelah SSH pulih. Runtime frontend/validasi penyimpanan
`e8b4372` aktif; transport Go tetap `74fce91` tanpa restart karena kode service
tidak berubah. Kedua container sehat. Build Linux/TypeScript, Go test/vet,
calon image terisolasi untuk 13 field dan 112 pemeriksaan API/RBAC lulus.
260 pemeriksaan browser HTTPS produksi baca-saja serta probe WSS/domain lulus.
Probe MQTT tidak memakai perangkat terdaftar dan tidak publish data/perintah.

Volume, state operasional, akun/hash password, dan API key identik sebelum/
sesudah deploy dan setelah pemeriksaan browser. Backup SQLite konsisten,
source, bundle, dan rollback: `/home/ebii-releases/sensors-20261010.xK5eAQ`.
Rollback hanya frontend image; database dan Go container tetap dipertahankan.
Pengiriman sensor, pemasangan meter, dan brush fisik belum diuji.

Panduan teknisi data logger dengan interval **30 detik**, payload lengkap,
pengaturan MQTT/HTTPS, timestamp, ACK/retry, buffer offline, dan kapasitas riwayat:
[PANDUAN-DATA-LOGGER-IOT.md](PANDUAN-DATA-LOGGER-IOT.md). Interval sampling/upload
diatur logger; backend yang ada menerima interval tersebut tanpa perubahan API.
Uji `TestIntegrationThirtySecondTelemetry` memeriksa dua jalur pada jeda nyata
30 detik dengan database QA, bukan database produksi.

## Riwayat rilis 9 Oktober 2026

- Runtime frontend/Go `74fce91`; kedua container sehat. Volume, data, akun dan key tetap sama.
- QA: 36 pemeriksaan interval nyata melalui HTTP dan rewrite MQTT WebSocket;
  48 integrasi, 20 UI IoT, 834 komponen, 47 kalkulasi, dan 212 browser produksi baca-saja lulus.
- Unit menguji TCP lama dan WSS dengan TLS terverifikasi, Device ID cocok/tidak cocok,
  payload legacy, autentikasi, serta ACK penyimpanan. Go race/vet dan build Linux lulus.
- WSS publik diuji dari luar host VPN tanpa publish atau kredensial terdaftar.
  Probe: `node ../frontend/scripts/check-mqtt-domain.mjs`.
- Backup: `/home/ebii-releases/domain-guide-20261009.GUrFBw`.
  Rollback hanya image/binary; jangan menimpa database dengan backup lama.
- PDF revisi 2: tiga halaman A4, Times New Roman, domain dan Device ID.
  Wiring, kalibrasi, dan alat fisik belum diverifikasi.

## Service dan alamat

- MQTT publik: `wss://ebii.sivia.web.id/mqtt`, port 443, path `/mqtt`, subprotocol
  `mqtt`, MQTT 3.1.1 atau 5, QoS 1, `retain=false`. Client harus mendukung WSS.
  Logger tanpa WSS dapat memakai HTTPS. Seluruh alamat panduan memakai domain.
- Listener WebSocket internal: `iot:8081`, diaktifkan oleh `EBII_MQTT_WS_ADDR`.
  Next.js me-rewrite `/mqtt` ke `EBII_MQTT_WS_URL` (default `http://iot:8081`).
  Port 8081 tidak dipublikasikan; TLS publik ditangani proxy web pada port 443.
  Listener MQTT TLS 8883 lama tetap tersedia untuk kompatibilitas instalasi lama.
- HTTP perangkat: `POST https://ebii.sivia.web.id/api/iot/telemetry`.
- API HTTP Go internal: `iot:8080/v1/telemetry`; tidak dibuka sebagai port publik.
- Endpoint HTTPS lama `/api/telemetry` tetap didukung; memakai jalur tersebut
  tidak menerbitkan event Go, tetapi heartbeat snapshot MQTT/polling HTTPS
  30 detik tetap membaca penyimpanan yang sama. Gunakan `/api/iot/telemetry`
  untuk event segera setelah data tersimpan.
- SSE legacy: `/api/iot/events`, memakai cookie akun, cakupan tambak dari server,
  tanpa API key di browser. Koneksi diperbarui setiap 40 detik untuk autentikasi
  ulang; dashboard baru menggunakan MQTT WSS, bukan SSE ini.
- Health: `/v1/health` internal; memeriksa ketersediaan penyimpanan aplikasi.
- Worker brush: setiap dua detik, maksimal tiga percobaan dengan jeda delapan
  detik, tanpa antrean perintah MQTT retained. Riwayat perintah ada di SQLite.

## Identitas, keamanan, dan payload

Daftarkan perangkat melalui **Perangkat & IoT**. Admin mendapat Device ID dan
password sekali. Gunakan Client ID dan username hasil registrasi, password
perangkat untuk MQTT, atau `Authorization: Bearer PASSWORD_PERANGKAT` untuk HTTP.
Default/kompatibilitas: Client ID = username = Device ID. Tidak memakai
password akun Admin/Petambak sebagai kredensial perangkat. Rotasi key dan
penonaktifan perangkat juga berlaku pada MQTT, termasuk koneksi yang sudah ada.
Wildcard, topik milik perangkat lain, publish command, retained publish, dan
Last Will ditolak. Maksimum payload 100 KB dan batch 100 pengukuran.

WSS dan HTTPS memverifikasi domain `ebii.sivia.web.id` dengan CA publik HTTPS.
Endpoint `https://ebii.sivia.web.id/api/iot/certificate` hanya menyediakan CA listener
TLS lama; bukan CA untuk WSS publik. Jangan memakai `InsecureSkipVerify`,
MQTT plaintext, atau mengirim API key di URL. API key dan ACL sama pada kedua
listener. Data, kredensial, dan volume SQLite lama tidak diganti.

Contoh payload, **bukan hasil pengukuran produksi**:

```json
{
  "deviceId": "DEVICE_ID_DARI_DASHBOARD",
  "timestamp": "2026-10-05T03:00:00.000Z",
  "values": {
    "signalDbm": -65,
    "temperature": 28.5,
    "ph": 7.4,
    "ammonia": 0.12,
    "nitrate": 15,
    "nitrite": 0.08,
    "do": 6.2,
    "salinity": 15,
    "voltage": 220,
    "current": 0.5,
    "power": 99,
    "energy": 125.5,
    "powerFactor": 0.9,
    "frequently": 50
  }
}
```

Signal dalam dBm (-200 sampai 0), Temp dalam °C, pH tanpa satuan, dan tiga
parameter nitrogen dalam mg/L sesuai identitas kimia alat. `signalStrength`
lama tetap persen, tidak dikonversi. Status kualitas air dihitung dashboard,
bukan angka sensor atau status brush. Timestamp adalah waktu ukur UTC/NTP;
paket lama disimpan sebagai riwayat tanpa mengganti kondisi terkini.

DO memakai `do` (mg/L, 0–30); salinitas `salinity` (ppt, 0–100).
Energy meter memakai `voltage` (V), `current` (A), `power` (W), `energy`
(kWh kumulatif), `powerFactor` (0–1), dan `frequently` (frekuensi listrik Hz,
0–1000). `frequently` opsional, berada di dalam `values`, dan tidak mengatur
interval pengiriman. Ejaan key ini mengikuti kontrak logger. Validasi terpusat pada penyimpanan
`frontend/lib/server/operations.ts` / `METRICS`; Go meneruskan nilai tanpa
konversi satuan melalui HTTP maupun MQTT. Parameter baru tetap opsional untuk
kompatibilitas logger lama. Gateway air gabungan dapat membawa meter pada
Device ID yang sama dan dihitung di laporan energi; meter terpisah menggunakan
ID terpisah. Hindari cakupan meter tumpang tindih. Minimum dua titik diperlukan
untuk konsumsi; meter reset tidak dibuat sebagai konsumsi positif. Input manual
tetap berlabel manual dan tidak dihitung sebagai meter IoT.

Publish MQTT pada `ebii/v1/devices/DEVICE_ID/telemetry`; sertakan deviceId pada
payload, sesuai Device ID registrasi (bukan Client ID atau username khusus). Backend masih menerima payload
tanpa deviceId untuk kompatibilitas lama, tanpa membolehkan identitas berbeda.
Subscribe `ebii/v1/devices/DEVICE_ID/telemetry/ack`. Respons memuat
accepted, httpStatus, inserted, duplicates, dan timestamp bila tersedia.
PUBACK MQTT hanya bukti transport, bukan bukti penyimpanan. Perangkat menyimpan
buffer lokal sampai mendapat application ACK sukses, lalu mengulang paket
yang belum dikonfirmasi memakai waktu ukur yang sama. Batch harus memiliki
korelasi lokal; firmware dapat membatasi satu batch belum terkonfirmasi.

## Kontrol brush dan kontrak firmware

Kontrol dinonaktifkan secara bawaan. Admin mencentang **Aktifkan kontrol brush**
hanya setelah firmware memenuhi kontrak ini; tindakan tersebut tidak menyalakan
relay. Perangkat sensor/gateway yang sama atau controller terpisah dapat
didaftarkan sebagai perangkat water dengan kemampuan brush.

- Terima `ebii/v1/devices/DEVICE_ID/brush/command`.
- Perintah memuat id, sequence, desired ON/OFF, durationSeconds, createdAt,
  expiresAt, deviceId, pondId. ON 1–60 detik; masa berlaku perintah 30 detik.
- Firmware memeriksa Device ID, waktu NTP, kedaluwarsa dan urutan sequence.
  Simpan sequence terakhir secara persisten; abaikan ID ganda dan urutan lama.
- OFF memiliki sequence lebih baru dan menggantikan perintah ON yang tertunda.
  Jangan mengeksekusi ON lama setelah menerima OFF atau setelah reconnect.
- OFF otomatis wajib dijalankan secara lokal sesudah durationSeconds, termasuk
  saat Wi-Fi/MQTT putus. Relay aman OFF saat boot. Server tidak bisa menjamin
  keselamatan fisik bila firmware tidak menjalankan pengaman ini.
- Laporkan kondisi setiap paling lambat 30 detik ke `.../brush/state`:
  `{"state":"OFF","timestamp":"WAKTU_UKUR_UTC"}`.
- Sesudah perubahan benar-benar diterapkan, publish `.../brush/ack`:
  `{"commandId":"ID_PERINTAH","success":true,"state":"ON","timestamp":"WAKTU_UKUR_UTC"}`.
  Jika gagal, success=false dan laporkan kondisi aktual; message opsional.
- Subscribe `.../brush/report-ack` untuk konfirmasi penyimpanan laporan.
- Keberhasilan ACK membuktikan laporan firmware, bukan verifikasi mekanis motor.
  Konfirmasi fisik tambahan membutuhkan sensor umpan balik yang sesuai.
- Status tanpa laporan terkini lebih dari 60 detik menjadi UNKNOWN. ON ditolak
  sebelum ada laporan terkini. Laporan terlambat/konflik dan ACK perintah yang
  kedaluwarsa/digantikan tidak mengganti status baru. Tidak ada optimisme ON/OFF.

Fallback HTTP: `GET /api/iot/commands?deviceId=DEVICE_ID` dengan Bearer key
mengambil perintah milik perangkat tersebut. `POST /api/iot/brush` dengan key
mengirim deviceId, state, timestamp, acknowledgement=false untuk laporan kondisi;
acknowledgement=true ditambah commandId dan success untuk ACK. Dashboard memakai
`GET/POST /api/brush`, dengan sesi akun dan pemeriksaan asal permintaan untuk POST.
Admin mencakup seluruh tambak; Petambak hanya tambak yang ditugaskan.

## Build, deploy, pengujian

Build dilakukan pada server Linux, menggunakan Go 1.27.1 yang diunduh dari
go.dev dan diperiksa SHA-256. Dependency dikunci pada go.mod/go.sum; protokol
MQTT memakai Mochi MQTT, bukan parser buatan. Binary produksi CGO_ENABLED=0.

```sh
cd /home/sivia/sivia-ebii/backend
mkdir -p /home/sivia/sivia-ebii/ebii-tools/go-tmp
export GOCACHE=/home/sivia/sivia-ebii/ebii-tools/go-cache GOMODCACHE=/home/sivia/sivia-ebii/ebii-tools/go-modules GOTMPDIR=/home/sivia/sivia-ebii/ebii-tools/go-tmp
/home/sivia/sivia-ebii/ebii-tools/go1.27.1/go/bin/go test ./...
/home/sivia/sivia-ebii/ebii-tools/go1.27.1/go/bin/go vet ./...
CGO_ENABLED=0 /home/sivia/sivia-ebii/ebii-tools/go1.27.1/go/bin/go build -trimpath -ldflags='-s -w' -o ebii-iot .
docker compose --env-file /home/sivia/sivia-ebii/ebii-config/project.env -f ../docker-compose.yml build iot
```

Dockerfile runtime mengemas binary yang sudah dibangun. Container non-root,
filesystem read-only, tanpa capability, dan HTTP tidak dipublikasikan ke host.
Frontend dan Go membaca integration token privat dari Docker secret file.
Token, CA private key, serta sertifikat server tidak dimasukkan ke Git.

Konfigurasi privat: `/home/sivia/sivia-ebii/ebii-config/iot/token` (UID 1000, mode 0600) dan
`/home/sivia/sivia-ebii/ebii-config/iot/tls`. CA key hanya pada host, tidak dipasang ke container.
`renew-tls.sh` menerbitkan sertifikat server 90 hari dan memperbaruinya jika
sisa masa berlaku kurang dari 30 hari. Timer `ebii-mqtt-tls.timer` memeriksa
setiap hari; Go membaca sertifikat baru pada handshake tanpa restart.
CA berlaku sepuluh tahun; penggantian CA perlu distribusi trust store perangkat.

`go test` menguji broker MQTT nyata dan HTTP dengan upstream uji. Suite
TestIntegration hanya berjalan bila EBII_E2E_HTTP dan EBII_E2E_MQTT diisi
dengan alamat loopback, memakai database dan perangkat virtual terpisah.
Jangan mengarahkan uji penulisan ke database produksi. Pengujian perangkat
virtual tidak membuktikan sensor/brush fisik sudah terpasang atau bekerja.

Verifikasi sebelum rilis: lint/TypeScript dan build Linux frontend lulus;
47 pemeriksaan perhitungan, 90 API, 84 UI lama, 157 rilis baca-saja,
48 integrasi MQTT TLS/HTTP/SQLite/brush, dan 20 UI realtime/brush lulus pada
database QA. Unit Go juga lulus dengan race detector pada lingkungan lokal;
go vet dan govulncheck pada build server tidak menemukan masalah yang dilaporkan.
Logout menghentikan SSE, polling, dan permintaan snapshot yang masih berjalan
sebelum sesi dihapus; pemantauan dilanjutkan bila logout gagal. Pemeriksaan rilis
HTTPS mencakup 159 pemeriksaan baca-saja. Cache dan berkas sementara build Go
diletakkan di partisi /home karena ruang kosong partisi utama server terbatas.

Cadangan sebelum pembaruan: `/home/ebii-releases/go-services-20261005.5ziI76`.
Volume produksi `ebii-green-system_ebii_data` dipertahankan. Backup database
adalah titik sebelum pembaruan, bukan untuk ditimpa ulang setelah data baru ada.
