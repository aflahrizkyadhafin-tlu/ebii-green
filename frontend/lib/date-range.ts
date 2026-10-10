export type DateRangeSelection = { period: string; start: string; end: string };
export function resolveDateRange(now: string, selection: DateRangeSelection) {
  let from = 0, to = Date.parse(now), error = "";
  if (selection.period === "custom") {
    const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
    if (!validDate(selection.start) || !validDate(selection.end)) error = "Isi tanggal awal dan akhir yang valid.";
    else {
      from = Date.parse(`${selection.start}T00:00:00+07:00`);
      to = Date.parse(`${selection.end}T23:59:59.999+07:00`);
      if (from > to) error = "Tanggal awal tidak boleh setelah tanggal akhir.";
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
