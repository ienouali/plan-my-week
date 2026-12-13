import { computed, inject, ref, toRaw, watch, type InjectionKey } from 'vue';
import { useStorageInstance, useStorageState } from '@storage-persist/vue';
import { SCHEMA, type Area, type Block, type Item, type PlannerIndex, type SetEntry, type Status, type Week } from './types';
import { addDays, fromId, mondayOf, planStart, todayId } from './dates';
import { seedWeeks } from './seed';
import { uid } from './ids';

export const weekKey = (id: string) => `week:${id}`;

// storage-persist keys can't be "nothing" while the week id is unknown,
// so the binding points at a key that never holds data.
const NO_KEY = 'week:none';

/** Applies the automatic rules after any change inside a block. */
function syncBlock(block: Block) {
  for (const item of block.items) {
    if (item.sets?.length) item.done = item.sets.every((s) => s.done);
  }
  if (!block.items.length) return;
  const allDone = block.items.every((i) => i.done);
  if (allDone && block.status === 'todo') block.status = 'done';
  if (!allDone && block.status === 'done') block.status = 'todo';
}

function setAllDone(items: Item[], done: boolean) {
  for (const item of items) {
    item.done = done;
    item.sets?.forEach((s) => (s.done = done));
  }
}

/** Next week built from `week`: same plan and weights, nothing checked. */
export function copyWeek(week: Week, id: string): Week {
  const next: Week = structuredClone(week);
  next.id = id;
  next.review = { completed: '', blocked: '', change: '', wins: '' };
  next.days.forEach((day, i) => {
    day.date = addDays(id, i);
    for (const block of day.blocks) {
      block.id = uid();
      block.status = 'todo';
      for (const item of block.items) {
        item.id = uid();
        item.done = false;
        if (item.unit) item.amount = null;
        item.sets?.forEach((s) => {
          s.id = uid();
          s.done = false;
          s.reps = null; // kg stays as the starting weight
        });
      }
    }
  });
  return next;
}

export function createPlanner() {
  const storage = useStorageInstance();
  const index = useStorageState<PlannerIndex | null>('index', null);
  const weekIds = computed(() => index.value.value?.weekIds ?? []);

  const currentId = ref('');
  /** The day shown in the day view, 0 = Monday. */
  const dayIndex = ref(0);
  const week = useStorageState<Week | null>(() => (currentId.value ? weekKey(currentId.value) : NO_KEY), null);

  const position = computed(() => weekIds.value.indexOf(currentId.value));
  const prevId = computed(() => weekIds.value[position.value - 1] ?? '');
  const prevWeek = useStorageState<Week | null>(() => (prevId.value ? weekKey(prevId.value) : NO_KEY), null);

  const ready = computed(() => !index.loading.value && !!week.value.value);

  // First run: save the 2-week starter plan. Checked once, on the first load only,
  // so an import that briefly empties storage never triggers it.
  const stopSeedCheck = watch(
    () => index.loading.value,
    async (loading) => {
      if (loading) return;
      queueMicrotask(() => stopSeedCheck());
      if (index.value.value) return;
      const weeks = seedWeeks(planStart());
      await storage.setMany(Object.fromEntries(weeks.map((w) => [weekKey(w.id), w])));
      await index.set({ schema: SCHEMA, weekIds: weeks.map((w) => w.id) });
    },
    { immediate: true }
  );

  // Open the week that contains today, or the closest one.
  watch(
    weekIds,
    (ids) => {
      if (!ids.length || ids.includes(currentId.value)) return;
      currentId.value = pickWeek(ids);
      dayIndex.value = todayIndex(currentId.value);
    },
    { immediate: true }
  );

  /** Today's position in a week, or Monday when today is outside it. */
  function todayIndex(weekId: string) {
    const i = Math.round((fromId(todayId()).getTime() - fromId(weekId).getTime()) / 86_400_000);
    return i >= 0 && i < 7 ? i : 0;
  }

  function pickWeek(ids: string[]) {
    const thisWeek = mondayOf(new Date());
    if (ids.includes(thisWeek)) return thisWeek;
    return thisWeek < ids[0] ? ids[0] : ids[ids.length - 1];
  }

  /**
   * Changes the current week in place. storage-persist saves changes made inside
   * the value (deep mode), batched into one write per tick.
   */
  function mutate(fn: (w: Week) => void) {
    const current = week.value.value;
    if (current) fn(current);
  }

  const findBlock = (w: Week, day: number, blockId: string) => w.days[day].blocks.find((b) => b.id === blockId);

  function editBlock(day: number, blockId: string, fn: (b: Block, w: Week) => void) {
    mutate((w) => {
      const b = findBlock(w, day, blockId);
      if (b) {
        fn(b, w);
        syncBlock(b);
      }
    });
  }

  function editItem(day: number, blockId: string, itemId: string, fn: (i: Item, b: Block) => void) {
    editBlock(day, blockId, (b) => {
      const it = b.items.find((i) => i.id === itemId);
      if (it) fn(it, b);
    });
  }

  function move<T>(list: T[], index: number, dir: -1 | 1) {
    const to = index + dir;
    if (index < 0 || to < 0 || to >= list.length) return;
    [list[index], list[to]] = [list[to], list[index]];
  }

  const actions = {
    // Blocks
    toggleBlock(day: number, blockId: string) {
      editBlock(day, blockId, (b) => {
        const done = b.status !== 'done';
        b.status = done ? 'done' : 'todo';
        // Finishing a block finishes everything inside; un-finishing it keeps the details.
        if (done) setAllDone(b.items, true);
        else if (b.items.length && b.items.every((i) => i.done)) setAllDone(b.items, false);
      });
    },
    setStatus(day: number, blockId: string, status: Status) {
      editBlock(day, blockId, (b) => {
        b.status = status;
        if (status === 'done') setAllDone(b.items, true);
        if (status === 'todo' && b.items.every((i) => i.done)) setAllDone(b.items, false);
      });
    },
    addBlock(day: number): string {
      const id = uid();
      mutate((w) => {
        w.days[day].blocks.push({ id, area: 'other', title: 'New block', time: '', status: 'todo', items: [] });
      });
      return id;
    },
    deleteBlock(day: number, blockId: string) {
      mutate((w) => {
        w.days[day].blocks = w.days[day].blocks.filter((b) => b.id !== blockId);
      });
    },
    moveBlock(day: number, blockId: string, dir: -1 | 1) {
      mutate((w) => {
        const list = w.days[day].blocks;
        move(list, list.findIndex((b) => b.id === blockId), dir);
      });
    },
    sortDay(day: number) {
      mutate((w) => w.days[day].blocks.sort((a, b) => (a.time || '99').localeCompare(b.time || '99')));
    },
    copyBlockTo(day: number, blockId: string, toDays: number[]) {
      mutate((w) => {
        const source = findBlock(w, day, blockId);
        if (!source) return;
        for (const d of toDays) {
          const copy = structuredClone(toRaw(source));
          copy.id = uid();
          copy.status = 'todo';
          copy.items.forEach((i) => {
            i.id = uid();
            i.done = false;
            i.sets?.forEach((s) => ((s.id = uid()), (s.done = false), (s.reps = null)));
          });
          w.days[d].blocks.push(copy);
          w.days[d].blocks.sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
        }
      });
    },

    // Items
    toggleItem(day: number, blockId: string, itemId: string) {
      editItem(day, blockId, itemId, (i) => {
        i.done = !i.done;
        i.sets?.forEach((s) => (s.done = i.done));
      });
    },
    updateItem(day: number, blockId: string, itemId: string, patch: Partial<Item>) {
      editItem(day, blockId, itemId, (i) => Object.assign(i, patch));
    },
    addItem(day: number, blockId: string, kind: 'task' | 'exercise') {
      editBlock(day, blockId, (b) => {
        b.items.push(
          kind === 'exercise'
            ? {
                id: uid(),
                name: 'New exercise',
                detail: '3 × 10',
                done: false,
                sets: Array.from({ length: 3 }, () => ({ id: uid(), target: '10', kg: null, reps: null, done: false })),
              }
            : { id: uid(), name: 'New task', done: false }
        );
      });
    },
    deleteItem(day: number, blockId: string, itemId: string) {
      editBlock(day, blockId, (b) => (b.items = b.items.filter((i) => i.id !== itemId)));
    },
    moveItem(day: number, blockId: string, itemId: string, dir: -1 | 1) {
      editBlock(day, blockId, (b) => move(b.items, b.items.findIndex((i) => i.id === itemId), dir));
    },

    // Sets
    toggleSet(day: number, blockId: string, itemId: string, setId: string) {
      editItem(day, blockId, itemId, (i) => {
        const s = i.sets?.find((x) => x.id === setId);
        if (s) s.done = !s.done;
      });
    },
    updateSet(day: number, blockId: string, itemId: string, setId: string, patch: Partial<SetEntry>) {
      editItem(day, blockId, itemId, (i) => {
        const s = i.sets?.find((x) => x.id === setId);
        if (s) Object.assign(s, patch);
      });
    },
    addSet(day: number, blockId: string, itemId: string) {
      editItem(day, blockId, itemId, (i) => {
        const last = i.sets?.[i.sets.length - 1];
        (i.sets ??= []).push({ id: uid(), target: last?.target ?? '10', kg: last?.kg ?? null, reps: null, done: false });
      });
    },
    deleteSet(day: number, blockId: string, itemId: string, setId: string) {
      editItem(day, blockId, itemId, (i) => (i.sets = i.sets?.filter((s) => s.id !== setId)));
    },

    // Week
    async newWeek() {
      const ids = weekIds.value;
      const lastId = ids[ids.length - 1];
      const last = await storage.get<Week>(weekKey(lastId));
      if (!last) return;
      const id = addDays(lastId, 7);
      await storage.set(weekKey(id), copyWeek(last, id));
      await index.set({ schema: SCHEMA, weekIds: [...ids, id] });
      currentId.value = id;
    },
    go(dir: -1 | 1) {
      const id = weekIds.value[position.value + dir];
      if (id) currentId.value = id;
    },
    goToday() {
      currentId.value = pickWeek(weekIds.value);
      dayIndex.value = todayIndex(currentId.value);
    },
    /** Next or previous day, moving into the next or previous week at the edges. */
    goDay(dir: -1 | 1) {
      const i = dayIndex.value + dir;
      if (i >= 0 && i <= 6) {
        dayIndex.value = i;
        return;
      }
      const id = weekIds.value[position.value + dir];
      if (!id) return;
      currentId.value = id;
      dayIndex.value = dir === 1 ? 0 : 6;
    },
  };

  /** Last week's result for the same exercise and set, as a hint like "60 × 8". */
  function lastTime(dayIndex: number, area: Area, itemName: string, setIndex: number): string {
    const prev = prevWeek.value.value;
    if (!prev || area !== 'workout') return '';
    const days = [prev.days[dayIndex], ...prev.days.filter((_, i) => i !== dayIndex)];
    for (const day of days) {
      for (const b of day?.blocks ?? []) {
        const it = b.items.find((i) => i.name === itemName && i.sets?.length);
        const s = it?.sets?.[setIndex];
        if (s && (s.kg != null || s.reps != null)) return `${s.kg ?? '–'} × ${s.reps ?? '–'}`;
      }
    }
    return '';
  }

  /** Every saved week, oldest first. Used by stats. */
  async function loadAllWeeks(): Promise<Week[]> {
    const ids = weekIds.value;
    const all = await storage.getMany<Week>(ids.map(weekKey));
    return ids.map((id) => all[weekKey(id)]).filter((w): w is Week => !!w);
  }

  return {
    storage,
    index,
    weekIds,
    currentId,
    week: computed(() => week.value.value),
    weekError: week.error,
    ready,
    position,
    isLast: computed(() => position.value === weekIds.value.length - 1),
    dayIndex,
    canGoDay: (dir: -1 | 1) => {
      const i = dayIndex.value + dir;
      return (i >= 0 && i <= 6) || !!weekIds.value[position.value + dir];
    },
    today: ref(todayId()),
    lastTime,
    loadAllWeeks,
    ...actions,
  };
}

export type Planner = ReturnType<typeof createPlanner>;
export const PLANNER: InjectionKey<Planner> = Symbol('planner');
export const usePlanner = () => inject(PLANNER)!;
