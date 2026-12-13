<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue';
import { usePlanner } from '../planner';
import { fmt } from '../dates';
import { dayScore } from '../stats';
import { AREAS, type Block } from '../types';
import BlockPanel from './BlockPanel.vue';
import ReviewSection from './ReviewSection.vue';

const p = usePlanner();
const emit = defineEmits<{ 'open-day': [index: number] }>();
const week = computed(() => p.week.value!);

const open = ref<{ day: number; blockId: string; edit: boolean } | null>(null);

function addBlock(day: number) {
  const blockId = p.addBlock(day);
  open.value = { day, blockId, edit: true };
}

function progress(b: Block) {
  if (!b.items.length) return '';
  return `${b.items.filter((i) => i.done).length}/${b.items.length}`;
}

const dayEls = ref<HTMLElement[]>([]);
onMounted(async () => {
  await nextTick();
  const i = week.value.days.findIndex((d) => d.date === p.today.value);
  if (i > 0 && window.innerWidth <= 900) dayEls.value[i]?.scrollIntoView({ block: 'start' });
});
</script>

<template>
  <div class="week">
    <section
      v-for="(day, d) in week.days"
      :key="day.date"
      ref="dayEls"
      class="day"
      :class="{ today: day.date === p.today.value }"
    >
      <header class="day-head" title="Open this day" @click="emit('open-day', d)">
        <span class="dow">{{ fmt(day.date, { weekday: 'short' }) }}</span>
        <span class="num">{{ fmt(day.date, { day: 'numeric' }) }}</span>
        <span class="pct small muted">{{ Math.round(dayScore(day) * 100) }}%</span>
      </header>

      <article
        v-for="b in day.blocks"
        :key="b.id"
        class="card"
        :class="b.status"
        tabindex="0"
        @click="open = { day: d, blockId: b.id, edit: false }"
        @keydown.enter="open = { day: d, blockId: b.id, edit: false }"
      >
        <button
          class="check"
          :class="{ on: b.status === 'done', half: b.status === 'min' }"
          :title="b.status === 'done' ? 'Mark as not done' : 'Mark block as done'"
          @click.stop="p.toggleBlock(d, b.id)"
        />
        <div class="card-body">
          <div class="meta small">
            <span>{{ b.time }}</span>
            <span>{{ AREAS[b.area] }}</span>
          </div>
          <div class="title">{{ b.title }}</div>
          <div v-if="b.status === 'min'" class="small tag">Minimum</div>
          <div v-else-if="b.status === 'skip'" class="small tag">Skipped</div>
          <div v-else-if="progress(b)" class="small muted">{{ progress(b) }}</div>
        </div>
      </article>

      <button class="add small" @click="addBlock(d)">+ Add</button>
    </section>
  </div>

  <ReviewSection />

  <BlockPanel v-if="open" :key="open.blockId" :day="open.day" :block-id="open.blockId" :start-editing="open.edit" @close="open = null" />
</template>

<style scoped>
.week {
  display: grid;
  grid-template-columns: repeat(7, minmax(150px, 1fr));
  gap: 10px;
  overflow-x: auto;
}

.day {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.day-head {
  cursor: pointer;
  border-radius: 6px 6px 0 0;
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding: 4px 4px 6px;
  border-bottom: 2px solid transparent;
}

.day-head:hover .dow {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.today .day-head {
  border-bottom-color: var(--text);
}

.dow {
  font-weight: 600;
}

.num {
  color: var(--muted);
}

.today .num {
  color: var(--text);
  font-weight: 600;
}

.pct {
  margin-left: auto;
}

.card {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 16px 13px;
  min-height: 116px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s;
  outline: none;
}

.card:hover,
.card:focus-visible {
  border-color: var(--faint);
}

.card.done {
  background: var(--done-bg);
  border-color: var(--done-line);
}

.card.min {
  border-color: var(--done-line);
  border-style: dashed;
}

.card.skip {
  opacity: 0.5;
}

.card.skip .title {
  text-decoration: line-through;
}

.card-body {
  min-width: 0;
  flex: 1;
}

.meta {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  color: var(--muted);
}

.title {
  font-weight: 500;
  margin: 6px 0 6px;
  overflow-wrap: anywhere;
}

.tag {
  color: var(--done);
}

.skip .tag {
  color: var(--muted);
}

.add {
  align-self: flex-start;
  color: var(--faint);
  padding: 4px 6px;
  border-radius: 6px;
}

.add:hover {
  color: var(--text);
  background: var(--hover);
}

@media (max-width: 900px) {
  .week {
    grid-template-columns: 1fr;
    gap: 22px;
  }
  .day {
    scroll-margin-top: 110px;
  }
}
</style>
