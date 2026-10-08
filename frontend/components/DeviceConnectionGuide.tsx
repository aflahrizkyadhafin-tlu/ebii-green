"use client";

import { Text } from "./PreferencesProvider";

const codeStyle = "mt-3 overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs leading-relaxed text-teal-100";

/** Protocol examples only: this guide never sends telemetry or operates a relay. */
export default function DeviceConnectionGuide({ deviceId = "DEVICE_ID" }: { deviceId?: string }) {
  const topic = `ebii/v1/devices/${deviceId}`;
  const payload = JSON.stringify({ deviceId, timestamp: "2026-10-08T03:00:00.000Z", values: {
    signalDbm: -65, temperature: 28.5, ph: 7.4, ammonia: 0.12, nitrate: 15, nitrite: 0.08,
  } }, null, 2);
  const sectionStyle = "rounded-xl border border-slate-200 p-4";
  return (
    <section data-testid="device-connection-guide" className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold text-slate-900"><Text>Panduan koneksi alat ke EBII</Text></h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-600"><Text>Pilih MQTT TLS untuk pengiriman realtime atau HTTPS untuk integrasi HTTP. Keduanya memakai database yang sama dan API key khusus perangkat, bukan password akun.</Text></p>
      <p className="mt-2 break-all text-xs text-slate-500">Device ID: <code>{deviceId}</code></p>
      <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600">
        <details className={sectionStyle} open>
          <summary className="cursor-pointer font-semibold text-slate-900"><Text>1. Registrasi dan persiapan perangkat</Text></summary>
          <p className="mt-3"><Text>Admin membuka Lanjutan → Perangkat & IoT, memilih tambak, lalu mendaftarkan Sensor air untuk gateway kualitas air atau Mini Aerator + meter untuk meter listrik. Aktifkan perangkat dan simpan Device ID serta API key yang hanya ditampilkan sekali. Petambak hanya mengakses tambak yang ditugaskan; registrasi dan rotasi key dilakukan Admin.</Text></p>
          <p className="mt-2"><Text>Simpan key pada konfigurasi firmware secara aman. Sinkronkan jam melalui NTP, gunakan waktu ukur ISO 8601 UTC, dan sesuaikan batas stale/offline dengan interval kiriman. Rotasi key mencabut key lama; perangkat nonaktif tidak dapat mengirim data. Jangan memasukkan key ke URL, repository, atau log publik.</Text></p>
        </details>
        <details className={sectionStyle}>
          <summary className="cursor-pointer font-semibold text-slate-900"><Text>2. Parameter dan contoh payload</Text></summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead><tr className="border-b border-slate-200"><th className="py-2"><Text>Parameter</Text></th><th>JSON key</th><th><Text>Satuan</Text></th></tr></thead>
              <tbody>{[["Signal", "signalDbm", "dBm (-200–0)"], ["Temp", "temperature", "°C"], ["pH", "ph", "tanpa satuan"], ["Ammonia", "ammonia", "mg/L"], ["Nitrate", "nitrate", "mg/L"], ["Nitrite", "nitrite", "mg/L"]].map(([label, key, unit]) => <tr key={key} className="border-b border-slate-100"><td className="py-2">{label}</td><td><code>{key}</code></td><td><Text>{unit}</Text></td></tr>)}</tbody>
            </table>
          </div>
          <pre className={codeStyle}>{payload}</pre>
          <p className="mt-3"><Text>Angka dan waktu di atas hanya ilustrasi, bukan data produksi. Ganti dengan hasil ukur dan waktu asli. Kirim angka JSON, bukan string; sedikitnya satu parameter terukur wajib tersedia. Parameter yang belum diukur dihilangkan, bukan diisi nol. Status kualitas air dihitung sistem dari data, kesegaran, dan batas tambak; jangan mengirimnya sebagai sensor atau menyamakannya dengan status brush.</Text></p>
          <p className="mt-2"><Text>Ammonia, Nitrate, dan Nitrite memakai mg/L sesuai identitas kimia dan kalibrasi alat. Jangan otomatis menyamakan TAN dengan NH3 atau mengonversi Signal persen menjadi dBm.</Text></p>
          <pre className={codeStyle}>{`Meter aerator: "values": {"voltage": 220, "current": 0.12, "power": 22, "energy": 1.25}, "running": true\nBatch: {"deviceId": "${deviceId}", "readings": [{"timestamp": "WAKTU_UKUR_UTC", "values": {"temperature": 28.5}}]}`}</pre>
          <p className="mt-2"><Text>Meter aerator harus mengirim power (W) atau energy (kWh kumulatif); voltage dalam V dan current dalam A. running adalah kondisi terukur, bukan perintah kendali. Konsumsi listrik memerlukan selisih dua meter kumulatif dari perangkat yang sama. Maksimum 100 pembacaan per batch dan 100 KB per payload.</Text></p>
        </details>
        <details className={sectionStyle}>
          <summary className="cursor-pointer font-semibold text-slate-900"><Text>3. Koneksi HTTPS / HTTP</Text></summary>
          <pre className={codeStyle}>{`POST https://ebii.sivia.id/api/iot/telemetry\nAuthorization: Bearer API_KEY_PERANGKAT\nContent-Type: application/json\n\n${payload}`}</pre>
          <p className="mt-3"><Text>Gunakan TLS dengan verifikasi sertifikat HTTPS. Respons sukses berisi accepted, inserted, dan duplicates; simpan paket lokal sampai penyimpanan dikonfirmasi. Endpoint lama /api/telemetry tetap tersedia, tetapi tidak menerbitkan event realtime Go dan bergantung pada polling dashboard.</Text></p>
        </details>
        <details className={sectionStyle}>
          <summary className="cursor-pointer font-semibold text-slate-900"><Text>4. Koneksi MQTT realtime</Text></summary>
          <pre className={codeStyle}>{`Host: 202.141.15.3\nPort: 8883 (TLS)\nProtocol: MQTT 3.1.1 / MQTT 5\nClient ID: ${deviceId}\nUsername: ${deviceId}\nPassword: API_KEY_PERANGKAT\nQoS: 1\nRetain: false\nPublish: ${topic}/telemetry\nSubscribe: ${topic}/telemetry/ack`}</pre>
          <a href="/api/iot/certificate" className="mt-3 inline-block font-semibold text-teal-700"><Text>Unduh CA MQTT EBII →</Text></a>
          <p className="mt-2"><Text>Pasang CA EBII pada trust store firmware dan verifikasi sertifikat untuk 202.141.15.3. Hubungkan langsung ke IP server; domain web berada di proxy berbeda. Jangan menonaktifkan verifikasi TLS. Topic harus sesuai Device ID; wildcard, topic perangkat lain, retained publish, dan Last Will tidak didukung.</Text></p>
          <p className="mt-2"><Text>Payload sama seperti HTTPS. Device ID pada payload MQTT boleh dihilangkan karena berasal dari identitas koneksi; jika disertakan harus cocok. PUBACK hanya konfirmasi transport. Tunggu application ACK dengan accepted=true sebelum menghapus buffer. Ulang paket belum terkonfirmasi memakai timestamp yang sama; duplikat tidak menambah pembacaan. Untuk batch, gunakan satu kiriman belum terkonfirmasi agar ACK tidak tertukar.</Text></p>
        </details>
        <details className={sectionStyle}>
          <summary className="cursor-pointer font-semibold text-slate-900"><Text>5. Brush ON/OFF dan pengaman firmware</Text></summary>
          <p className="mt-3"><Text>Kontrol brush nonaktif secara bawaan. Admin mengaktifkan kemampuan brush hanya setelah firmware siap; tindakan tersebut tidak menyalakan relay. Relay harus OFF saat boot dan otomatis OFF secara lokal setelah durasi ON, termasuk ketika jaringan putus. Jangan mengandalkan server sebagai satu-satunya pengaman.</Text></p>
          <pre className={codeStyle}>{`Subscribe command: ${topic}/brush/command\nPublish state: ${topic}/brush/state\nPublish command ACK: ${topic}/brush/ack\nSubscribe report ACK: ${topic}/brush/report-ack\n\nState: {"state":"OFF","timestamp":"WAKTU_UKUR_UTC"}\nCommand ACK: {"commandId":"ID_PERINTAH","success":true,"state":"ON","timestamp":"WAKTU_UKUR_UTC"}`}</pre>
          <p className="mt-3"><Text>Perintah memuat id, sequence, desired, durationSeconds, createdAt, expiresAt, deviceId, dan pondId. ON dibatasi 1–60 detik; perintah berlaku 30 detik. Periksa identitas, waktu, kedaluwarsa, dan sequence. Simpan sequence terakhir secara persisten; abaikan ID ganda dan ON lama, terutama setelah OFF atau reconnect. Kirim ACK sesudah tindakan diterapkan; jika gagal gunakan success=false dan kondisi aktual.</Text></p>
          <p className="mt-2"><Text>Laporkan state paling lambat setiap 30 detik. Tanpa laporan segar lebih dari 60 detik, dashboard menampilkan UNKNOWN dan menolak ON. Application report ACK mengonfirmasi penyimpanan laporan, bukan pemeriksaan mekanis motor. Kontrol di dashboard memakai sesi akun; perangkat tidak memakai cookie Admin.</Text></p>
          <pre className={codeStyle}>{`HTTP fallback (Authorization: Bearer API_KEY_PERANGKAT):\nGET https://ebii.sivia.id/api/iot/commands?deviceId=${encodeURIComponent(deviceId)}\nPOST https://ebii.sivia.id/api/iot/brush\n\nState: {"deviceId":"${deviceId}","state":"OFF","timestamp":"WAKTU_UKUR_UTC","acknowledgement":false}\nACK: {"deviceId":"${deviceId}","state":"ON","timestamp":"WAKTU_UKUR_UTC","acknowledgement":true,"commandId":"ID_PERINTAH","success":true}`}</pre>
        </details>
        <details className={sectionStyle}>
          <summary className="cursor-pointer font-semibold text-slate-900"><Text>6. Verifikasi dan pemecahan masalah</Text></summary>
          <p className="mt-3"><Text>Periksa waktu ukur dan diterima pada Perangkat & IoT, lalu buka Monitoring Sensor pada tambak yang sama. Pengiriman baru melalui Go memicu refresh realtime; polling 15 detik menjadi cadangan. Paket terlambat disimpan sebagai riwayat, bukan bukti kondisi terkini. Sesuaikan threshold sebelum mengartikan Status.</Text></p>
          <p className="mt-2"><Text>401/403: periksa Device ID, key, aktivasi, dan topic. 400: periksa angka, satuan, waktu, dan ukuran batch. 503 atau jaringan putus: simpan buffer dan coba lagi. Waktu lebih dari 2 menit ke depan atau lebih lama dari 366 hari ditolak. duplicates berarti paket dengan waktu yang sama sudah tersimpan. Status stale/offline memerlukan pemeriksaan koneksi dan interval, bukan penggantian data dengan angka simulasi.</Text></p>
        </details>
      </div>
    </section>
  );
}
