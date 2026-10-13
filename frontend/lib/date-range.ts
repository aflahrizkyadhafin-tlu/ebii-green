export type DateRangeSelection = { period: string; start: string; end: string; startTime?: string; endTime?: string };
export function resolveDateRange(now: string, selection: DateRangeSelection) {
  let from = 0, to = Date.parse(now), error = "";
  if (selection.period === "custom") {
    const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
    const timed = selection.startTime !== undefined || selection.endTime !== undefined;
    const validTime = (value?: string) => typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
    if (!validDate(selection.start) || !validDate(selection.end)) error = "Isi tanggal awal dan akhir yang valid.";
    else if (timed && (!validTime(selection.startTime) || !validTime(selection.endTime))) error = "Isi waktu mulai dan waktu akhir yang valid.";
    else {
      from = Date.parse(`${selection.start}T${selection.startTime ?? "00:00"}:00+07:00`);
      to = Date.parse(`${selection.end}T${selection.endTime ?? "23:59"}:59.999+07:00`);
      if (from > to) error = selection.start > selection.end ? "Tanggal awal tidak boleh setelah tanggal akhir."
        : "Waktu mulai tidak boleh setelah waktu akhir pada tanggal yang sama.";
    }
  } else if (selection.period === "all") to = Infinity;
  else {
    const hours = Number(selection.period);
    if (!Number.isFinite(hours) || hours <= 0) error = "Periode tidak valid.";
    else from = to - hours * 3600000;
  }
  const valid = !error && Number.isFinite(from) && !Number.isNaN(to);
  return { from: valid ? from : 0, to: valid ? to : 0, valid, error,
    contains: (timestamp: string) => valid && Date.parse(timestamp) >= from && Date.parse(timestamp) <= to };
}
