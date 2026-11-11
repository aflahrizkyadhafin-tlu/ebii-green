"use client";

import { Text } from "./PreferencesProvider";
import { TELEMETRY_METRICS, METRICS } from "@/lib/operations-types";
import DataTable from "./DataTable";

const codeStyle = "mt-3 overflow-x-auto rounded-lg bg-slate-950 p-4 font-[inherit] text-sm leading-relaxed text-teal-100";

function JsonExample({ value }: { value: object }) {
  return <div className="mt-3 min-w-0 overflow-hidden rounded-xl border border-slate-200">
    <div className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-teal-700">JSON · UTF-8</div>
    <pre data-testid="json-example" className="overflow-x-auto bg-white p-4 font-[inherit] text-sm leading-6 text-slate-800"><code>{JSON.stringify(value, null, 2).split("\n").map((line, i) => <span key={i}>{line.split(/("(?:[^"\\]|\\.)*"\s*:)/g).map((part, j) => <span key={j} className={part.endsWith(":") ? "font-bold text-teal-700" : undefined}>{part}</span>)}{"\n"}</span>)}</code></pre>
  </div>;
}

/** Examples only: viewing this guide never sends data or operates a relay. */
export default function DeviceConnectionGuide({ deviceId = "DEVICE_ID", clientId = deviceId, username = clientId,
  pondId = "KOLAM_TAMBAK_TUJUAN", deviceName, staleAfterSeconds = 120, offlineAfterSeconds = 600, brushEnabled = false,
}: { deviceId?: string; clientId?: string; username?: string; pondId?: string; deviceName?: string;
  staleAfterSeconds?: number; offlineAfterSeconds?: number; brushEnabled?: boolean }) {
  const topic = `ebii/v1/devices/${deviceId}`;
  const payload = { deviceId, timestamp: "2026-10-10T00:00:00.000Z", values: {
    signalDbm: -65, temperature: 28.5, ph: 7.4, ammonia: 0.12, nitrate: 15, nitrite: 0.08,
    do: 6.2, salinity: 15, voltage: 220, current: 0.5, power: 99, energy: 125.5, powerFactor: 0.9, frequently: 50,
  } };
  const sectionStyle = "rounded-lg border border-slate-200 p-4";
  return (
    <section data-testid="device-connection-guide" style={{ fontFamily: '"Times New Roman", Times, serif' }} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm [&_code]:font-[inherit]">
      <div data-testid="device-guide-cover" className="border-b border-slate-200 pb-5 text-center">
        <h2 className="text-lg font-bold text-slate-900"><Text>Panduan koneksi alat ke EBII</Text></h2>
        {deviceName && <p className="mt-2 break-words text-sm font-semibold text-slate-700">{deviceName}</p>}
        <p className="mt-2 text-sm text-slate-600"><Text>HTTPS atau MQTT melalui WSS. Interval pengiriman 30 detik.</Text></p>
        <p className="mt-2 break-all text-sm text-slate-500">Device ID: <code>{deviceId}</code></p>
        <p className="mt-1 break-all text-sm text-slate-500"><Text>Client ID / Username MQTT</Text>: <code>{clientId}</code></p>
        {username !== clientId && <p className="mt-1 break-all text-sm text-slate-500"><Text>Username MQTT</Text>: <code>{username}</code></p>}
      </div>
      <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600">
        <details className={sectionStyle} open>
          <summary className="cursor-pointer font-semibold text-slate-900"><Text>1. Registrasi dan persiapan perangkat</Text></summary>
          <p className="mt-3"><Text>Admin: Lanjutan → Perangkat & IoT → pilih kolam/tambak → Daftarkan perangkat. Isi Device ID, satu field Client ID / Username MQTT, dan password perangkat pada modal. Kosongkan identitas/password untuk dibuat otomatis. Simpan kredensial pada logger, bukan URL atau log.</Text></p>
          <p className="mt-2"><Text>Ikon pensil membuka modal edit; Device ID tetap terkunci. Password kosong saat edit mempertahankan kredensial lama. Ikon kunci membuka modal ganti password; isi password baru atau kosongkan untuk membuat password acak. Setelah disimpan, perbarui konfigurasi logger.</Text></p>
          <p className="mt-2"><Text>Password perangkat tersimpan pada konfigurasi logger atau dokumen kredensial privat. Password hanya ditampilkan saat dibuat atau diganti.</Text></p>
          <pre className={codeStyle}>{`Interval: 30 detik (30000 ms)\nWaktu ukur: ISO 8601 UTC, jam sinkron NTP\nStale / offline: ${staleAfterSeconds} / ${offlineAfterSeconds} detik\nSatu koneksi MQTT per Client ID`}</pre>
          <p className="mt-2"><Text>Kontrol brush</Text>: <Text>{brushEnabled ? "Aktif" : "Nonaktif"}</Text></p>
        </details>
        <details className={sectionStyle}>
          <summary className="cursor-pointer font-semibold text-slate-900"><Text>2. Parameter dan contoh payload</Text></summary>
          <div className="mt-3 overflow-x-auto">
            <DataTable head={["Parameter", "JSON key", "Satuan"]} rows={TELEMETRY_METRICS.map((key) => [<Text key="label">{METRICS[key].label}</Text>, <code key="key">{key}</code>, <Text key="unit">{METRICS[key].unit || "tanpa satuan"}</Text>])} />
          </div>
          <JsonExample value={payload} />
          <p className="mt-3"><Text>Isi angka dan timestamp dengan hasil pembacaan terbaru. Nilai berupa angka JSON; parameter gagal terbaca dihilangkan. Minimal satu nilai valid. Status dihitung sistem, bukan dikirim sebagai sensor.</Text></p>
          <p className="mt-2"><Text>Signal memakai RSSI dBm. Konversi nitrogen pada dashboard memakai nitrate sebagai NO₃ dan nitrite sebagai NO₂. Jenis ammonia dikonfigurasi melalui Atur nitrogen pada perangkat. Kiriman asli disimpan bersama nilai aplikasi dan penanda nilai sementara.</Text></p>
          <p className="mt-2"><Text>DO dalam mg/L; salinitas dalam ppt. Jangan mengirim persen, mS/cm, atau PSU tanpa konversi alat yang sesuai. Energy meter: voltage (V), current (A), power (W), energy (kWh kumulatif), powerFactor (0–1).</Text></p>
          <p className="mt-2"><Text>Frekuensi listrik memakai key frequently di dalam values, dalam Hz (0–1000). Field ini opsional; contoh 50 adalah angka JSON, bukan teks atau interval pengiriman.</Text></p>
          <p className="mt-2"><Text>Gateway gabungan dapat mengirim sensor air dan meter dalam satu payload dengan Device ID yang sama. Meter terpisah memakai Device ID sendiri. Jenis aerator wajib power atau energy. Jangan menghitung meter induk dan submeter untuk beban yang sama.</Text></p>
          <p className="mt-2"><Text>Konsumsi kWh = meter akhir − meter awal dari perangkat yang sama. Interval reset dilewati. Minimal dua pembacaan diperlukan; data manual tidak dihitung sebagai konsumsi meter IoT.</Text></p>
        </details>
        <details className={sectionStyle}>
          <summary className="cursor-pointer font-semibold text-slate-900"><Text>3. Koneksi HTTPS / HTTP</Text></summary>
          <pre className={codeStyle}>{"POST https://ebii.sivia.web.id/api/iot/telemetry\nAuthorization: Bearer API_KEY_PERANGKAT\nContent-Type: application/json"}</pre>
          <p className="mt-3"><Text>Body memakai JSON pada bagian 2. Contoh respons berhasil:</Text></p>
          <JsonExample value={{ accepted: true, inserted: 1, duplicates: 0 }} />
          <p className="mt-2"><Text>Retry frame yang sama: inserted=0, duplicates=1, accepted=true.</Text></p>
          <p className="mt-3"><Text>Verifikasi sertifikat HTTPS. Hapus buffer hanya setelah HTTP 2xx, accepted=true, dan inserted+duplicates=1. Jika gagal, retry frame dan timestamp yang sama.</Text></p>
        </details>
        <details className={sectionStyle}>
          <summary className="cursor-pointer font-semibold text-slate-900"><Text>4. Koneksi MQTT realtime</Text></summary>
          <pre className={codeStyle}>{`URL: wss://ebii.sivia.web.id/mqtt\nHost: ebii.sivia.web.id\nPort: 443 (WSS)\nPath: /mqtt\nSubprotocol: mqtt\nProtocol: MQTT 3.1.1 / MQTT 5\nClient ID: ${clientId}\nUsername: ${username}\nPassword: PASSWORD_PERANGKAT (API_KEY_PERANGKAT)\nQoS: 1; Retain: false; Last Will: off\nPublish: ${topic}/telemetry\nSubscribe: ${topic}/telemetry/ack`}</pre>
          <p className="mt-3"><Text>Gunakan Client ID dan username MQTT sesuai registrasi. Keduanya diisi dari satu field pada modal perangkat. Topik dan payload memakai Device ID. Password perangkat yang sama digunakan sebagai Bearer token HTTPS. Membuka panduan tidak mengubah kredensial.</Text></p>
          <p className="mt-3"><Text>Gunakan client MQTT yang mendukung WSS dan CA publik HTTPS untuk ebii.sivia.web.id. Jika logger hanya mendukung MQTT TCP, gunakan HTTPS. Jangan menonaktifkan TLS.</Text></p>
          <p className="mt-2"><Text>Payload sama seperti HTTPS, termasuk deviceId. Subscribe ACK sebelum publish dan setelah reconnect. PUBACK bukan bukti penyimpanan. Tunggu accepted=true, httpStatus 2xx, timestamp cocok, dan inserted+duplicates=1; baru hapus buffer.</Text></p>
          <JsonExample value={{ accepted: true, httpStatus: 200, inserted: 1, duplicates: 0, pondId, timestamp: payload.timestamp }} />
        </details>
        <details className={sectionStyle}>
          <summary className="cursor-pointer font-semibold text-slate-900"><Text>5. Brush ON/OFF dan pengaman firmware</Text></summary>
          <pre className={codeStyle}>{`Subscribe command: ${topic}/brush/command\nPublish state: ${topic}/brush/state\nPublish command ACK: ${topic}/brush/ack\nSubscribe report ACK: ${topic}/brush/report-ack`}</pre>
          <p className="mt-3 font-semibold">MQTT state</p>
          <JsonExample value={{ deviceId, state: "OFF", timestamp: "WAKTU_UKUR_UTC" }} />
          <p className="mt-3 font-semibold">MQTT command ACK</p>
          <JsonExample value={{ deviceId, commandId: "ID_PERINTAH", success: true, state: "ON", timestamp: "WAKTU_UKUR_UTC" }} />
          <pre className={codeStyle}>{`HTTP (Bearer API key):\nGET https://ebii.sivia.web.id/api/iot/commands?deviceId=${encodeURIComponent(deviceId)}\nPOST https://ebii.sivia.web.id/api/iot/brush`}</pre>
          <p className="mt-3 font-semibold">HTTP state</p>
          <JsonExample value={{ deviceId, state: "OFF", timestamp: "WAKTU_UKUR_UTC", acknowledgement: false }} />
          <p className="mt-3 font-semibold">HTTP command ACK</p>
          <JsonExample value={{ deviceId, state: "ON", timestamp: "WAKTU_UKUR_UTC", acknowledgement: true, commandId: "ID_PERINTAH", success: true }} />
          <p className="mt-3"><Text>Brush nonaktif secara default. Relay OFF saat boot dan otomatis OFF lokal setelah durasi ON, juga saat jaringan putus. ON 1–60 detik; perintah kedaluwarsa setelah 30 detik.</Text></p>
          <p className="mt-2"><Text>Periksa deviceId, waktu, expiresAt, dan sequence. Simpan sequence terakhir; abaikan ID ganda, urutan lama, dan ON yang digantikan OFF. ACK setelah tindakan diterapkan; jika gagal, success=false dan state aktual.</Text></p>
          <p className="mt-2"><Text>Laporkan state setiap 30 detik. Jika laporan terakhir lebih lama dari 60 detik, status menjadi UNKNOWN dan perintah ON ditolak. Gunakan menu brush hanya saat kontrol brush perangkat diaktifkan.</Text></p>
        </details>
        <details className={sectionStyle}>
          <summary className="cursor-pointer font-semibold text-slate-900"><Text>6. Verifikasi dan pemecahan masalah</Text></summary>
          <p className="mt-3"><Text>Kirim tiga pengukuran nyata di T+0/30/60 detik; periksa ACK dan Monitoring Sensor pada kolam/tambak yang sama. Ulang satu frame: duplicates=1 tanpa tambahan riwayat. Simpan buffer persisten; satu frame menunggu ACK.</Text></p>
          <pre className={codeStyle}>{"400: JSON, angka, timestamp atau deviceId tidak valid\n401: Device ID/API key salah; 409: perangkat nonaktif\n413: body >100000 byte; maksimum 100 frame per batch\n5xx/timeout: simpan buffer, retry bertahap dengan waktu asli\nWaktu: maksimum +2 menit; riwayat maksimum 366 hari\nRetensi: 50000 pembacaan global; siapkan ekspor/backup"}</pre>
          <p className="mt-2"><Text>Data terlambat masuk riwayat, bukan kondisi terkini. Realtime dashboard memakai MQTT WSS dengan sesi baca-saja, bukan password alat. Saat realtime dimatikan atau MQTT terputus, dashboard mengambil database lewat HTTPS setiap 30 detik. Interval kirim alat tetap diatur pada logger.</Text></p>
        </details>
      </div>
    </section>
  );
}
