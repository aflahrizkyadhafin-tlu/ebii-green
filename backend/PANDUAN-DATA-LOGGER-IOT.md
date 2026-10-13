# Panduan teknis data logger IoT — EBII Green System

Revisi 5 · 10 Oktober 2026 · BUMDes Amanah · Kolam 1

## 1. Koneksi

| Item | Nilai |
| --- | --- |
| Dashboard | https://ebii.sivia.web.id |
| HTTPS | POST https://ebii.sivia.web.id/api/iot/telemetry |
| MQTT | wss://ebii.sivia.web.id/mqtt |
| Host / port / path MQTT | ebii.sivia.web.id / 443 / /mqtt |
| Transport MQTT | WebSocket aman (WSS), subprotocol mqtt |
| Versi / QoS / retain | MQTT 3.1.1 atau 5 / QoS 1 / false |
| Interval normal | 30 detik = 30000 ms |
| Device ID | ebii-amanah-kolam-01 |
| Client ID / Username MQTT | ebii-amanah-kolam-01 |
| Password MQTT / Bearer HTTPS | Password perangkat, bukan password akun |
| TLS | Verifikasi sertifikat domain menggunakan CA publik HTTPS |

MQTT melalui domain ini memerlukan client yang mendukung **WSS**, bukan socket
MQTT TCP biasa. Jika logger tidak mendukung WSS tetapi mendukung HTTPS, gunakan
endpoint HTTPS. Tidak menggunakan alamat IP atau menonaktifkan TLS.

Admin: **Lanjutan → Perangkat & IoT → pilih mitra dan kolam/tambak → Daftarkan perangkat**.
Isi Device ID, satu field **Client ID / Username MQTT**, dan password pada modal,
kemudian simpan. Nilai field gabungan dipakai sebagai Client ID dan username MQTT.
Device ID memakai huruf/angka/tanda hubung; Client ID/username juga boleh titik
atau underscore. Ketiganya unik; satu Client ID untuk satu koneksi alat.
Kosongkan untuk dibuat otomatis; Client ID/username default sama dengan Device ID.
Password pilihan sendiri harus 12–128 karakter ASCII tanpa spasi di awal/akhir. Jika kosong saat pendaftaran,
server membuat password acak. Simpan kredensial segera; password hanya diberikan
saat dibuat/direset, bukan pada pembacaan dashboard. Password tersimpan sebagai
hash. Saat mengedit, password kosong berarti tidak diganti.

Pasang ke konfigurasi logger; jangan memasukkan password ke URL, kode publik,
atau log. Password ini juga menjadi API key/Bearer token HTTPS. Penggantian
password atau penonaktifan perangkat mencabut akses MQTT dan HTTPS lama.
Ikon **pensil** membuka modal edit; Device ID tidak dapat diubah. Ikon **kunci**
membuka modal ganti password. Password kosong pada modal ganti password membuat
password acak baru. Setelah penggantian, perbarui konfigurasi logger.
Password tidak dicantumkan dalam dokumentasi publik atau kode sumber; gunakan
dokumen kredensial privat dan konfigurasi perangkat yang telah diverifikasi.
Sinkronkan jam dengan NTP. Logger RS485/
Modbus/CSV membutuhkan gateway pembentuk JSON bila tidak mendukung transport ini.

Tombol **Realtime MQTT** pada dashboard menerima snapshot melalui MQTT WSS dengan
sesi akun baca-saja; password alat tidak dibagikan ke browser. Saat tombol
nonaktif, data dibaca dari database melalui HTTPS setiap **30 detik**. Jika MQTT
gagal, polling 30 detik menjadi cadangan sambil koneksi dicoba ulang. Interval
dashboard tidak mengatur interval pengiriman logger.

Untuk satu logger sensor air + energy meter, pilih **Sensor air / gateway gabungan + meter**;
gunakan satu Device ID. Meter terpisah didaftarkan dengan Device ID
sendiri. Jenis **Meter mini aerator** wajib mengirim `power` atau `energy`.

## 2. Parameter dan payload

| Parameter | Key dalam values | Satuan | Rentang API |
| --- | --- | --- | --- |
| Signal | signalDbm | dBm | -200 sampai 0 |
| Temp | temperature | °C | -10 sampai 60 |
| pH | ph | Tanpa satuan | 0 sampai 14 |
| Ammonia | ammonia | mg/L | 0 sampai 1000 |
| Nitrate | nitrate | mg/L | 0 sampai 10000 |
| Nitrite | nitrite | mg/L | 0 sampai 1000 |
| DO | do | mg/L | 0 sampai 30 |
| Salinitas | salinity | ppt | 0 sampai 100 |
| Tegangan | voltage | V | 0 sampai 1000 |
| Arus | current | A | 0 sampai 1000 |
| Daya aktif | power | W | 0 sampai 1000000 |
| Meter kumulatif | energy | kWh | 0 sampai 1000000000 |
| Faktor daya | powerFactor | Tanpa satuan | 0 sampai 1 |
| Frekuensi listrik | frequently | Hz | 0 sampai 1000 |

`frequently` adalah field opsional di dalam `values`, memakai angka Hz, bukan
interval pengiriman. Ejaan key dipertahankan sesuai kontrak logger. Payload lama
tanpa field ini tetap diterima; nilai di luar rentang API, teks dan null ditolak.

Rentang API bukan batas aman budidaya. **Status dihitung sistem**, tidak dikirim
sebagai sensor. Gunakan RSSI dBm, bukan persen/CSQ mentah. Bentuk kimia mengikuti
alat dan SOP; TAN/NH3 serta NO3-N/NO3 tidak dikonversi otomatis.
DO memakai mg/L, bukan persen saturasi. Salinitas memakai ppt; jangan memasukkan
persen, mS/cm atau PSU tanpa konversi yang sesuai dengan alat.

Satu payload digunakan untuk HTTPS dan MQTT. Isi angka dan timestamp dengan hasil
pembacaan terbaru; Device ID berikut sesuai registrasi BUMDes Amanah, Kolam 1.

```json
{
  "deviceId": "ebii-amanah-kolam-01",
  "timestamp": "2026-10-10T00:00:00.000Z",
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

- Angka JSON, titik desimal, tanpa satuan di dalam nilai. Minimal satu nilai valid.
- Parameter gagal terbaca dihilangkan; jangan mengisi nol palsu, null, atau NaN.
- Timestamp adalah **waktu ukur ISO 8601 UTC**; Z berarti UTC, bukan WIB.
- receivedAt ditambahkan server. Gabungkan parameter satu pengukuran dalam satu frame.
- Kiriman baru memakai waktu ukur baru; retry mempertahankan waktu dan nilai asli.
- Kirim hanya parameter yang tersedia; payload lama tetap diterima. `running`
  (boolean, di luar `values`) opsional hanya bila status operasi benar-benar terukur.

### Pembacaan energy meter

- `energy` adalah register kWh kumulatif, bukan kWh per 30 detik dan bukan Wh.
- Konsumsi = meter akhir − meter awal dari Device ID yang sama. Perlu minimal
  dua pembacaan; interval reset/penurunan meter dilewati, bukan dibuat positif.
- Contoh ilustrasi: 125,500 → 125,501 kWh menghasilkan 0,001 kWh. Pembacaan
  pertama saja belum cukup. `power` saja tidak menghasilkan konsumsi kWh terukur.
- Laporan memakai interval penuh yang kedua waktunya berada dalam periode.
  Data manual tidak masuk konsumsi meter IoT. Gateway gabungan juga dihitung.
- Meter yang dijumlahkan harus mencakup beban berbeda; jangan menggabungkan
  meter induk dan submeter yang mengukur listrik sama.
- Emisi listrik = konsumsi kWh × faktor kg CO₂/kWh yang dikonfigurasi Admin
  berikut sumber, tahun, dan wilayah. Tanpa faktor valid, emisi belum tersedia.
- Atur batas Signal (dBm), Ammonia, Nitrate, Nitrite (mg/L), Salinitas (ppt),
  DO, pH, dan Temp pada **Threshold Sensor** sesuai SOP. Signal memakai
  minimum–maksimum RSSI negatif; tidak memakai persentase `signalStrength`.
  Signal dan empat parameter air tersebut bersifat opsional: isi kedua batas
  untuk mengaktifkan alarm, kosongkan keduanya untuk menonaktifkan. Nilai tepat
  pada batas termasuk normal; minimum harus lebih kecil daripada maksimum.
  Parameter tanpa batas tersimpan ditampilkan sebagai **Belum ada batas**.

## 3. HTTPS

Header:

```http
POST https://ebii.sivia.web.id/api/iot/telemetry
Authorization: Bearer API_KEY_PERANGKAT
Content-Type: application/json
```

Body: payload bagian 2. Logger tidak memakai cookie atau password Admin.

Uji satu frame nyata dari komputer: simpan payload asli dalam payload.json.
Contoh Bash berikut membaca key secara tersembunyi, bukan menaruhnya pada URL
atau argumen proses curl.

```bash
read -r -s -p 'API key perangkat: ' EBII_DEVICE_API_KEY
printf '\n'
printf 'Authorization: Bearer %s\n' "$EBII_DEVICE_API_KEY" |
  curl --request POST 'https://ebii.sivia.web.id/api/iot/telemetry' \
    --header @- --header 'Content-Type: application/json' \
    --data-binary @payload.json --connect-timeout 10 --max-time 25 \
    --silent --show-error --write-out '\nHTTP %{http_code}\n'
unset EBII_DEVICE_API_KEY
```

Respons minimal baru: {"accepted":true,"inserted":1,"duplicates":0}.
Retry frame tersimpan: {"accepted":true,"inserted":0,"duplicates":1}.
Respons juga memuat pondId. Hapus buffer hanya setelah HTTP 2xx, JSON valid,
accepted=true, dan inserted+duplicates=1 untuk satu frame.

## 4. MQTT melalui domain

```text
URL       : wss://ebii.sivia.web.id/mqtt
Client ID : ebii-amanah-kolam-01
Username  : ebii-amanah-kolam-01
Password  : PASSWORD_PERANGKAT
Publish   : ebii/v1/devices/ebii-amanah-kolam-01/telemetry
Subscribe : ebii/v1/devices/ebii-amanah-kolam-01/telemetry/ack
QoS       : 1
Retain    : false
Last Will : off
```

1. Sambungkan WSS, verifikasi sertifikat ebii.sivia.web.id dengan CA publik.
2. Subscribe ACK dan tunggu SUBACK sebelum publish; ulang setelah reconnect.
3. Publish payload bagian 2, **termasuk deviceId yang cocok dengan koneksi**.
4. Tunggu ACK aplikasi, bukan hanya PUBACK transport:

```json
{
  "accepted": true,
  "httpStatus": 200,
  "inserted": 1,
  "duplicates": 0,
  "pondId": "pond-001",
  "timestamp": "2026-10-10T00:00:00.000Z"
}
```

Hapus frame hanya jika accepted=true, httpStatus 2xx, timestamp cocok,
dan inserted+duplicates=1. Satu frame menunggu ACK; timeout menyimpan frame untuk
retry. Jangan memakai wildcard +/#, topik perangkat lain, retain, atau Last Will.
CA khusus endpoint /api/iot/certificate bukan trust anchor WSS publik.

## 5. Jadwal, buffer, dan verifikasi

```text
Timer sampling 30000 ms, terpisah dari tugas jaringan:
  baca hasil sensor baru dan waktu ukur UTC valid
  simpan {deviceId, timestamp, values} pada buffer persisten

Tugas kirim:
  kirim satu frame tertua ketika koneksi siap
  ACK penyimpanan valid dan cocok → hapus frame tersebut
  timeout/putus/5xx → simpan, retry dengan waktu dan nilai asli
  format/key ditolak → tahan frame, perbaiki penyebab
```

- Jadwal normal T+0, T+30, T+60 detik; interval diatur **logger**, bukan backend.
- Jangan memberi timestamp baru untuk hasil sensor lama/cache.
- Retry jaringan: 5/10/20/30 detik dengan jitter; timeout ACK awal 10 detik.
- Paket terlambat menjadi riwayat, bukan bukti kondisi terkini. Deduplikasi
  berdasarkan sumber, kolam/tambak, dan timestamp hingga milidetik.
- Maksimum body 100000 byte dan 100 frame per batch. Untuk alur sederhana, kirim
  satu frame per giliran. ACK batch tidak menyediakan korelasi tiap timestamp.
- Kirim tiga pengukuran nyata T+0/30/60, periksa ACK dan Monitoring Sensor pada
  kolam/tambak yang sama. Retry satu frame: duplicates=1, riwayat tidak bertambah.
- Stale/offline default 120/600 detik. Polling HTTPS web 30 detik bukan interval alat.
- Riwayat dibatasi 50000 pembacaan **global**. Siapkan ekspor dan backup berkala.

## 6. Kontrol brush

Perangkat BUMDes Amanah, Kolam 1 terdaftar dengan **kontrol brush nonaktif**.
Aktifkan dari modal edit perangkat hanya saat kontrol brush digunakan.

| Operasi MQTT | Topik |
| --- | --- |
| Subscribe perintah | ebii/v1/devices/ebii-amanah-kolam-01/brush/command |
| Publish state | ebii/v1/devices/ebii-amanah-kolam-01/brush/state |
| Publish command ACK | ebii/v1/devices/ebii-amanah-kolam-01/brush/ack |
| Subscribe report ACK | ebii/v1/devices/ebii-amanah-kolam-01/brush/report-ack |

HTTPS memakai Bearer token yang sama: ambil perintah melalui
`GET https://ebii.sivia.web.id/api/iot/commands?deviceId=ebii-amanah-kolam-01`,
laporkan state/ACK melalui `POST https://ebii.sivia.web.id/api/iot/brush`.
GET perintah menandai perintah sebagai terkirim; jalankan hanya pada logger pelaksana.

- Relay OFF saat boot, koneksi putus, atau durasi ON selesai. Durasi ON 1–60 detik.
- Periksa Device ID, `expiresAt`, dan `sequence`; perintah kedaluwarsa 30 detik.
- Simpan urutan terakhir dan abaikan perintah ganda atau urutan lama.
- ACK setelah tindakan diterapkan; kirim `success=false` jika gagal dan state aktual.
- Laporkan state setiap 30 detik. Lebih dari 60 detik menjadi UNKNOWN; ON ditolak.

## 7. Kesalahan

| Kode / gejala | Tindakan |
| --- | --- |
| 400 | Periksa JSON, deviceId, timestamp, key sensor, angka dan rentang |
| 401 | Periksa Device ID/API key dan rotasi; jangan gunakan password akun |
| 409 | Pengelola memeriksa aktivasi perangkat |
| 413 | Kurangi ukuran body/batch |
| 5xx / timeout | Simpan buffer; retry bertahap dengan waktu asli |
| TLS / WSS gagal | Periksa NTP, CA publik, domain, path /mqtt, subprotocol mqtt |
| Stale / offline | Periksa pengiriman, waktu ukur, waktu terima, dan kolam/tambak pilihan |

Waktu lebih dari 2 menit ke depan atau lebih lama dari 366 hari ditolak.
