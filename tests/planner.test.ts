import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent } from 'vue';
import { StoragePersist, useStorageInstance, type Storage } from '@storage-persist/vue';
import { copyWeek, createPlanner, weekKey, type Planner } from '../src/planner';
import type { Week } from '../src/types';
import { block, exercise, week } from './fixtures';

/** Lets storage reads, writes and batched saves finish. */
const settle = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
};

let unmount: (() => void) | undefined;

/** Runs the real planner on the real library, with in-memory storage. */
async function mountPlanner(): Promise<{ p: Planner; storage: Storage }> {
  let p!: Planner;
  let storage!: Storage;
  const app = createApp(
    defineComponent({
      setup() {
        p = createPlanner();
        storage = useStorageInstance();
        return () => null;
      },
    })
  );
  app.use(StoragePersist, { engine: 'memory', prefix: 'planner:' });
  app.mount(document.createElement('div'));
  unmount = () => app.unmount();
  await settle();
  return { p, storage };
}

const saved = (storage: Storage, id: string) => storage.get<Week>(weekKey(id)) as Promise<Week>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 16, 9)); // Wednesday 16 Dec 2026
});

afterEach(() => {
  unmount?.();
  vi.useRealTimers();
});

describe('copyWeek', () => {
  it('keeps the plan and weights, clears progress, and moves the dates', () => {
    const w = week('2026-12-14', (i) =>
      i === 0 ? [block('done', [exercise('Squat', [{ kg: 100, reps: 5, done: true }])], { note: 'felt good' })] : []
    );
    w.review.wins = 'PR!';

    const next = copyWeek(w, '2026-12-21');
    const b = next.days[0].blocks[0];
    const set = b.items[0].sets![0];

    expect(next.days.map((d) => d.date)[0]).toBe('2026-12-21');
    expect(next.days[6].date).toBe('2026-12-27');
    expect(b.status).toBe('todo');
    expect(set).toMatchObject({ kg: 100, reps: null, done: false });
    expect(b.id).not.toBe(w.days[0].blocks[0].id);
    expect(next.review.wins).toBe('');
    expect(w.days[0].blocks[0].status).toBe('done'); // the original is untouched
  });
});

describe('planner with storage-persist', () => {
  it('saves the starter plan on first run and opens this week and today', async () => {
    const { p, storage } = await mountPlanner();

    expect(p.weekIds.value).toEqual(['2026-12-14', '2026-12-21']);
    expect(p.currentId.value).toBe('2026-12-14');
    expect(p.dayIndex.value).toBe(2); // Wednesday
    expect(p.ready.value).toBe(true);
    expect((await saved(storage, '2026-12-21')).days).toHaveLength(7);
  });

  it('saves block, item and set changes', async () => {
    const { p, storage } = await mountPlanner();
    const gym = p.week.value!.days[0].blocks[0];
    const bench = gym.items.find((i) => i.name === 'Bench press')!;

    p.updateSet(0, gym.id, bench.id, bench.sets![0].id, { kg: 60, reps: 8 });
    p.toggleSet(0, gym.id, bench.id, bench.sets![0].id);
    p.toggleBlock(1, p.week.value!.days[1].blocks[0].id);
    await settle();

    const w = await saved(storage, '2026-12-14');
    expect(w.days[0].blocks[0].items.find((i) => i.name === 'Bench press')!.sets![0]).toMatchObject({ kg: 60, reps: 8, done: true });
    expect(w.days[1].blocks[0].status).toBe('done');
    expect(w.days[1].blocks[0].items.every((i) => i.done)).toBe(true);
  });

  it('saves direct edits, as v-model makes them (library deep mode)', async () => {
    const { p, storage } = await mountPlanner();

    p.week.value!.days[0].blocks[0].title = 'Gym · Chest';
    p.week.value!.review.wins = 'Started the plan';
    await settle();

    const w = await saved(storage, '2026-12-14');
    expect(w.days[0].blocks[0].title).toBe('Gym · Chest');
    expect(w.review.wins).toBe('Started the plan');
  });

  it('applies the automatic rules: all items ticked finishes the block', async () => {
    const { p } = await mountPlanner();
    const reading = p.week.value!.days[0].blocks.find((b) => b.area === 'reading')!;

    for (const item of reading.items) p.toggleItem(0, reading.id, item.id);
    expect(p.week.value!.days[0].blocks.find((b) => b.id === reading.id)!.status).toBe('done');

    p.toggleItem(0, reading.id, reading.items[0].id);
    expect(p.week.value!.days[0].blocks.find((b) => b.id === reading.id)!.status).toBe('todo');
  });

  it('adds, copies and deletes blocks', async () => {
    const { p, storage } = await mountPlanner();
    const id = p.addBlock(0);
    p.copyBlockTo(0, id, [3, 4]);
    p.deleteBlock(0, id);
    await settle();

    const w = await saved(storage, '2026-12-14');
    expect(w.days[0].blocks.some((b) => b.id === id)).toBe(false);
    expect(w.days[3].blocks.filter((b) => b.title === 'New block')).toHaveLength(1);
    expect(w.days[4].blocks.filter((b) => b.title === 'New block')).toHaveLength(1);
  });

  it('moves day by day across weeks and creates a new week', async () => {
    const { p, storage } = await mountPlanner();
    p.dayIndex.value = 6;
    p.goDay(1);
    await settle();
    expect([p.currentId.value, p.dayIndex.value]).toEqual(['2026-12-21', 0]);
    expect(p.canGoDay(-1)).toBe(true);

    p.dayIndex.value = 6;
    expect(p.canGoDay(1)).toBe(false); // no third week yet

    await p.newWeek();
    await settle();
    expect(p.weekIds.value).toEqual(['2026-12-14', '2026-12-21', '2026-12-28']);
    expect(p.currentId.value).toBe('2026-12-28');
    expect((await saved(storage, '2026-12-28')).days[0].date).toBe('2026-12-28');
  });

  it('loads every week for stats', async () => {
    const { p } = await mountPlanner();
    const weeks = await p.loadAllWeeks();
    expect(weeks.map((w) => w.id)).toEqual(['2026-12-14', '2026-12-21']);
  });
});
