import type { Waveform } from './model.ts';

export type TraceKind = 'ecg' | 'pulse';
export const plotWidth = 800, plotHeight = 160;
export function traceGeometry(wave: Waveform | undefined, kind: TraceKind, width = plotWidth, height = plotHeight) {
  if (!wave || wave.clear || wave.times.length !== wave.values.length) return null;
  let min = Infinity, max = -Infinity;
  const valid = (i: number) => Number.isFinite(wave.values[i]) && Number.isFinite(wave.times[i]) && wave.times[i] >= -8000 && wave.times[i] <= 0;
  for (let i = 0; i < wave.values.length; i++) {
    if (valid(i)) { min = Math.min(min, wave.values[i]); max = Math.max(max, wave.values[i]); }
  }
  if (!Number.isFinite(min)) return null;
  const rough = Math.max((max - min) / 3, kind === 'ecg' ? 0.1 : 1);
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 5, 10].find(k => k * power >= rough) ?? 10) * power;
  const low = Math.floor(min / step) * step, high = Math.max(low + step, Math.ceil(max / step) * step);
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => Number((low + i * step).toPrecision(6)));
  // Fixed upper bounds also split long dropouts when there are too few samples to estimate cadence.
  const gaps: number[] = [];
  for (let i = 1; i < wave.times.length; i++) {
    const gap = wave.times[i] - wave.times[i - 1];
    if (valid(i - 1) && valid(i) && gap > 0) gaps.push(gap);
  }
  gaps.sort((a, b) => a - b);
  const maxGap = Math.min(kind === 'ecg' ? 24 : 100, gaps.length >= 5 ? Math.max(2, gaps[Math.floor(gaps.length / 2)] * 1.75) : Infinity);
  const commands: string[] = [];
  let previous: number | null = null, joined = false;
  for (let i = 0; i < wave.times.length; i++) {
    if (!valid(i)) { previous = null; continue; }
    const time = wave.times[i];
    const continuous: boolean = previous !== null && time > previous && time - previous <= maxGap;
    commands.push((continuous ? 'L' : 'M') + (width * (time + 8000) / 8000).toFixed(2) + ',' + (height * (high - wave.values[i]) / (high - low)).toFixed(2));
    joined ||= continuous;
    previous = time;
  }
  return joined ? { path: commands.join(' '), ticks, low, high, step } : null;
}
export function waveformPath(wave: Waveform | undefined, kind: TraceKind, width = plotWidth, height = plotHeight) {
  return traceGeometry(wave, kind, width, height)?.path ?? '';
}

// Report and screen use identical coordinates. All interpolated content is computed numeric geometry.
export function traceSvg(plot: NonNullable<ReturnType<typeof traceGeometry>>, kind: TraceKind) {
  const ecg = kind === 'ecg', fine = ecg ? '#f4e1e1' : '#daebe8', major = ecg ? '#e8bbbb' : '#b7d8d3';
  const lines: string[] = [];
  for (let x = 0; x <= plotWidth; x += 4)
    lines.push('<path d="M' + x + ' 0v160" stroke="' + (x % 20 === 0 ? major : fine) + '" stroke-width="0.65"/>');
  const divisions = (plot.ticks.length - 1) * 5;
  for (let i = 0; i <= divisions; i++)
    lines.push('<path d="M0 ' + (plotHeight * i / divisions).toFixed(2) + 'h800" stroke="' + (i % 5 === 0 ? major : fine) + '" stroke-width="0.65"/>');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 160" width="800" height="160"><rect width="800" height="160" fill="#fffcfa"/>' +
    lines.join('') + '<path d="' + plot.path + '" fill="none" stroke="' + (ecg ? '#742f42' : '#116759') + '" stroke-width="1.6" stroke-linejoin="round"/></svg>';
}
