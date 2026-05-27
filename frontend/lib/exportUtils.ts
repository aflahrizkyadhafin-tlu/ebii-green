export interface ExportRow {
  time: string;
  value: number;
  status: "Normal" | "Warning" | "Danger";
}

export interface ExportSensorData {
  label: string;
  unit: string;
  thresholds: { normal: string; warning: string; danger: string };
  stats: { min: number; max: number; avg: number; current: number };
  rows: ExportRow[];
}

function fmt(n: number, dp = 2): string {
  return n.toFixed(dp);
}

// ── CSV ────────────────────────────────────────────────────────────────────
export function exportCSV(
  data: ExportSensorData,
  pondName: string,
  rangeLabel: string,
): void {
  const unit = data.unit || "-";
  const lines: string[] = [
    `"EBII Green System - Laporan Sensor"`,
    `"Tambak","${pondName}"`,
    `"Rentang","${rangeLabel}"`,
    `"Sensor","${data.label}"`,
    ``,
    `"Statistik"`,
    `"Minimum","${fmt(data.stats.min)} ${unit}"`,
    `"Maksimum","${fmt(data.stats.max)} ${unit}"`,
    `"Rata-rata","${fmt(data.stats.avg)} ${unit}"`,
    `"Terkini","${fmt(data.stats.current)} ${unit}"`,
    ``,
    `"Waktu","Nilai (${unit})","Status"`,
    ...data.rows.map((r) => `"${r.time}",${fmt(r.value)},"${r.status}"`),
  ];
  const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ebii_${data.label.replace(/[^a-zA-Z0-9]/g, "_")}_${pondName.replace(/\s+/g, "_")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Excel ──────────────────────────────────────────────────────────────────
export async function exportExcel(
  sensors: ExportSensorData[],
  pondName: string,
  rangeLabel: string,
): Promise<void> {
  // xlsx exports all utilities as named exports in ESM context
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();

  for (const s of sensors) {
    const unit = s.unit || "-";
    const wsData: (string | number)[][] = [
      ["EBII Green System - Laporan Sensor"],
      ["Tambak", pondName],
      ["Rentang", rangeLabel],
      ["Sensor", s.label],
      [],
      ["Statistik"],
      ["Minimum",   Number(fmt(s.stats.min)),     unit],
      ["Maksimum",  Number(fmt(s.stats.max)),     unit],
      ["Rata-rata", Number(fmt(s.stats.avg)),     unit],
      ["Terkini",   Number(fmt(s.stats.current)), unit],
      [],
      ["Waktu", `Nilai (${unit})`, "Status"],
      ...s.rows.map((r) => [r.time, Number(fmt(r.value)), r.status]),
    ];
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    ws["!cols"] = [{ wch: 24 }, { wch: 14 }, { wch: 10 }];
    XLSX.utils.book_append_sheet(wb, ws, s.label.slice(0, 31));
  }

  XLSX.writeFile(
    wb,
    `ebii_monitoring_${pondName.replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}.xlsx`,
  );
}

// ── PDF ────────────────────────────────────────────────────────────────────
// jsPDF v4: named export { jsPDF }
// jspdf-autotable v5: standalone autoTable(doc, options) function
export async function exportPDF(
  sensors: ExportSensorData[],
  pondName: string,
  rangeLabel: string,
): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const { autoTable } = await import("jspdf-autotable");

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const teal: [number, number, number] = [13, 148, 136];
  const tealLight: [number, number, number] = [20, 184, 166];
  const rowAlt: [number, number, number] = [240, 253, 250];
  const red: [number, number, number] = [220, 38, 38];
  const amber: [number, number, number] = [217, 119, 6];
  const green: [number, number, number] = [5, 150, 105];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function lastY(): number { return (doc as any).lastAutoTable.finalY; }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function statusColor(v: string): [number, number, number] {
    return v === "Danger" ? red : v === "Warning" ? amber : green;
  }

  // ── Cover header ──────────────────────────────────────────────────────
  doc.setFillColor(...teal);
  doc.rect(0, 0, pageW, 44, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  doc.text("EBII Green System", margin, 19);
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text("Laporan Monitoring Kualitas Air Tambak", margin, 28);
  doc.setFontSize(8.5);
  doc.text(
    `Tambak: ${pondName}   |   Rentang: ${rangeLabel}   |   ${new Date().toLocaleDateString("id-ID", { dateStyle: "long" })}`,
    margin, 38,
  );

  doc.setTextColor(40, 40, 40);
  let y = 52;

  // ── Summary table ──────────────────────────────────────────────────────
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("Ringkasan Semua Sensor", margin, y);
  y += 3;

  autoTable(doc, {
    head: [["Sensor", "Satuan", "Min", "Maks", "Rata-rata", "Terkini", "Status"]],
    body: sensors.map((s) => {
      const st = s.rows[s.rows.length - 1]?.status ?? "Normal";
      return [s.label, s.unit || "-", fmt(s.stats.min), fmt(s.stats.max), fmt(s.stats.avg), fmt(s.stats.current), st];
    }),
    startY: y,
    margin: { left: margin, right: margin },
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: teal, textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: rowAlt },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    didParseCell: (data: any) => {
      if (data.section === "body" && data.column.index === 6) {
        data.cell.styles.textColor = statusColor(data.cell.raw as string);
        data.cell.styles.fontStyle = "bold";
      }
    },
  });

  // ── Per-sensor pages ───────────────────────────────────────────────────
  for (const s of sensors) {
    doc.addPage();

    doc.setFillColor(...teal);
    doc.rect(0, 0, pageW, 20, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.text(s.label, margin, 13);
    if (s.unit) {
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text(`Satuan: ${s.unit}`, pageW - margin, 13, { align: "right" });
    }
    doc.setTextColor(40, 40, 40);
    y = 28;

    // Stats
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("Statistik Pengukuran", margin, y);
    y += 3;

    autoTable(doc, {
      head: [["Minimum", "Maksimum", "Rata-rata", "Nilai Terkini"]],
      body: [[
        `${fmt(s.stats.min)}${s.unit ? " " + s.unit : ""}`,
        `${fmt(s.stats.max)}${s.unit ? " " + s.unit : ""}`,
        `${fmt(s.stats.avg)}${s.unit ? " " + s.unit : ""}`,
        `${fmt(s.stats.current)}${s.unit ? " " + s.unit : ""}`,
      ]],
      startY: y,
      margin: { left: margin, right: margin },
      styles: { fontSize: 9, cellPadding: 3.5 },
      headStyles: { fillColor: tealLight, textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: rowAlt },
    });

    y = lastY() + 5;

    // Thresholds
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("Panduan Threshold", margin, y);
    y += 3;

    autoTable(doc, {
      head: [["Status", "Rentang Nilai"]],
      body: [
        ["Normal",  s.thresholds.normal],
        ["Warning", s.thresholds.warning],
        ["Danger",  s.thresholds.danger],
      ],
      startY: y,
      margin: { left: margin, right: margin },
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [100, 116, 139], textColor: [255, 255, 255], fontStyle: "bold" },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      didParseCell: (data: any) => {
        if (data.section === "body" && data.column.index === 0) {
          data.cell.styles.textColor = statusColor(data.cell.raw as string);
          data.cell.styles.fontStyle = "bold";
        }
      },
    });

    y = lastY() + 5;

    // Data table
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text(`Data Pengukuran (${s.rows.length} entri)`, margin, y);
    y += 3;

    autoTable(doc, {
      head: [["Waktu", `Nilai${s.unit ? " (" + s.unit + ")" : ""}`, "Status"]],
      body: s.rows.map((r) => [r.time, `${fmt(r.value)}${s.unit ? " " + s.unit : ""}`, r.status]),
      startY: y,
      margin: { left: margin, right: margin },
      styles: { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: tealLight, textColor: [255, 255, 255], fontStyle: "bold" },
      columnStyles: { 1: { halign: "right" }, 2: { halign: "center" } },
      alternateRowStyles: { fillColor: rowAlt },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      didParseCell: (data: any) => {
        if (data.section === "body" && data.column.index === 2) {
          data.cell.styles.textColor = statusColor(data.cell.raw as string);
          data.cell.styles.fontStyle = "bold";
        }
      },
    });
  }

  // ── Page footers ───────────────────────────────────────────────────────
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`EBII Green System — ${pondName} — ${rangeLabel}`, margin, pageH - 8);
    doc.text(`Halaman ${i} / ${totalPages}`, pageW - margin, pageH - 8, { align: "right" });
  }

  doc.save(
    `ebii_laporan_${pondName.replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}.pdf`,
  );
}
