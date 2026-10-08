"use client";

import { Text } from "./PreferencesProvider";

const codeStyle = "mt-3 overflow-x-auto rounded-lg bg-slate-950 p-4 font-[inherit] text-sm leading-relaxed text-teal-100";

/** Examples only: viewing this guide never sends data or operates a relay. */
export default function DeviceConnectionGuide({ deviceId = "DEVICE_ID" }: { deviceId?: string }) {
  const topic = `ebii/v1/devices/${deviceId}`;
  const payload = JSON.stringify({ deviceId, timestamp: "2026-10-09T00:00:00.000Z", values: {
    signalDbm: -65, temperature: 28.5, ph: 7.4, ammonia: 0.12, nitrate: 15, nitrite: 0.08,
  } }, null, 2);
  const sectionStyle = "rounded-lg border border-slate-200 p-4";
  return (
    <section data-testid="device-connection-guide" style={{ fontFamily: '"Times New Roman", Times, serif' }} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm [&_code]:font-[inherit]">
      <h2 className="text-lg font-bold text-slate-900"><Text>Panduan koneksi alat ke EBII</Text></h2>
      <p className="mt-2 text-sm text-slate-600"><Text>HTTPS atau MQTT melalui WSS. Interval 30 detik; Device ID dan API key perangkat tetap digunakan.</Text></p>
      <p className="mt-2 break-all text-sm text-slate-500">Device ID: <code>{deviceId}</code></p>
      <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600">
        <details className={sectionStyle} open>
          <summary className="cursor-pointer font-semibold text-slate-900"><Text>1. Registrasi dan persiapan perangkat</Text></summary>
          <p className="mt-3"><Text>Admin: Lanjutan → Perangkat & IoT → pilih tambak → Sensor air → aktifkan → simpan Device ID dan API key. Simpan key di konfigurasi logger, bukan URL atau log.</Text></p>
          <pre className={codeStyle}>{"Interval: 30 detik (30000 ms)\nWaktu ukur: ISO 8601 UTC, jam sinkron NTP\nStale / offline: 120 / 600 detik (default)\nSatu koneksi MQTT per Device ID"}</pre>
        </details>
        <details className={sectionStyle}>
          <summary className="cursor-pointer font-semibold text-slate-900"><Text>2. Parameter dan contoh payload</Text></summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b border-slate-200"><th className="py-2"><Text>Parameter</Text></th><th>JSON key</th><th><Text>Satuan</Text></th></tr></thead>
              <tbody>{[["Signal", "signalDbm", "dBm"], ["Temp", "temperature", "°C"], ["pH", "ph", "tanpa satuan"], ["Ammonia", "ammonia", "mg/L"], ["Nitrate", "nitrate", "mg/L"], ["Nitrite", "nitrite", "mg/L"]].map(([label, key, unit]) => <tr key={key} className="border-b border-slate-100"><td className="py-2">{label}</td><td><code>{key}</code></td><td><Text>{unit}</Text></td></tr>)}</tbody>
            </table>
          </div>
          <pre className={codeStyle}>{payload}</pre>
          <p className="mt-3"><Text>Contoh ilustrasi: ganti angka dan timestamp dengan hasil ukur asli. Nilai berupa angka JSON; parameter gagal terbaca dihilangkan. Minimal satu nilai valid. Status dihitung sistem, bukan dikirim sebagai sensor.</Text></p>
          <p className="mt-2"><Text>Signal memakai RSSI dBm. Bentuk kimia Ammonia/Nitrate/Nitrite mengikuti alat; tidak ada konversi TAN/NH3 atau NO3-N/NO3 otomatis.</Text></p>
          <pre className={codeStyle}>{"Meter aerator (opsional): values.power = W; values.energy = kWh kumulatif.\nGunakan perangkat jenis aerator; wajib power atau energy.\nKonsumsi energi = selisih dua meter kumulatif dari perangkat yang sama."}</pre>
        </details>
        <details className={sectionStyle}>
          <summary className="cursor-pointer font-semibold text-slate-900"><Text>3. Koneksi HTTPS / HTTP</Text></summary>
          <pre className={codeStyle}>{`POST https://ebii.sivia.id/api/iot/telemetry\nAuthorization: Bearer API_KEY_PERANGKAT\nContent-Type: application/json\n\n${payload}\n\nRespons baru: {"accepted":true,"inserted":1,"duplicates":0}\nRetry sama: {"accepted":true,"inserted":0,"duplicates":1}`}</pre>
          <p className="mt-3"><Text>Verifikasi sertifikat HTTPS. Hapus buffer hanya setelah HTTP 2xx, accepted=true, dan inserted+duplicates=1. Jika gagal, retry frame dan timestamp yang sama.</Text></p>
        </details>
        <details className={sectionStyle}>
          <summary className="cursor-pointer font-semibold text-slate-900"><Text>4. Koneksi MQTT realtime</Text></summary>
          <pre className={codeStyle}>{`URL: wss://ebii.sivia.id/mqtt\nHost: ebii.sivia.id\nPort: 443 (WSS)\nPath: /mqtt\nSubprotocol: mqtt\nProtocol: MQTT 3.1.1 / MQTT 5\nClient ID: ${deviceId}\nUsername: ${deviceId}\nPassword: API_KEY_PERANGKAT\nQoS: 1; Retain: false; Last Will: off\nPublish: ${topic}/telemetry\nSubscribe: ${topic}/telemetry/ack`}</pre>
          <p className="mt-3"><Text>Gunakan client MQTT yang mendukung WSS dan CA publik HTTPS untuk ebii.sivia.id. Jika logger hanya mendukung MQTT TCP, gunakan HTTPS. Jangan menonaktifkan TLS.</Text></p>
          <p className="mt-2"><Text>Payload sama seperti HTTPS, termasuk deviceId. Subscribe ACK sebelum publish dan setelah reconnect. PUBACK bukan bukti penyimpanan. Tunggu accepted=true, httpStatus 2xx, timestamp cocok, dan inserted+duplicates=1; baru hapus buffer.</Text></p>
        </details>
        <details className={sectionStyle}>
          <summary className="cursor-pointer font-semibold text-slate-900"><Text>5. Brush ON/OFF dan pengaman firmware</Text></summary>
          <pre className={codeStyle}>{`Subscribe command: ${topic}/brush/command\nPublish state: ${topic}/brush/state\nPublish command ACK: ${topic}/brush/ack\nSubscribe report ACK: ${topic}/brush/report-ack\n\nMQTT state: {"deviceId":"${deviceId}","state":"OFF","timestamp":"WAKTU_UKUR_UTC"}\nMQTT ACK: {"deviceId":"${deviceId}","commandId":"ID_PERINTAH","success":true,"state":"ON","timestamp":"WAKTU_UKUR_UTC"}\n\nHTTP (Bearer API key):\nGET https://ebii.sivia.id/api/iot/commands?deviceId=${encodeURIComponent(deviceId)}\nPOST https://ebii.sivia.id/api/iot/brush\nState: {"deviceId":"${deviceId}","state":"OFF","timestamp":"WAKTU_UKUR_UTC","acknowledgement":false}\nACK: {"deviceId":"${deviceId}","state":"ON","timestamp":"WAKTU_UKUR_UTC","acknowledgement":true,"commandId":"ID_PERINTAH","success":true}`}</pre>
          <p className="mt-3"><Text>Brush nonaktif secara default. Relay OFF saat boot dan otomatis OFF lokal setelah durasi ON, juga saat jaringan putus. ON 1–60 detik; perintah kedaluwarsa setelah 30 detik.</Text></p>
          <p className="mt-2"><Text>Periksa deviceId, waktu, expiresAt, dan sequence. Simpan sequence terakhir; abaikan ID ganda, urutan lama, dan ON yang digantikan OFF. ACK setelah tindakan diterapkan; jika gagal, success=false dan state aktual.</Text></p>
          <p className="mt-2"><Text>Laporkan state tiap 30 detik. Laporan lebih lama dari 60 detik: UNKNOWN, ON ditolak. ACK laporan bukan verifikasi mekanis motor. Jangan mengaktifkan brush hanya untuk menguji sensor.</Text></p>
        </details>
        <details className={sectionStyle}>
          <summary className="cursor-pointer font-semibold text-slate-900"><Text>6. Verifikasi dan pemecahan masalah</Text></summary>
          <p className="mt-3"><Text>Kirim tiga pengukuran nyata di T+0/30/60 detik; periksa ACK dan Monitoring Sensor pada tambak yang sama. Ulang satu frame: duplicates=1 tanpa tambahan riwayat. Simpan buffer persisten; satu frame menunggu ACK.</Text></p>
          <pre className={codeStyle}>{"400: JSON, angka, timestamp atau deviceId tidak valid\n401: Device ID/API key salah; 409: perangkat nonaktif\n413: body >100000 byte; maksimum 100 frame per batch\n5xx/timeout: simpan buffer, retry bertahap dengan waktu asli\nWaktu: maksimum +2 menit; riwayat maksimum 366 hari\nRetensi: 50000 pembacaan global; siapkan ekspor/backup"}</pre>
          <p className="mt-2"><Text>Data terlambat masuk riwayat, bukan kondisi terkini. Status mengikuti threshold dan kesegaran. Polling web 15 detik bukan interval alat. Jangan mengisi sensor gagal dengan angka simulasi.</Text></p>
        </details>
      </div>
    </section>
  );
}
