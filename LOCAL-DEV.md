# EBII Green System — Panduan Development Lokal

Panduan menjalankan seluruh sistem (frontend Next.js + backend Go/MQTT) di komputer lokal untuk keperluan development. Tidak ada data produksi yang dipakai di sini.

## 1. Ringkasan arsitektur

| Layanan | Alamat lokal | Keterangan |
| --- | --- | --- |
| Frontend Next.js | `http://localhost:3000` | UI + API routes (SQLite via `node:sqlite`) |
| Backend HTTP (Go) | `http://127.0.0.1:8080` | REST internal, health check di `/v1/health` |
| MQTT plain (TCP) | `127.0.0.1:1883` | Hanya loopback, khusus development |
| MQTT WebSocket | `127.0.0.1:8081` | Dipakai browser melalui proxy Next.js |

Browser tidak terhubung langsung ke broker MQTT. Halaman web memakai jalur `/mqtt` pada origin frontend, lalu Next.js mem-proxy (termasuk upgrade WebSocket) ke `EBII_MQTT_WS_URL` (`http://127.0.0.1:8081`). Bila backend tidak berjalan, tombol/mode Realtime MQTT tidak aktif dan UI otomatis memakai fallback polling HTTPS setiap 30 detik — jadi dashboard tetap bisa dipakai tanpa backend.

## 2. Prasyarat

- Node.js 22+ dan npm (dev ini memakai Node v22 dengan `node:sqlite` bawaan).
- Git.
- Go 1.24 atau lebih baru untuk backend. Dev ini memakai **go1.27.3** di `~/ebii-tools/go` (tidak perlu mengubah `PATH`).
- Linux atau WSL2 (`dev.sh` memakai utilitas GNU seperti `realpath -m`).

## 3. Setup pertama kali (dari nol)

### 3.1 Dependency frontend

```bash
cd frontend
npm ci
```

### 3.2 Pasang Go 1.27.3 (lokal ke `~/ebii-tools`, tanpa sudo)

```bash
mkdir -p ~/ebii-tools
curl -fL -o /tmp/go1.27.3.linux-amd64.tar.gz https://go.dev/dl/go1.27.3.linux-amd64.tar.gz
echo "65efbc80fdc1fa2cd2631cad5b481777a68e8725f34e89f50fc6ac714e379b40  /tmp/go1.27.3.linux-amd64.tar.gz" | sha256sum -c -
rm -rf ~/ebii-tools/go
tar -C ~/ebii-tools -xzf /tmp/go1.27.3.linux-amd64.tar.gz
~/ebii-tools/go/bin/go version
```

Checksum diambil dari https://go.dev/dl/?mode=json untuk go1.27.3 linux-amd64.

Cache Go (`GOCACHE`, `GOMODCACHE`, `GOTMPDIR`) otomatis diarahkan ke `~/ebii-tools/go-cache`, `~/ebii-tools/go-modules`, dan `~/ebii-tools/go-tmp` oleh `dev.sh` — lebih cepat daripada menyimpan cache di `/mnt/d`.

### 3.3 Buat token internal IoT

Token ini dipakai frontend dan backend Go untuk saling mengautentikasi. **Jangan pakai token produksi di lokal.**

```bash
mkdir -p ~/ebii-tools/ebii-config/iot
openssl rand -hex 32 > ~/ebii-tools/ebii-config/iot/token
chmod 600 ~/ebii-tools/ebii-config/iot/token
```

### 3.4 Buat `frontend/.env.local`

Buat file `frontend/.env.local` dengan isi berikut (file ini gitignored):

```dotenv
# EBII Green System — konfigurasi LOCAL DEVELOPMENT (gitignored, jangan pernah di-commit)
EBII_DB_PATH=data/ebii.sqlite
EBII_ADMIN_PASSWORD=Admin123!
EBII_IOT_INTERNAL_TOKEN_FILE=/home/mahananta/ebii-tools/ebii-config/iot/token
EBII_IOT_URL=http://127.0.0.1:8080
EBII_MQTT_WS_URL=http://127.0.0.1:8081
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Catatan: `EBII_IOT_INTERNAL_TOKEN_FILE` berisi path absolut. Jika `~/ebii-tools` berada di lokasi lain, sesuaikan path dan pakai `EBII_TOOLS=/lokasi/lain ./dev.sh ...`.

## 4. Cara menjalankan

Satu terminal (backend + frontend sekaligus):

```bash
./dev.sh all
```

Dua terminal (backend dan frontend terpisah, log lebih mudah dibaca):

```bash
# Terminal 1
./dev.sh backend

# Terminal 2
./dev.sh frontend
```

Perintah lain:

| Perintah | Fungsi |
| --- | --- |
| `./dev.sh` | Sama dengan `./dev.sh all` |
| `./dev.sh all` | Backend di latar belakang + frontend di depan; Ctrl+C mematikan keduanya |
| `./dev.sh backend` | Backend Go saja |
| `./dev.sh frontend` | Frontend Next.js saja |
| `./dev.sh reset` | Hapus database lokal (dengan konfirmasi) |
| `./dev.sh help` | Bantuan |

Jalankan pertama kali dengan `chmod +x dev.sh` bila file tidak executable (seharusnya sudah executable).

`dev.sh` memeriksa prasyarat sebelum menjalankan service: Node/npm selalu, ditambah Go dan token untuk mode `all`/`backend`; bila ada yang kurang, pesan perbaikan akan ditampilkan.

## 5. URL & akun

- Aplikasi: `http://localhost:3000`
- Halaman login: `http://localhost:3000/login`
- Health backend (termasuk cek frontend): `http://127.0.0.1:8080/v1/health`

Akun seed (dibuat saat database pertama kali dibuat):

| Nomor HP | Password | Peran | Status |
| --- | --- | --- | --- |
| 081234560001 | `Admin123!` | admin | Aktif |
| 081234560002 | `Budi123!` | petambak | Aktif |
| 081234560003 | `Siti123!` | petambak | Aktif |
| 081234560004 | `Ahmad123!` | petambak | Aktif |
| 081234560005 | `Ratna123!` | petambak | Nonaktif |

`EBII_ADMIN_PASSWORD` dipakai saat baris akun admin pertama kali dibuat di database. Jika database sudah ada, mengubah password di `.env.local` tidak mengubah akun lama — jalankan `./dev.sh reset` untuk kembali ke default.

## 6. Data lokal

- Database SQLite default: `frontend/data/ebii.sqlite` (beserta `-wal`, `-shm`, `-journal` saat berjalan). File ini gitignored. `./dev.sh reset` mengikuti urutan prioritas Next.js saat mencari `EBII_DB_PATH`: env var yang di-export → `.env.development.local` → `.env.local` → `.env.development` → `.env` (path relatif dihitung dari `frontend/`). Reset **hanya menghapus database yang berada di dalam folder `frontend/`**; untuk database di lokasi lain, hapus manual dengan hati-hati.
- Hapus dan seed ulang data default:

  ```bash
  ./dev.sh reset
  ```

  Konfirmasi `y/N` akan diminta; semua pembacaan sensor, perangkat, pengguna, dan pengaturan lokal akan hilang.
- Backup: hentikan service terlebih dahulu (Ctrl+C), lalu salin file SQLite:

  ```bash
  cp frontend/data/ebii.sqlite ~/backup-ebii-$(date +%Y%m%d).sqlite
  ```

## 7. Simulasi telemetry perangkat

1. Login sebagai admin, buka menu **Perangkat & IoT**, daftarkan perangkat baru, lalu salin **password perangkat** yang ditampilkan (hanya muncul sekali).
2. Kirim pembacaan contoh melalui frontend (Next.js akan mem-proxy ke backend):

   ```bash
   curl -X POST http://localhost:3000/api/iot/telemetry \
     -H "Authorization: Bearer PASSWORD_PERANGKAT" \
     -H "Content-Type: application/json" \
     -d '{"deviceId":"DEVICE_ID","timestamp":"<ISO8601 UTC>","values":{"ph":7.2,"temperature":28.5}}'
   ```

Ganti `PASSWORD_PERANGKAT` dan `DEVICE_ID` dengan nilai perangkat Anda, dan `timestamp` dengan waktu UTC (mis. `2026-11-04T03:00:00Z`). Backend harus berjalan agar pembacaan tersimpan.

## 8. Troubleshooting

- **Port sudah dipakai.** Cek pemakaian port lalu hentikan proses yang bentrok:

  ```bash
  ss -ltnp | grep -E '3000|8080|8081|1883'
  ```

- **Backend menolak start: "Plain MQTT is restricted to loopback tests".** `EBII_TEST_PLAIN_MQTT=true` hanya boleh dengan `EBII_MQTT_ADDR` ber-host `127.0.0.1` atau `::1`. Jangan diekspos ke jaringan.
- **WhatsApp/Gemini otomatis nonaktif.** Di lokal variabel `EBII_WHATSAPP_AUTOMATION_ENABLED` tidak diset, jadi fitur otomasi tidak berjalan. Ini normal.
- **Database tidak ter-reset walau password diubah di `.env.local`.** Password seed dipakai saat baris akun admin pertama kali dibuat; pada database yang sudah ada, akun lama tidak berubah. Jalankan `./dev.sh reset` untuk menghapus lalu seed ulang (kembali ke default).
- **`/v1/health` belum hijau saat baru start.** Endpoint ini juga mengecek frontend (`/api/health`); tunggu beberapa detik hingga Next.js selesai kompilasi.
- **WSL2.** Project berada di `/mnt/d` (drvfs) sehingga I/O sedikit lebih lambat; cache Go sudah diarahkan ke home agar build lebih cepat. Aman untuk development.
- **Build pertama lambat.** Next.js dan Go mengunduh/kompilasi dependensi pada menjalankan pertama; selanjutnya lebih cepat.

## 9. Keamanan

- Jangan pernah memakai token, password, atau sertifikat produksi di lingkungan lokal.
- Token internal disimpan sebagai file dengan mode `0600` di `~/ebii-tools/ebii-config/iot/token`; jangan dibagikan.
- `.env.local` dan `frontend/data/*.sqlite*` sudah gitignored — jangan pernah di-commit.
- `EBII_TEST_PLAIN_MQTT` hanya untuk loopback; jangan aktifkan di server yang terpapar jaringan publik.
- Password perangkat hasil pendaftaran hanya ditampilkan sekali; simpan di tempat aman.
