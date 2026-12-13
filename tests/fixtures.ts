import type { Block, Day, Item, Status, Week } from '../src/types';
import { addDays } from '../src/dates';

let n = 0;
const id = () => `id${++n}`;

export const task = (done = false, extra: Partial<Item> = {}): Item => ({ id: id(), name: 'Task', done, ...extra });

export const exercise = (name: string, sets: { kg: number | null; reps: number | null; done: boolean }[]): Item => ({
  id: id(),
  name,
  done: sets.every((s) => s.done),
  sets: sets.map((s) => ({ id: id(), target: '8', ...s })),
});

export const block = (status: Status, items: Item[] = [], extra: Partial<Block> = {}): Block => ({
  id: id(),
  area: 'other',
  title: 'Block',
  time: '09:00',
  status,
  items,
  ...extra,
});

export function week(weekId: string, blocksPerDay: (i: number) => Block[] = () => []): Week {
  const days: Day[] = Array.from({ length: 7 }, (_, i) => ({ date: addDays(weekId, i), blocks: blocksPerDay(i) }));
  return { id: weekId, days, review: { completed: '', blocked: '', change: '', wins: '' } };
}
