import type { Area, Block, Day, Week } from './types';

/** 0–1. Done counts fully, the minimum version counts half, open blocks count their ticked items. */
export function blockScore(b: Block): number {
  if (b.status === 'done') return 1;
  if (b.status === 'min') return 0.5;
  if (b.status === 'skip' || !b.items.length) return 0;
  return b.items.filter((i) => i.done).length / b.items.length;
}

export function dayScore(day: Day): number {
  if (!day.blocks.length) return 0;
  return day.blocks.reduce((sum, b) => sum + blockScore(b), 0) / day.blocks.length;
}

/** A day "counts" when every block is done or done in its minimum version. */
export const dayKept = (day: Day) =>
  day.blocks.length > 0 && day.blocks.every((b) => b.status === 'done' || b.status === 'min');

export function weekScore(w: Week): number {
  const blocks = w.days.flatMap((d) => d.blocks);
  return blocks.length ? blocks.reduce((s, b) => s + blockScore(b), 0) / blocks.length : 0;
}

export function areaScores(w: Week): { area: Area; score: number; done: number; total: number }[] {
  const byArea = new Map<Area, Block[]>();
  for (const b of w.days.flatMap((d) => d.blocks)) {
    byArea.set(b.area, [...(byArea.get(b.area) ?? []), b]);
  }
  return [...byArea].map(([area, blocks]) => ({
    area,
    score: blocks.reduce((s, b) => s + blockScore(b), 0) / blocks.length,
    done: blocks.filter((b) => b.status === 'done' || b.status === 'min').length,
    total: blocks.length,
  }));
}

export function statusCounts(w: Week) {
  const counts = { done: 0, min: 0, skip: 0, todo: 0 };
  for (const b of w.days.flatMap((d) => d.blocks)) counts[b.status]++;
  return counts;
}

/** Current and best run of kept days, up to today. */
export function streaks(weeks: Week[], today: string) {
  const days = weeks.flatMap((w) => w.days).filter((d) => d.date <= today);
  let best = 0;
  let run = 0;
  for (const d of days) {
    run = dayKept(d) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  // Today still in progress does not break the current streak.
  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (dayKept(days[i])) current++;
    else if (days[i].date === today) continue;
    else break;
  }
  return { current, best };
}

export function totals(w: Week) {
  const units: Record<string, number> = {};
  let sets = 0;
  let volume = 0;
  for (const b of w.days.flatMap((d) => d.blocks)) {
    for (const i of b.items) {
      if (i.unit && i.amount) units[i.unit] = (units[i.unit] ?? 0) + i.amount;
      for (const s of i.sets ?? []) {
        if (!s.done) continue;
        sets++;
        volume += (s.kg ?? 0) * (s.reps ?? 0);
      }
    }
  }
  return { pages: units.pages ?? 0, minutes: units.min ?? 0, sets, volume };
}

/** Heaviest weight per exercise and week. */
export function liftProgress(weeks: Week[]) {
  const names: string[] = [];
  const best = new Map<string, (number | null)[]>();
  weeks.forEach((w, wi) => {
    for (const b of w.days.flatMap((d) => d.blocks)) {
      for (const i of b.items) {
        const kgs = (i.sets ?? []).map((s) => s.kg).filter((k): k is number => k != null && k > 0);
        if (!i.sets?.length) continue;
        if (!best.has(i.name)) {
          best.set(i.name, weeks.map(() => null));
          names.push(i.name);
        }
        if (!kgs.length) continue;
        const row = best.get(i.name)!;
        row[wi] = Math.max(row[wi] ?? 0, ...kgs);
      }
    }
  });
  return names.map((name) => ({ name, kg: best.get(name)! })).filter((r) => r.kg.some((k) => k != null));
}
