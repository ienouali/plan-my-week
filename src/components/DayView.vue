<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { usePlanner } from '../planner';
import { fmt } from '../dates';
import { dayScore } from '../stats';
import { AREAS, type Block } from '../types';
import BlockDetails from './BlockDetails.vue';
import ReviewSection from './ReviewSection.vue';

const p = usePlanner();
const week = computed(() => p.week.value!);
const day = computed(() => week.value.days[p.dayIndex.value]);

// Open blocks show their details. Finished or skipped ones start closed to keep focus on what's left.
const open = ref(new Set<string>());
const editing = ref(new Set<string>());

watch(
  () => day.value.date,
  () => {
    open.value = new Set(day.value.blocks.filter((b) => b.status === 'todo' || b.status === 'min').map((b) => b.id));
    editing.value = new Set();
  },
  { immediate: true }
);

const flip = (set: typeof open, id: string, on?: boolean) => {
  const next = new Set(set.value);
  (on ?? !next.has(id)) ? next.add(id) : next.delete(id);
  set.value = next;
};

const toggleOpen = (id: string, on?: boolean) => flip(open, id, on);
const stopEditing = (id: string) => flip(editing, id, false);

function toggleBlock(b: Block) {
  const finishing = b.status !== 'done';
  p.toggleBlock(p.dayIndex.value, b.id);
  // Finishing a block folds it away; reopening it shows the details again.
  flip(open, b.id, !finishing);
}

function edit(b: Block) {
  flip(editing, b.id);
  flip(open, b.id, true);
}

function addBlock() {
  const id = p.addBlock(p.dayIndex.value);
  flip(open, id, true);
  flip(editing, id, true);
}

function progress(b: Block) {
  if (b.status === 'min') return 'Minimum';
  if (b.status === 'skip') return 'Skipped';
  return b.items.length ? `${b.items.filter((i) => i.done).length}/${b.items.length}` : '';
}

const summary = computed(() => {
  const blocks = day.value.blocks;
  const kept = blocks.filter((b) => b.status === 'done' || b.status === 'min').length;
  return { kept, total: blocks.length, score: dayScore(day.value) };
});
</script>

<template>
  <div class="dayview">
    <!-- Week strip: jump to any day -->
    <nav class="strip" aria-label="Days of this week">
      <button
        v-for="(d, i) in week.days"
        :key="d.date"
        :class="{ active: i === p.dayIndex.value, today: d.date === p.today.value }"
        :aria-current="i === p.dayIndex.value ? 'date' : undefined"
        @click="p.dayIndex.value = i"
      >
        <span class="small">{{ fmt(d.date, { weekday: 'short' }) }}</span>
        <strong>{{ fmt(d.date, { day: 'numeric' }) }}</strong>
        <span class="meter"><span :style="{ width: `${dayScore(d) * 100}%` }" /></span>
      </button>
    </nav>

    <!-- Day summary -->
    <header class="summary">
      <div>
        <h2>{{ fmt(day.date, { weekday: 'long', day: 'numeric', month: 'long' }) }}</h2>
        <p class="small muted">
          <template v-if="summary.total">{{ summary.kept }} of {{ summary.total }} blocks done</template>
          <template v-else>Nothing planned</template>
          <template v-if="day.date === p.today.value"> · Today</template>
        </p>
      </div>
      <strong class="pct">{{ Math.round(summary.score * 100) }}%</strong>
    </header>
    <div class="bar"><span :style="{ width: `${summary.score * 100}%` }" /></div>

    <!-- Blocks -->
    <section
      v-for="b in day.blocks"
      :key="b.id"
      class="dblock"
      :class="[b.status, { open: open.has(b.id) }]"
    >
      <header class="dhead" @click="toggleOpen(b.id)">
        <button
          class="check"
          :class="{ on: b.status === 'done', half: b.status === 'min' }"
          :title="b.status === 'done' ? 'Mark as not done' : 'Mark block as done'"
          @click.stop="toggleBlock(b)"
        />
        <div class="dtitle">
          <span class="small muted">{{ [b.time, AREAS[b.area]].filter(Boolean).join(' · ') }}</span>
          <span class="name">{{ b.title }}</span>
        </div>
        <span class="small muted prog">{{ progress(b) }}</span>
        <button class="btn small" :class="{ solid: editing.has(b.id) }" @click.stop="edit(b)">
          {{ editing.has(b.id) ? 'Done' : 'Edit' }}
        </button>
        <span class="chev" :class="{ up: open.has(b.id) }" aria-hidden="true">›</span>
      </header>

      <div v-if="open.has(b.id)" class="dbody">
        <BlockDetails
          :day="p.dayIndex.value"
          :block-id="b.id"
          :editing="editing.has(b.id)"
          sets-open
          @deleted="stopEditing(b.id)"
        />
      </div>
    </section>

    <button class="add" @click="addBlock">+ Add block</button>

    <!-- Sunday is review day: the weekly review lives here too. -->
    <ReviewSection v-if="p.dayIndex.value === 6" />
  </div>
</template>

<style scoped>
.dayview {
  max-width: 720px;
  margin: 0 auto;
}

/* Week strip */
.strip {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
  margin-bottom: 18px;
}

.strip button {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 8px 0 9px;
  border-radius: var(--radius);
  color: var(--muted);
}

.strip button:hover {
  background: var(--hover);
}

.strip button.active {
  background: var(--surface);
  color: var(--text);
  box-shadow: var(--shadow), 0 0 0 1px var(--line);
}

.strip button.today strong {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.strip strong {
  font-size: 16px;
  font-weight: 600;
}

.meter {
  width: 60%;
  height: 3px;
  margin-top: 3px;
  background: var(--line);
  border-radius: 2px;
  overflow: hidden;
}

.meter span {
  display: block;
  height: 100%;
  background: var(--done);
}

/* Summary */
.summary {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}

h2 {
  font-size: 22px;
  margin: 0;
  letter-spacing: -0.01em;
}

.summary p {
  margin: 2px 0 0;
}

.pct {
  font-size: 22px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.bar {
  height: 4px;
  background: var(--line);
  border-radius: 2px;
  margin: 12px 0 18px;
  overflow: hidden;
}

.bar span {
  display: block;
  height: 100%;
  background: var(--done);
  transition: width 0.3s;
}

/* Blocks */
.dblock {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  margin-bottom: 10px;
  transition: background 0.15s, border-color 0.15s;
}

.dblock.done {
  background: var(--done-bg);
  border-color: var(--done-line);
}

.dblock.min {
  border-color: var(--done-line);
  border-style: dashed;
}

.dblock.skip {
  opacity: 0.55;
}

.dblock.skip .name {
  text-decoration: line-through;
}

.dhead {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 14px;
  cursor: pointer;
  min-height: 64px;
}

.dtitle {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.name {
  font-size: 16px;
  font-weight: 500;
  overflow-wrap: anywhere;
}

.prog {
  white-space: nowrap;
}

.dblock.min .prog {
  color: var(--done);
}

.chev {
  color: var(--faint);
  font-size: 18px;
  transition: transform 0.15s;
  width: 12px;
  text-align: center;
}

.chev.up {
  transform: rotate(90deg);
}

.dbody {
  padding: 4px 16px 14px 48px;
  border-top: 1px solid var(--line);
}

.dblock.done .dbody {
  border-top-color: var(--done-line);
}

.add {
  width: 100%;
  padding: 12px;
  border: 1px dashed var(--line);
  border-radius: var(--radius);
  color: var(--muted);
  margin-top: 4px;
}

.add:hover {
  color: var(--text);
  border-color: var(--faint);
}

@media (max-width: 640px) {
  .strip {
    gap: 2px;
  }
  .dbody {
    padding: 4px 12px 12px 14px;
  }
  .dhead {
    gap: 10px;
    padding: 12px;
  }
}
</style>
