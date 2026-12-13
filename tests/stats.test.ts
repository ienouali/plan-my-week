import { describe, expect, it } from 'vitest';
import { areaScores, blockScore, dayKept, dayScore, liftProgress, statusCounts, streaks, totals, weekScore } from '../src/stats';
import { block, exercise, task, week } from './fixtures';

describe('blockScore', () => {
  it('counts done fully, minimum half and skipped as nothing', () => {
    expect(blockScore(block('done'))).toBe(1);
    expect(blockScore(block('min'))).toBe(0.5);
    expect(blockScore(block('skip', [task(true)]))).toBe(0);
  });

  it('gives open blocks credit for ticked items', () => {
    expect(blockScore(block('todo', [task(true), task(false), task(true), task(false)]))).toBe(0.5);
    expect(blockScore(block('todo'))).toBe(0);
  });
});

describe('days and weeks', () => {
  it('averages blocks for a day and the week', () => {
    const day = { date: '2026-12-14', blocks: [block('done'), block('todo')] };
    expect(dayScore(day)).toBe(0.5);
    expect(dayScore({ date: '2026-12-14', blocks: [] })).toBe(0);

    const w = week('2026-12-14', (i) => (i === 0 ? [block('done'), block('done')] : [block('todo')]));
    expect(weekScore(w)).toBeCloseTo(2 / 8);
  });

  it('keeps a day only when every block is done or minimum', () => {
    expect(dayKept({ date: 'x', blocks: [block('done'), block('min')] })).toBe(true);
    expect(dayKept({ date: 'x', blocks: [block('done'), block('skip')] })).toBe(false);
    expect(dayKept({ date: 'x', blocks: [] })).toBe(false);
  });

  it('scores each area and counts statuses', () => {
    const w = week('2026-12-14', (i) =>
      i === 0 ? [block('done', [], { area: 'workout' }), block('todo', [], { area: 'workout' }), block('skip', [], { area: 'reading' })] : []
    );
    const areas = areaScores(w);
    expect(areas.find((a) => a.area === 'workout')).toMatchObject({ score: 0.5, done: 1, total: 2 });
    expect(areas.find((a) => a.area === 'reading')).toMatchObject({ score: 0, done: 0, total: 1 });
    expect(statusCounts(w)).toEqual({ done: 1, min: 0, skip: 1, todo: 1 });
  });
});

describe('streaks', () => {
  const kept = () => [block('done')];
  const missed = () => [block('todo')];

  it('counts the current run back from today and remembers the best', () => {
    // Mon–Wed kept, Thu missed, Fri–Sat kept, Sun (today) not finished yet.
    const pattern = [kept, kept, kept, missed, kept, kept, missed];
    const w = week('2026-12-14', (i) => pattern[i]());
    expect(streaks([w], '2026-12-20')).toEqual({ current: 2, best: 3 });
  });

  it('ignores future days', () => {
    const w = week('2026-12-14', kept);
    expect(streaks([w], '2026-12-15')).toEqual({ current: 2, best: 2 });
  });

  it('continues across weeks', () => {
    const a = week('2026-12-14', kept);
    const b = week('2026-12-21', kept);
    expect(streaks([a, b], '2026-12-22').current).toBe(9);
  });
});

describe('totals and lifts', () => {
  it('adds up pages, minutes, done sets and volume', () => {
    const w = week('2026-12-14', (i) =>
      i === 0
        ? [
            block('todo', [task(true, { unit: 'pages', amount: 20 }), task(false, { unit: 'min', amount: 15 })]),
            block('todo', [
              exercise('Squat', [
                { kg: 100, reps: 5, done: true },
                { kg: 100, reps: 5, done: false },
              ]),
            ]),
          ]
        : i === 1
          ? [block('todo', [task(false, { unit: 'pages', amount: 10 })])]
          : []
    );
    expect(totals(w)).toEqual({ pages: 30, minutes: 15, sets: 1, volume: 500 });
  });

  it('tracks the heaviest weight per exercise and week', () => {
    const gym = (kg: number | null) => () => [
      block('todo', [exercise('Bench press', [{ kg, reps: 8, done: true }, { kg: kg && kg - 5, reps: 8, done: true }])], { area: 'workout' }),
    ];
    const w1 = week('2026-12-14', gym(60));
    const w2 = week('2026-12-21', gym(null));
    const w3 = week('2026-12-28', gym(62.5));
    expect(liftProgress([w1, w2, w3])).toEqual([{ name: 'Bench press', kg: [60, null, 62.5] }]);
  });

  it('leaves out exercises that never had a weight', () => {
    const w = week('2026-12-14', () => [block('todo', [exercise('Plank', [{ kg: null, reps: null, done: true }])])]);
    expect(liftProgress([w])).toEqual([]);
  });
});
