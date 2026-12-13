import type { Storage } from '@storage-persist/vue';
import { SCHEMA, type PlannerIndex, type Week } from './types';

// Internal id, kept from the first version so older backups still import.
const APP = 'weekly-planner';

export interface BackupFile {
  app: typeof APP;
  schema: number;
  exportedAt: string;
  data: Record<string, unknown>;
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const stamp = () => new Date().toISOString().slice(0, 10);

/** Saves every key this app stores into one JSON file. */
export async function exportJson(storage: Storage) {
  // storage-persist has no built-in "export all"; keys() + getMany() does it.
  const keys = await storage.keys();
  const data = await storage.getMany(keys);
  const file: BackupFile = { app: APP, schema: SCHEMA, exportedAt: new Date().toISOString(), data };
  download(`plan-my-week-${stamp()}.json`, JSON.stringify(file, null, 2), 'application/json');
}

/** Checks a backup file and returns its data, or throws a readable error. */
export function parseBackup(text: string): Record<string, unknown> {
  let file: Partial<BackupFile>;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  if (file?.app !== APP || typeof file.data !== 'object' || !file.data) {
    throw new Error('This is not a planner backup file.');
  }
  if (typeof file.schema !== 'number' || file.schema > SCHEMA) {
    throw new Error('This backup comes from a newer version of the app.');
  }
  const index = file.data.index as PlannerIndex | undefined;
  if (!index || !Array.isArray(index.weekIds)) throw new Error('The backup has no week list.');
  for (const id of index.weekIds) {
    const w = file.data[`week:${id}`] as Week | undefined;
    if (!w || !Array.isArray(w.days) || w.days.length !== 7) throw new Error(`Week ${id} is missing or broken.`);
  }
  return file.data;
}

/** Replaces everything stored with the backup's data. */
export async function importData(storage: Storage, data: Record<string, unknown>) {
  // Write first, then drop what the backup doesn't have, so the app never sees an empty store.
  const old = await storage.keys();
  await storage.setMany(data);
  await storage.removeMany(old.filter((k) => !(k in data)));
}

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** One row per set or task, for Excel or Numbers. */
export function exportCsv(weeks: Week[]) {
  const rows = [['week', 'date', 'block', 'area', 'block status', 'item', 'item done', 'amount', 'unit', 'set', 'target', 'kg', 'reps', 'set done']];
  for (const w of weeks) {
    for (const d of w.days) {
      for (const b of d.blocks) {
        const base = [w.id, d.date, b.title, b.area, b.status];
        if (!b.items.length) rows.push([...base, '', '', '', '', '', '', '', '', '']);
        for (const i of b.items) {
          const itemCols = [i.name, i.done ? 'yes' : 'no', i.amount ?? '', i.unit ?? ''];
          if (!i.sets?.length) rows.push([...base, ...itemCols, '', '', '', '', ''].map(String));
          i.sets?.forEach((s, n) =>
            rows.push([...base, ...itemCols, n + 1, s.target, s.kg ?? '', s.reps ?? '', s.done ? 'yes' : 'no'].map(String))
          );
        }
      }
    }
  }
  download(`plan-my-week-${stamp()}.csv`, rows.map((r) => r.map(csvCell).join(',')).join('\n'), 'text/csv');
}
