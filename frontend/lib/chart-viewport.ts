export type ChartDomain = [number, number];

export function chartExtent(from: number, to: number): ChartDomain {
  if (!Number.isFinite(from) || !Number.isFinite(to)) return [0, 1];
  return from < to ? [from, to] : [from - 1000, from + 1000];
}
export function clampDomain(domain: ChartDomain, extent: ChartDomain): ChartDomain {
  const span = extent[1] - extent[0];
  const width = Math.min(span, Math.max(span / 1000, domain[1] - domain[0]));
  const from = Math.max(extent[0], Math.min(extent[1] - width, domain[0]));
  return [from, from + width];
}
export function zoomDomain(domain: ChartDomain, extent: ChartDomain, factor: number, anchor = 0.5): ChartDomain {
  const ratio = Math.max(0, Math.min(1, anchor));
  const width = (domain[1] - domain[0]) * factor;
  const center = domain[0] + (domain[1] - domain[0]) * ratio;
  return clampDomain([center - width * ratio, center + width * (1 - ratio)], extent);
}
export function panDomain(domain: ChartDomain, extent: ChartDomain, fraction: number): ChartDomain {
  const shift = (domain[1] - domain[0]) * fraction;
  return clampDomain([domain[0] + shift, domain[1] + shift], extent);
}
