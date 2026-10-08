# Panduan data logger IoT untuk EBII Green System

Data logger mengirim hasil pengukuran ke backend EBII melalui **MQTT TLS** atau
**HTTPS POST**, dengan interval pengambilan dan pengiriman normal **30 detik**.
Kedua jalur memakai autentikasi perangkat dan penyimpanan SQLite yang sama,
sehingga data tersedia untuk dashboard Admin dan Petambak sesuai cakupan tambak.

Panduan ini untuk teknisi yang mengatur data logger atau gateway. Nama menu
konfigurasi dapat berbeda menurut merek alat. Logger harus dapat mengirim JSON
melalui MQTT TLS atau HTTPS dengan header Authorization. Jika logger hanya
menghasilkan RS485/Modbus, USB, atau berkas CSV, diperlukan gateway yang membaca
hasil ukur dan membentuk payload berikut; backend tidak menerima register Modbus
atau unggahan CSV sebagai telemetri langsung.

## 1. Alamat koneksi dan interval

| Pengaturan | Nilai |
| --- | --- |
| Situs dan dashboard | `https://ebii.sivia.id` |
| Endpoint HTTPS perangkat | `POST https://ebii.sivia.id/api/iot/telemetry` |
| Host MQTT | `202.141.15.3` |
| Port MQTT | `8883`, TLS aktif |
| Versi MQTT | MQTT 3.1.1 atau MQTT 5 |
| QoS dan retain | QoS `1`, retain `false` |
| Sampling / upload interval | `30` detik atau `30000` milidetik, sesuai satuan menu alat |
| Client ID dan username MQTT | Device ID dari dashboard, keduanya harus sama |
| Password MQTT | API key perangkat, bukan password Admin/Petambak |
| Autentikasi HTTPS | `Authorization: Bearer API_KEY_PERANGKAT` |
| Sertifikat CA MQTT | `https://ebii.sivia.id/api/iot/certificate` |

Port `8080` dan alamat `iot:8080` merupakan jaringan internal service, bukan
alamat yang digunakan data logger dari luar server. MQTT memakai IP server
langsung karena domain web berada di proxy berbeda. HTTPS tetap memakai domain
`ebii.sivia.id`, bukan alamat IP dengan verifikasi sertifikat dimatikan.

**Interval 30 detik diatur pada logger, bukan pada endpoint.** Backend menerima
paket saat alat mengirimnya dan tidak menjadwalkan pembacaan sensor. Penerima saat
ini tidak mensyaratkan jeda tepat 30 detik dan tidak menolak paket hanya karena
terlambat akibat jaringan. Jangan membuat filter yang membuang paket buffer
karena jedanya berbeda. Dalam jaringan normal, jadwalnya:

```text
T+0 detik   → ukur, simpan frame lokal, kirim, tunggu konfirmasi penyimpanan
T+30 detik  → ukur frame baru dan kirim
T+60 detik  → ukur frame baru dan kirim
T+90 detik  → lanjutkan pola yang sama
```

Itu merupakan dua frame per menit per perangkat. Waktu tiba di server dapat
bergeser karena jaringan; timestamp tetap menunjukkan waktu pengukuran asli.

## 2. Registrasi perangkat oleh Admin

1. Login sebagai Admin, lalu buka **Lanjutan → Perangkat & IoT**.
2. Pilih tambak tujuan. Pilihan ini menentukan tempat data disimpan; firmware
   tidak dapat mengganti penugasan tambak melalui payload.
3. Isi nama, misalnya `Data Logger Tambak A`, dan pilih **Sensor air / gateway**
   untuk Signal, Temp, pH, Ammonia, Nitrate, dan Nitrite.
4. Pastikan **Monitoring perangkat** aktif. Untuk alarm kesehatan perangkat,
   monitoring pada tambak juga harus aktif.
5. Gunakan batas **data terlambat 120 detik** dan **offline 600 detik**. Keduanya
   sudah menjadi default registrasi dan memberikan toleransi untuk kiriman
   normal setiap 30 detik. Jangan menetapkan stale tepat 30 detik karena sedikit
   keterlambatan jaringan dapat menghasilkan peringatan yang tidak perlu.
6. Simpan perangkat dan catat **Device ID** serta **API key**. Key ditampilkan
   sekali; simpan pada konfigurasi firmware yang terlindungi, bukan pada kode
   publik, URL, tangkapan layar yang dibagikan, atau log.
7. Pasang Device ID dan API key yang sama pada konfigurasi logger. Jika key
   dirotasi, key lama langsung tidak berlaku dan firmware harus diperbarui.

Petambak tidak mendaftarkan atau merotasi key; perangkat didaftarkan Admin.
Untuk logger yang hanya mengirim data, biarkan kemampuan **brush nonaktif**.
Mengirim telemetri tidak menyalakan aerator atau brush.

Jika satu gateway mengumpulkan enam parameter, cukup satu identitas perangkat.
Jangan membuat enam koneksi MQTT dengan Client ID yang sama. Gunakan satu
koneksi per logger dan satu frame yang memuat parameter yang benar-benar diukur.

## 3. Parameter yang diterima

Gunakan key JSON persis seperti kolom berikut, termasuk huruf kecil/besarnya.
Nilai berupa angka JSON; satuan tidak ditulis di dalam angka.

| Tampilan dashboard | Key dalam `values` | Satuan | Batas validasi API |
| --- | --- | --- | --- |
| Signal | `signalDbm` | dBm | −200 sampai 0 |
| Temp | `temperature` | °C | −10 sampai 60 |
| pH | `ph` | Tanpa satuan | 0 sampai 14 |
| Ammonia | `ammonia` | mg/L | 0 sampai 1.000 |
| Nitrate | `nitrate` | mg/L | 0 sampai 10.000 |
| Nitrite | `nitrite` | mg/L | 0 sampai 1.000 |
| Status | Tidak dikirim sebagai sensor | Dihitung sistem | Berdasarkan kualitas air, kesegaran, dan threshold |

Batas validasi API bukan rekomendasi batas aman budidaya. Admin harus mengatur
threshold sesuai SOP dan jenis budidaya pada **Threshold Sensor**.

- Contoh angka valid: `"temperature": 28.5`; bukan `"28.5 °C"`, `"28,5"`, atau
  string `"28.5"`. JSON menggunakan titik desimal.
- Nilai nol yang benar-benar diukur tetap valid. Parameter gagal terbaca atau
  belum tersedia dihilangkan, bukan diisi `0`, `null`, `NaN`, atau angka buatan.
- Sedikitnya satu parameter terukur harus tersedia dalam setiap frame.
- Signal harus RSSI dalam dBm, bukan persentase sinyal atau nilai CSQ mentah.
  Nilai RSSI tidak tersedia berarti `signalDbm` dihilangkan.
- Pastikan Ammonia, Nitrate, dan Nitrite sesuai identitas kimia alat. Jangan
  menyamakan TAN dengan NH3, atau NO3-N dengan NO3, tanpa dasar konversi yang
  sesuai alat dan SOP. Backend tidak melakukan konversi kimia tersebut otomatis.
- `Status` bukan kondisi relay, bukan status jaringan yang dikirim alat, dan
  bukan jaminan air Normal ketika data atau threshold belum lengkap.

## 4. Bentuk payload dan waktu pengukuran

Contoh berikut **hanya ilustrasi format**, bukan data produksi. Ganti Device ID,
angka, dan timestamp dengan hasil pengukuran asli sebelum mengirim.

```json
{
  "deviceId": "DEVICE_ID_DARI_DASHBOARD",
  "timestamp": "2026-10-09T00:00:00.000Z",
  "values": {
    "signalDbm": -65,
    "temperature": 28.5,
    "ph": 7.4,
    "ammonia": 0.12,
    "nitrate": 15,
    "nitrite": 0.08
  }
}
```

`timestamp` adalah waktu pengukuran frame dalam ISO 8601 UTC. Akhiran `Z`
menunjukkan UTC, bukan WIB; contoh `00:00:00Z` setara `07:00:00` WIB. Sinkronkan
jam dengan NTP sebelum mengirim. Waktu diterima ditambahkan server sebagai
`receivedAt`, tidak perlu ditambahkan oleh logger.

- Kiriman baru yang diukur 30 detik kemudian mempunyai timestamp baru.
- Jika ACK hilang, kirim ulang frame yang sama **dengan timestamp lama yang
  sama**, bukan timestamp waktu retry.
- Deduplikasi memakai perangkat, tambak, dan waktu ukur yang telah dinormalisasi
  hingga milidetik. Mengirim nilai berbeda dengan timestamp yang sama bukan
  pembaruan data lama: paket berikutnya dianggap duplikat.
- Gabungkan parameter satu frame sebelum mengirim. Jangan mengirim enam paket
  terpisah dengan Device ID dan timestamp identik, karena hanya paket pertama
  yang akan tersimpan. Untuk frame pengukuran yang memang berbeda, gunakan
  waktu pengukurannya masing-masing.
- Jangan memakai timestamp baru untuk hasil sensor lama yang hanya dibaca dari
  cache. Jika suatu sensor belum mempunyai hasil ukur baru, jangan mengakuinya
  sebagai pengukuran baru setiap 30 detik. Sesuaikan pembacaan dengan waktu
  respons sensor; parameter lain yang sudah tersedia tetap dapat dikirim.
- Jam yang belum valid, waktu 1970, atau timestamp tetap dari contoh tidak boleh
  menjadi jam operasional logger. Jangan menebak waktu pengukuran lama dengan
  memberi semua data buffer waktu NTP saat jaringan kembali.
- Data lebih dari dua menit ke depan atau lebih lama dari 366 hari ditolak.
  Paket historis yang valid disimpan sebagai riwayat tanpa mengganti pengukuran
  terkini dengan kondisi lama.

## 5. Pengiriman melalui HTTPS

Atur logger menggunakan method `POST`, URL lengkap pada bagian 1, body JSON, dan
header berikut:

```http
Authorization: Bearer API_KEY_PERANGKAT
Content-Type: application/json
```

Verifikasi sertifikat HTTPS memakai trust store yang sesuai. Jangan menggunakan
`http://`, opsi `-k`, `setInsecure`, atau API key di query URL. Logger tidak perlu
login ke akun Admin dan tidak memakai cookie dashboard.

Untuk satu uji manual dari komputer, simpan payload pengukuran asli dalam
`payload.json` dengan editor, termasuk timestamp UTC pengukurannya. Contoh Bash
berikut meminta key secara tersembunyi dan mengirim header melalui stdin agar
nilai key tidak menjadi argumen proses curl:

```bash
read -r -s -p 'API key perangkat: ' EBII_DEVICE_API_KEY
printf '\n'
printf 'Authorization: Bearer %s\n' "$EBII_DEVICE_API_KEY" |
  curl --request POST 'https://ebii.sivia.id/api/iot/telemetry' \
    --header @- \
    --header 'Content-Type: application/json' \
    --data-binary @payload.json \
    --connect-timeout 10 \
    --max-time 25 \
    --silent --show-error \
    --write-out '\nHTTP %{http_code}\n'
unset EBII_DEVICE_API_KEY
```

Ini mengirim **satu frame**, bukan firmware berkala. Jangan menulis angka
ilustrasi ke produksi untuk pengujian. Pengujian dengan perangkat virtual dan
angka contoh harus memakai backend serta database QA terpisah.

Contoh respons untuk frame baru:

```json
{"accepted":true,"inserted":1,"duplicates":0,"pondId":"POND_ID_TAMBAK"}
```

Contoh respons saat frame yang sama diulang:

```json
{"accepted":true,"inserted":0,"duplicates":1,"pondId":"POND_ID_TAMBAK"}
```

Logger baru menghapus frame dari antrean setelah HTTP `2xx`, JSON valid,
`accepted=true`, dan jumlah `inserted + duplicates` sama dengan jumlah frame
dikirim. Untuk satu frame, jumlah itu harus `1`. Respons HTTP tidak mengulang
timestamp; korelasikan respons dengan request yang sedang berjalan. Respons
HTML dari proxy atau timeout bukan konfirmasi penyimpanan.

Endpoint lama `/api/telemetry` masih tersedia, tetapi gunakan
`/api/iot/telemetry` agar pengiriman melalui Go memicu event realtime dashboard.

## 6. Pengiriman melalui MQTT TLS

Unduh CA EBII dari alamat pada bagian 1 dan pasang sebagai CA tepercaya pada
firmware. CA MQTT ini berbeda dari trust store HTTPS web. Verifikasi sertifikat
untuk IP `202.141.15.3`; client yang menggunakan ServerName dapat memverifikasi
`ebii.sivia.id` sambil tetap menghubungkan socket ke IP server.

Isi identitas MQTT menggunakan **Device ID yang sama untuk Client ID dan
username**, serta API key sebagai password. Gunakan koneksi TLS persisten,
QoS 1, `retain=false`, dan jangan mengaktifkan Last Will. Keepalive 60 detik dapat
digunakan sebagai pengaturan client; keepalive bukan interval sampling. Karena
broker tidak menyediakan sesi tersimpan untuk replay logger, buffer tetap
menjadi tanggung jawab logger.

Topic satu perangkat:

```text
Publish data:
ebii/v1/devices/DEVICE_ID/telemetry

Subscribe konfirmasi penyimpanan:
ebii/v1/devices/DEVICE_ID/telemetry/ack
```

Ganti `DEVICE_ID` dengan identitas sebenarnya, tanpa tanda kurung tambahan.
Topic harus persis sesuai perangkat, tanpa wildcard `+` atau `#`, tanpa slash
tambahan di ujung, dan bukan topic perangkat lain.

Urutan koneksi:

1. Sambungkan TLS dan MQTT dengan identitas yang benar.
2. Subscribe topic `telemetry/ack` dan tunggu keberhasilan SUBACK **sebelum**
   publish frame pertama. Lakukan subscribe kembali setelah reconnect.
3. Publish payload bagian 4 ke topic `telemetry`, QoS 1 dan retain false.
   `deviceId` boleh dihilangkan khusus MQTT karena berasal dari koneksi; jika
   disertakan tetap harus cocok. HTTPS wajib menyertakan `deviceId`.
4. Tunggu **application ACK** pada topic `telemetry/ack`, bukan hanya PUBACK.
5. Cocokkan timestamp ACK dengan frame yang menunggu, periksa `accepted=true`,
   `httpStatus=200`, serta jumlah `inserted + duplicates`. Baru hapus frame
   lokal setelah konfirmasi benar.

Contoh ACK untuk satu frame:

```json
{
  "accepted": true,
  "httpStatus": 200,
  "inserted": 1,
  "duplicates": 0,
  "pondId": "POND_ID_TAMBAK",
  "timestamp": "2026-10-09T00:00:00.000Z"
}
```

PUBACK menunjukkan penerimaan transport MQTT, bukan keberhasilan transaksi
database. ACK aplikasi dapat berisi `accepted=false` dan alasan kegagalan.
Terapkan penanganan gagal/retry seperti HTTPS, termasuk ketika MQTT terputus
sebelum application ACK diterima.

## 7. Penjadwalan firmware setiap 30 detik

Pisahkan tugas sampling dan tugas pengiriman. Gunakan timer monotonic, misalnya
timer RTOS atau penghitung waktu perangkat, agar menunggu respons jaringan tidak
menggeser sampling menjadi 30 detik ditambah durasi HTTP.

Berikut pseudocode kontrak, **bukan firmware siap flash untuk merek tertentu**:

```text
INTERVAL_SAMPLING = 30000 milidetik

setiap tick timer sampling:
    baca hasil sensor yang benar-benar baru dan sudah valid
    jika tidak ada parameter terukur atau waktu ukur belum valid:
        catat kegagalan lokal; jangan kirim angka buatan
        selesai untuk tick ini
    bentuk satu frame dengan Device ID, waktu ukur UTC, dan values
    simpan frame secara persisten ke antrean lokal

tugas pengiriman, terpisah dari timer sampling:
    jika jaringan siap dan tidak ada kiriman yang masih menunggu ACK:
        kirim frame tertua yang valid melalui transport yang dipilih
    jika konfirmasi penyimpanan valid dan cocok dengan frame tersebut:
        hapus hanya frame yang dikonfirmasi dari antrean
    jika jaringan/timeout/server gagal:
        pertahankan frame dan timestamp; jadwalkan retry dengan backoff
    jika key atau format ditolak:
        pertahankan/quarantine frame, catat alasan, dan perbaiki konfigurasi
```

Untuk ESP32 yang memakai penghitung `millis()`, perbandingan selisih waktu perlu
menangani wraparound dengan aritmetika unsigned; jangan mengandalkan
`delay(30000)` pada satu loop yang juga menangani jaringan. Driver sensor,
alamat register, wiring, kalibrasi, dan pembacaan RSSI harus mengikuti alat yang
benar-benar digunakan.

Pilih MQTT sebagai jalur utama atau HTTPS sebagai jalur utama. Jika memakai
fallback HTTPS setelah MQTT gagal, kirim **frame dan timestamp yang sama**.
Jangan membuat dua pengukuran baru dari satu sampel karena menggunakan dua
transport. Batasi satu kiriman belum terkonfirmasi agar pemetaan ACK jelas.

Contoh timeout ACK aplikasi awal adalah 10 detik; timeout HTTP client 25 detik.
Ini pengaturan firmware, bukan janji waktu respons server. Retry dapat memakai
jeda 5, 10, 20, lalu 30 detik dengan jitter. Sampling baru tetap berjalan setiap
30 detik selama sensor dan penyimpanan lokal siap; jaringan yang putus tidak
menjamin frame sampai di server setiap 30 detik.

## 8. Buffer offline dan batch

Gunakan penyimpanan lokal persisten bila frame harus tetap ada setelah reboot.
Jangan menghapus antrean hanya karena socket berhasil terkoneksi atau publish
telah mendapat PUBACK. Tentukan kapasitas buffer, pemantauan ruang, dan tindakan
saat penuh; jangan membuang data diam-diam.

Untuk replay, maksimum satu request adalah **100 frame** dan **100.000 byte
JSON**. Frame dikirim berurutan dari yang tertua, dengan waktu ukur asli. Contoh
format batch, juga hanya ilustrasi:

```json
{
  "deviceId": "DEVICE_ID_DARI_DASHBOARD",
  "readings": [
    {"timestamp":"2026-10-09T00:00:00.000Z","values":{"temperature":28.5,"ph":7.4}},
    {"timestamp":"2026-10-09T00:00:30.000Z","values":{"temperature":28.6,"ph":7.4}}
  ]
}
```

Semua frame satu batch milik perangkat yang sama. Batch invalid ditolak sebagai
satu transaksi; jangan menghapus frame jika satu pengukuran belum valid. Periksa
format, pisahkan frame bermasalah untuk perbaikan, dan kirim ulang frame valid.

ACK MQTT batch tidak menyediakan ID korelasi batch khusus atau timestamp setiap
frame. Gunakan satu batch belum terkonfirmasi; pertahankan pemetaan lokal antara
batch dan frame anggotanya. Jangan menyisipkan publish live lain sebelum ACK
batch selesai. Pada HTTPS, korelasikan dengan request yang sama. Hapus seluruh
frame batch hanya setelah jumlah yang dikonfirmasi cocok dengan jumlah kiriman.

## 9. Pemeriksaan dashboard dan hasil penerimaan

1. Pada **Perangkat & IoT**, pastikan nama, identitas, dan tambak benar.
2. Kirim tiga pengukuran nyata dengan jadwal T+0, T+30, dan T+60 detik. Jangan
   mengaktifkan brush untuk menguji telemetri.
3. Catat respons HTTP/application ACK setiap frame. Ketiganya seharusnya
   `accepted=true`, `inserted=1`, dan `duplicates=0` untuk frame baru.
4. Buka **Monitoring Sensor** pada tambak yang sama dan periksa Device ID,
   waktu ukur, waktu diterima, serta nilai enam parameter yang tersedia.
5. Selisih waktu ukur antarpengukuran sekitar 30 detik sesuai jadwal alat.
   Selisih waktu diterima dapat bervariasi karena jaringan.
6. Ulang satu frame persis tanpa mengganti timestamp. Respons normal menjadi
   `inserted=0`, `duplicates=1`; jumlah pengukuran tidak bertambah.
7. Periksa login Petambak yang ditugaskan pada tambak tersebut. Data terlihat
   dalam cakupannya, bukan pada akun Petambak tambak lain.

Pengiriman baru melalui Go memicu refresh realtime dashboard. Polling 15 detik
merupakan cadangan browser dan **bukan** interval kiriman alat. Ketika sampling
berjalan baik setiap 30 detik, umur data seharusnya tetap di bawah stale 120 detik.
Koneksi MQTT yang masih tersambung tanpa mengirim frame tidak dianggap sebagai
bukti sensor masih segar.

Peringatan stale mempertimbangkan waktu ukur maupun waktu diterima. Offline
mempertimbangkan waktu diterima terakhir. Alarm diperiksa worker sekitar setiap
60 detik dan saat aktivitas API terkait; alarm tidak selalu muncul persis pada
detik batas. Replay paket lama dapat memperbarui waktu diterima tetapi tidak
membuat pengukuran lama menjadi kondisi air terkini.

## 10. Penanganan kesalahan

| Gejala | Pemeriksaan dan tindakan |
| --- | --- |
| HTTP 400 / ACK ditolak karena format | Periksa key sensor, angka JSON, timestamp, rentang validasi, dan Device ID. Jangan retry payload invalid terus-menerus. |
| HTTP 401 / MQTT gagal autentikasi | Periksa API key, rotasi, serta Client ID/username. Jangan memakai password akun. Perbaiki kredensial sebelum retry. |
| Topic ditolak / tidak ada ACK | Pastikan topic sendiri, subscribe ACK sebelum publish, QoS 1, retain false, tanpa wildcard atau Last Will. |
| HTTP 409 karena perangkat nonaktif | Admin perlu memeriksa registrasi/aktivasi. Simpan buffer; jangan membuat key atau Device ID sendiri. |
| HTTP 413 | Payload terlalu besar. Pecah batch sesuai batas jumlah frame dan ukuran JSON. |
| HTTP 5xx, timeout, atau koneksi putus | Simpan frame, retry bertahap dengan timestamp asli; tidak ada konfirmasi penyimpanan hanya dari timeout. |
| TLS gagal | Periksa jam, CA, identitas sertifikat, dan alamat server. Jangan menonaktifkan verifikasi sertifikat. |
| Data tidak bertambah tetapi `duplicates=1` | Frame dengan waktu yang sama sudah tersimpan; kiriman baru wajib memiliki waktu ukur baru. |
| Dashboard stale/offline | Periksa umur waktu ukur, interval logger, jaringan, sumber data/tambak yang dipilih, serta stale/offline yang dikonfigurasi. |
| Nilai tidak sesuai alat | Periksa satuan, identitas kimia, skala register, dan kalibrasi. Riwayat rawValues disimpan; kalibrasi aplikasi dapat mengoreksi nilai baru. |

## 11. Kapasitas riwayat pada interval 30 detik

Satu logger dengan satu frame per 30 detik menghasilkan sekitar **2.880 frame
per hari**. Implementasi pilot menyimpan maksimum **50.000 pembacaan terbaru
secara global**, bukan 50.000 per perangkat.

Untuk satu logger saja, kapasitas itu setara sekitar **17,36 hari** pengiriman
kontinu; ini perhitungan kapasitas, bukan jaminan retensi. Logger tambahan,
meter energi, frame manual, dan pembacaan lain memakai batas yang sama. Riwayat
yang melewati batas dapat terhapus, sehingga deduplikasi juga tidak merupakan
jaminan permanen untuk frame yang sudah keluar dari riwayat.

Siapkan ekspor/backup berkala sebelum batas tercapai. Jika dibutuhkan arsip
berbulan-bulan atau banyak logger pada interval ini, diperlukan perubahan
penyimpanan telemetri dan kebijakan retensi yang direncanakan terpisah. Jangan
menganggap ACK sebagai janji arsip tanpa batas.

## 12. Kriteria siap operasional

- Device ID dan API key diperoleh dari Admin dan tidak dibagikan sebagai password akun.
- Jam sinkron, TLS terverifikasi, dan interval sampling/upload bernilai 30 detik.
- Keenam parameter memakai key dan satuan yang benar; kegagalan sensor tidak diisi angka buatan.
- Tiga frame T+0/T+30/T+60 diterima dan terlihat pada riwayat tambak yang tepat.
- Logger menunggu konfirmasi penyimpanan, mengenali duplikat, dan mempertahankan buffer saat gagal.
- Reconnect melakukan subscribe ACK ulang; fallback tidak membuat timestamp baru untuk frame lama.
- Threshold, stale/offline, serta kapasitas buffer dan riwayat sudah diperiksa.
- Tidak ada perintah relay/brush yang dikirim hanya untuk menguji pembacaan sensor.

## 13. Acuan implementasi dan pengujian pengembang

Kontrak penerima dan ACK: [main.go](main.go). Validasi angka, waktu, transaksi,
deduplikasi, dan retensi: [operations.ts](../frontend/lib/server/operations.ts).
Definisi satuan/rentang serta kesegaran: [operations-types.ts](../frontend/lib/operations-types.ts).
Bridge HTTPS: [route.ts](../frontend/app/api/iot/telemetry/route.ts).
Kontrak brush dan konfigurasi service: [README.md](README.md).

Uji khusus interval ada pada
[telemetry_interval_integration_test.go](telemetry_interval_integration_test.go).
Uji ini mengirim frame melalui HTTP bridge lokal (endpoint yang dipublikasikan
sebagai HTTPS di produksi) dan MQTT TLS pada jeda waktu nyata 30 detik,
memeriksa riwayat SQLite, enam parameter, waktu diterima,
deduplikasi retry, serta tidak munculnya alarm stale/offline palsu.

```bash
EBII_E2E_HTTP=http://127.0.0.1:3113 \
EBII_E2E_MQTT=ssl://127.0.0.1:18884 \
go test -run '^TestIntegrationThirtySecondTelemetry$' -v -count=1 ./...
```

Perintah ini untuk pengembang dari folder `backend`, setelah frontend dan Go
QA berjalan dengan database baru serta CA TLS khusus QA. Test memerlukan sekitar
60 detik dan menulis perangkat virtual; target wajib loopback. Jangan gunakan
database produksi, termasuk produksi yang diakses melalui tunnel localhost.
Uji virtual membuktikan jalur perangkat lunak, bukan akurasi sensor atau firmware
alat fisik tertentu.

Verifikasi panduan: 36 pemeriksaan interval nyata dan 48 pemeriksaan integrasi
MQTT/HTTP/SQLite lulus pada QA terpisah. Unit Go dengan race detector dan
`go vet` lulus. Lima contoh JSON telah diperiksa; angka telemetri sesuai rentang
API, acuan file tersedia, dan kedua contoh Bash lolos pemeriksaan sintaks.
Backend produksi tidak diubah untuk menerapkan interval ini.
