import { describe, expect, it } from 'vitest';
import { addDays, mondayOf, planStart, weekLabel } from '../src/dates';
import { seedWeeks } from '../src/seed';

describe('dates', () => {
  it('finds the Monday of any day', () => {
    expect(mondayOf(new Date(2026, 11, 14))).toBe('2026-12-14'); // Monday
    expect(mondayOf(new Date(2026, 11, 17))).toBe('2026-12-14'); // Thursday
    expect(mondayOf(new Date(2026, 11, 20))).toBe('2026-12-14'); // Sunday
  });

  it('starts the plan next week when today is Sunday', () => {
    expect(planStart(new Date(2026, 11, 13))).toBe('2026-12-14');
    expect(planStart(new Date(2026, 11, 16))).toBe('2026-12-14');
  });

  it('adds days across months and years', () => {
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('labels weeks inside and across months', () => {
    expect(weekLabel('2026-12-14')).toBe('14 – 20 Dec 2026');
    expect(weekLabel('2026-12-28')).toBe('28 Dec – 3 Jan 2027');
  });
});

describe('starter plan', () => {
  const [w1, w2] = seedWeeks('2026-12-14');

  it('creates 2 weeks of 7 consecutive days', () => {
    expect([w1.id, w2.id]).toEqual(['2026-12-14', '2026-12-21']);
    expect(w1.days.map((d) => d.date)).toEqual(Array.from({ length: 7 }, (_, i) => addDays('2026-12-14', i)));
    expect(w2.days[0].date).toBe('2026-12-21');
  });

  it('sorts each day by time and starts with nothing done', () => {
    for (const day of [...w1.days, ...w2.days]) {
      const times = day.blocks.map((b) => b.time);
      expect(times).toEqual([...times].sort());
      expect(day.blocks.every((b) => b.status === 'todo' && b.items.every((i) => !i.done))).toBe(true);
    }
  });

  it('gives gym days exercises with sets, and Wednesday a rest day', () => {
    const gym = w1.days[0].blocks.find((b) => b.area === 'workout')!;
    expect(gym.title).toBe('Gym · Upper A');
    expect(gym.items.find((i) => i.name === 'Bench press')!.sets).toHaveLength(4);
    expect(w1.days[2].blocks.find((b) => b.area === 'workout')!.title).toBe('Rest day · Walk');
    expect(w1.days[2].blocks.some((b) => b.area === 'tech')).toBe(false);
  });

  it('has a new-skill block every day, with week 2 moving on', () => {
    for (const day of [...w1.days, ...w2.days]) {
      expect(day.blocks.filter((b) => b.area === 'learn')).toHaveLength(1);
      expect(day.blocks.some((b) => b.area === 'english')).toBe(false);
    }
    const skill = (d: (typeof w1.days)[number]) => d.blocks.find((b) => b.area === 'learn')!;
    expect(skill(w1.days[0]).title).toBe('Skill · Learn');
    expect(skill(w1.days[0]).items[0]).toMatchObject({ unit: 'min', detail: 'Start with the basics' });
    expect(skill(w2.days[0]).items[0].detail).toBe('Next topic in the course');
    expect(skill(w2.days[5]).title).toBe('Skill · Show it');
  });

  it('uses unique ids everywhere', () => {
    const ids = [w1, w2].flatMap((w) =>
      w.days.flatMap((d) => d.blocks.flatMap((b) => [b.id, ...b.items.flatMap((i) => [i.id, ...(i.sets ?? []).map((s) => s.id)])]))
    );
    expect(new Set(ids).size).toBe(ids.length);
  });
});
