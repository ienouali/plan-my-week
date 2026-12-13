import { afterEach, describe, expect, it, vi } from 'vitest';
import { createStorage } from '@storage-persist/vue';
import { exportCsv, exportJson, importData, parseBackup } from '../src/backup';
import { SCHEMA } from '../src/types';
import { block, exercise, task, week } from './fixtures';

const valid = () => ({
  app: 'weekly-planner',
  schema: SCHEMA,
  exportedAt: '2026-12-20T10:00:00.000Z',
  data: {
    index: { schema: SCHEMA, weekIds: ['2026-12-14'] },
    'week:2026-12-14': week('2026-12-14'),
    theme: 'dark',
  },
});

/** Captures what the app would download. */
function captureDownload() {
  const files: Blob[] = [];
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    files.push(blob as Blob);
    return 'blob:test';
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  return files;
}

afterEach(() => vi.restoreAllMocks());

describe('parseBackup', () => {
  it('accepts a valid backup and returns its data', () => {
    expect(parseBackup(JSON.stringify(valid()))).toEqual(valid().data);
  });

  it.each([
    ['not json', 'This file is not valid JSON.'],
    [JSON.stringify({ hello: 1 }), 'This is not a planner backup file.'],
    [JSON.stringify({ ...valid(), schema: SCHEMA + 1 }), 'This backup comes from a newer version of the app.'],
    [JSON.stringify({ ...valid(), data: { 'week:2026-12-14': {} } }), 'The backup has no week list.'],
    [
      JSON.stringify({ ...valid(), data: { index: { schema: 1, weekIds: ['2026-12-14', '2026-12-21'] }, 'week:2026-12-14': week('2026-12-14') } }),
      'Week 2026-12-21 is missing or broken.',
    ],
  ])('rejects %s', (text, message) => {
    expect(() => parseBackup(text)).toThrow(message);
  });
});

describe('export and import', () => {
  it('round-trips everything the app stores', async () => {
    const storage = createStorage({ engine: 'memory', prefix: 'planner:' });
    const files = captureDownload();
    for (const [key, value] of Object.entries(valid().data)) await storage.set(key, value);

    await exportJson(storage);
    const data = parseBackup(await files[0].text());

    const other = createStorage({ engine: 'memory', prefix: 'planner:' });
    await importData(other, data);
    expect(await other.getMany(await storage.keys())).toEqual(await storage.getMany(await storage.keys()));
    storage.destroy();
    other.destroy();
  });

  it('import replaces old data, writing before removing', async () => {
    const storage = createStorage({ engine: 'memory', prefix: 'planner:' });
    await storage.set('index', { schema: SCHEMA, weekIds: ['2026-12-07'] });
    await storage.set('week:2026-12-07', week('2026-12-07'));
    const order: string[] = [];
    storage.subscribe('index', (e) => order.push(`index:${e.type}`));
    storage.subscribe('week:2026-12-07', (e) => order.push(`old-week:${e.type}`));

    await importData(storage, valid().data);

    expect((await storage.keys()).sort()).toEqual(['index', 'theme', 'week:2026-12-14']);
    // The index is never missing in between, so the app never looks empty.
    expect(order).toEqual(['index:set', 'old-week:remove']);
    storage.destroy();
  });

  it('exports one CSV row per set or task', async () => {
    const files = captureDownload();
    const w = week('2026-12-14', (i) =>
      i === 0
        ? [block('done', [task(true, { name: 'Read, then note', unit: 'pages', amount: 12 }), exercise('Squat', [{ kg: 100, reps: 5, done: true }, { kg: 100, reps: null, done: false }])], { title: 'Mixed' })]
        : []
    );

    exportCsv([w]);
    const rows = (await files[0].text()).split('\n');

    expect(rows[0]).toBe('week,date,block,area,block status,item,item done,amount,unit,set,target,kg,reps,set done');
    expect(rows).toHaveLength(4);
    expect(rows[1]).toBe('2026-12-14,2026-12-14,Mixed,other,done,"Read, then note",yes,12,pages,,,,,');
    expect(rows[3]).toBe('2026-12-14,2026-12-14,Mixed,other,done,Squat,no,,,2,8,100,,no');
  });
});
