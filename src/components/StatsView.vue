<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { usePlanner } from '../planner';
import { fmt, weekLabel } from '../dates';
import { areaScores, dayScore, liftProgress, statusCounts, streaks, totals, weekScore } from '../stats';
import { AREAS, type Week } from '../types';

const p = usePlanner();
const weeks = ref<Week[]>([]);

// Stats need every week; storage-persist has no reactive multi-key read, so reload by hand.
async function load() {
  weeks.value = await p.loadAllWeeks();
}
onMounted(load);
watch(() => [p.week.value, p.weekIds.value], load);

const current = computed(() => p.week.value!);
const pct = (n: number) => `${Math.round(n * 100)}%`;

const tiles = computed(() => {
  const t = totals(current.value);
  const s = streaks(weeks.value, p.today.value);
  return [
    { label: 'Week done', value: pct(weekScore(current.value)) },
    { label: 'Streak', value: `${s.current} d`, hint: `best ${s.best} d` },
    { label: 'Pages read', value: String(t.pages) },
    { label: 'Skill practice', value: `${t.minutes} min` },
    { label: 'Sets done', value: String(t.sets), hint: t.volume ? `${t.volume.toLocaleString()} kg volume` : '' },
  ];
});

const days = computed(() =>
  current.value.days.map((d) => ({
    label: fmt(d.date, { weekday: 'short' }),
    date: fmt(d.date, { weekday: 'long', day: 'numeric', month: 'short' }),
    score: dayScore(d),
    today: d.date === p.today.value,
    future: d.date > p.today.value,
  }))
);

const areas = computed(() => areaScores(current.value).sort((a, b) => b.score - a.score));
const counts = computed(() => statusCounts(current.value));

const trend = computed(() => weeks.value.map((w) => ({ id: w.id, label: fmt(w.id, { day: 'numeric', month: 'short' }), score: weekScore(w) })));
const lifts = computed(() => liftProgress(weeks.value));
</script>

<template>
  <div class="stats">
    <section class="tiles">
      <div v-for="t in tiles" :key="t.label" class="tile">
        <span class="small muted">{{ t.label }}</span>
        <strong>{{ t.value }}</strong>
        <span v-if="t.hint" class="small muted">{{ t.hint }}</span>
      </div>
    </section>

    <div class="two">
      <section class="card">
        <h3>By day</h3>
        <div class="vbars" role="list">
          <div v-for="d in days" :key="d.label" class="vbar" :class="{ today: d.today, future: d.future }" role="listitem" :aria-label="`${d.date}: ${pct(d.score)}`">
            <span class="tip">{{ d.date }} · {{ pct(d.score) }}</span>
            <span class="val small">{{ d.score ? pct(d.score) : '' }}</span>
            <div class="track"><div class="fill" :style="{ height: `${d.score * 100}%` }" /></div>
            <span class="small lbl">{{ d.label }}</span>
          </div>
        </div>
      </section>

      <section class="card">
        <h3>By area</h3>
        <div v-for="a in areas" :key="a.area" class="hbar">
          <span class="name">{{ AREAS[a.area] }}</span>
          <div class="track"><div class="fill" :style="{ width: `${a.score * 100}%` }" /></div>
          <span class="small muted num">{{ a.done }}/{{ a.total }}</span>
        </div>
        <p class="small muted counts">
          {{ counts.done }} done · {{ counts.min }} minimum · {{ counts.skip }} skipped · {{ counts.todo }} open
        </p>
      </section>
    </div>

    <section v-if="trend.length > 1" class="card">
      <h3>Weeks</h3>
      <div class="vbars weeks">
        <div v-for="w in trend" :key="w.id" class="vbar" :class="{ today: w.id === p.currentId.value }" :aria-label="`${weekLabel(w.id)}: ${pct(w.score)}`">
          <span class="tip">{{ weekLabel(w.id) }} · {{ pct(w.score) }}</span>
          <span class="val small">{{ w.score ? pct(w.score) : '' }}</span>
          <div class="track"><div class="fill" :style="{ height: `${w.score * 100}%` }" /></div>
          <span class="small lbl">{{ w.label }}</span>
        </div>
      </div>
    </section>

    <section class="card">
      <h3>Lifts · heaviest kg per week</h3>
      <p v-if="!lifts.length" class="small muted">Log kg on your sets and your progress shows up here.</p>
      <div v-else class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Exercise</th>
              <th v-for="w in weeks" :key="w.id">{{ fmt(w.id, { day: 'numeric', month: 'short' }) }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="l in lifts" :key="l.name">
              <td>{{ l.name }}</td>
              <td v-for="(kg, i) in l.kg" :key="i" :class="{ up: kg != null && i > 0 && l.kg[i - 1] != null && kg > l.kg[i - 1]! }">
                {{ kg ?? '–' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.stats {
  max-width: 1100px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 10px;
}

.tile,
.card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}

.tile {
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.tile strong {
  font-size: 24px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.card {
  padding: 14px 16px;
}

h3 {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 600;
}

.two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

/* Vertical bars */
.vbars {
  display: flex;
  gap: 10px;
  height: 170px;
  align-items: stretch;
}

.vbar {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.vbar .track {
  flex: 1;
  width: 100%;
  max-width: 36px;
  display: flex;
  align-items: flex-end;
  border-bottom: 1px solid var(--line);
}

.vbar .fill {
  width: 100%;
  background: var(--done);
  border-radius: 4px 4px 0 0;
  min-height: 0;
  transition: height 0.3s;
}

.vbar.future .fill {
  opacity: 0.4;
}

.val {
  height: 16px;
  color: var(--muted);
}

.lbl {
  color: var(--muted);
}

.vbar.today .lbl {
  color: var(--text);
  font-weight: 600;
}

.tip {
  position: absolute;
  bottom: calc(100% + 4px);
  left: 50%;
  transform: translateX(-50%);
  background: var(--text);
  color: var(--surface);
  font-size: 12px;
  padding: 4px 8px;
  border-radius: 6px;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.1s;
  z-index: 2;
}

.vbar:hover .tip {
  opacity: 1;
}

.vbar:hover .fill {
  filter: brightness(1.1);
}

/* Horizontal bars */
.hbar {
  display: grid;
  grid-template-columns: 80px 1fr 40px;
  align-items: center;
  gap: 10px;
  padding: 5px 0;
}

.hbar .track {
  height: 10px;
  background: var(--hover);
  border-radius: 4px;
  overflow: hidden;
}

.hbar .fill {
  height: 100%;
  background: var(--done);
  border-radius: 4px;
  transition: width 0.3s;
}

.num {
  text-align: right;
}

.counts {
  margin: 10px 0 0;
}

/* Table */
.table-wrap {
  overflow-x: auto;
}

table {
  border-collapse: collapse;
  width: 100%;
  font-variant-numeric: tabular-nums;
}

th,
td {
  padding: 7px 10px;
  border-bottom: 1px solid var(--line);
  text-align: right;
  white-space: nowrap;
}

th:first-child,
td:first-child {
  text-align: left;
}

th {
  font-weight: 500;
  color: var(--muted);
  font-size: 12px;
}

td.up {
  color: var(--done);
  font-weight: 600;
}

td.up::after {
  content: ' ↑';
}

@media (max-width: 760px) {
  .two {
    grid-template-columns: 1fr;
  }
}
</style>
