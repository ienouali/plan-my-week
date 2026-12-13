<script setup lang="ts">
import { computed, ref } from 'vue';
import { usePlanner } from '../planner';
import { fmt } from '../dates';
import { AREAS, STATUSES, type Item, type Status } from '../types';

/** Everything inside a block: status, tasks, exercises and sets, notes, editing. */
const props = defineProps<{
  day: number;
  blockId: string;
  editing: boolean;
  /** Show the title and time when not editing (the day view shows them in its own header). */
  showTitle?: boolean;
  /** Open every exercise's sets at first. */
  setsOpen?: boolean;
}>();
const emit = defineEmits<{ deleted: [] }>();

const p = usePlanner();
const block = computed(() => p.week.value?.days[props.day]?.blocks.find((b) => b.id === props.blockId));

// Items whose sets were opened or closed by hand, the opposite of the default.
const toggled = ref(new Set<string>());
const isOpen = (id: string) => !!props.setsOpen !== toggled.value.has(id);
const toggleExpand = (id: string) => {
  const next = new Set(toggled.value);
  next.has(id) ? next.delete(id) : next.add(id);
  toggled.value = next;
};

const copying = ref(false);
const copyTo = ref<number[]>([]);

const num = (e: Event) => {
  const v = (e.target as HTMLInputElement).value.trim().replace(',', '.');
  return v === '' || Number.isNaN(Number(v)) ? null : Number(v);
};

const setsDone = (i: Item) => `${i.sets!.filter((s) => s.done).length}/${i.sets!.length}`;

// Shortcuts bound to this block
const b = () => [props.day, props.blockId] as const;
const updateItem = (itemId: string, patch: Partial<Item>) => p.updateItem(...b(), itemId, patch);

function remove() {
  if (confirm(`Delete “${block.value?.title}”?`)) {
    p.deleteBlock(...b());
    emit('deleted');
  }
}

function applyCopy() {
  if (copyTo.value.length) p.copyBlockTo(...b(), copyTo.value);
  copying.value = false;
  copyTo.value = [];
}
</script>

<template>
  <div v-if="block" class="details">
  <!-- Title, time, area -->
  <template v-if="editing">
    <input v-model.lazy="block.title" class="title-input" placeholder="Title" />
    <div class="row-fields">
      <input v-model.lazy="block.time" type="time" />
      <select v-model="block.area">
        <option v-for="(label, key) in AREAS" :key="key" :value="key">{{ label }}</option>
      </select>
    </div>
  </template>
  <template v-else-if="showTitle">
    <h2>{{ block.title }}</h2>
    <p class="small muted sub">{{ [block.time, AREAS[block.area]].filter(Boolean).join(' · ') }}</p>
  </template>

  <!-- Status -->
  <div class="segmented">
    <button
      v-for="(label, key) in STATUSES"
      :key="key"
      :class="{ active: block.status === key, [key]: true }"
      @click="p.setStatus(...b(), key as Status)"
    >
      {{ label }}
    </button>
  </div>

  <!-- Items -->
  <ul class="items">
    <li v-for="(item, n) in block.items" :key="item.id" class="item">
      <div class="item-row">
        <button class="check" :class="{ on: item.done }" @click="p.toggleItem(...b(), item.id)" />

        <div v-if="editing" class="item-edit">
          <input v-model.lazy="item.name" placeholder="Name" />
          <input v-model.lazy="item.detail" class="small" placeholder="Detail" />
        </div>
        <div v-else class="item-text" @click="item.sets?.length ? toggleExpand(item.id) : p.toggleItem(...b(), item.id)">
          <span :class="{ struck: item.done && !item.sets?.length }">{{ item.name }}</span>
          <span v-if="item.detail" class="small muted">{{ item.detail }}</span>
        </div>

        <label v-if="item.unit && !editing" class="amount">
          <input
            inputmode="decimal"
            :value="item.amount ?? ''"
            placeholder="–"
            @change="updateItem(item.id, { amount: num($event) })"
          />
          <span class="small muted">{{ item.unit }}</span>
        </label>

        <button v-if="item.sets?.length && !editing" class="btn small" @click="toggleExpand(item.id)">
          {{ setsDone(item) }} <span class="chev" :class="{ open: isOpen(item.id) }">›</span>
        </button>

        <div v-if="editing" class="tools">
          <button class="btn small" title="Move up" :disabled="n === 0" @click="p.moveItem(...b(), item.id, -1)">↑</button>
          <button class="btn small" title="Move down" :disabled="n === block.items.length - 1" @click="p.moveItem(...b(), item.id, 1)">↓</button>
          <button class="btn small danger" title="Delete" @click="p.deleteItem(...b(), item.id)">✕</button>
        </div>
      </div>

      <!-- Sets -->
      <div v-if="item.sets && (isOpen(item.id) || editing)" class="sets">
        <div v-for="(s, si) in item.sets" :key="s.id" class="set" :class="{ done: s.done }">
          <button class="check sm" :class="{ on: s.done }" @click="p.toggleSet(...b(), item.id, s.id)" />
          <span class="small muted set-n">Set {{ si + 1 }}</span>
          <input
            class="kg"
            inputmode="decimal"
            :value="s.kg ?? ''"
            :placeholder="p.lastTime(day, block.area, item.name, si).split(' × ')[0] || 'kg'"
            @change="p.updateSet(...b(), item.id, s.id, { kg: num($event) })"
          />
          <span class="small muted">kg ×</span>
          <input
            class="reps"
            inputmode="numeric"
            :value="s.reps ?? ''"
            :placeholder="s.target"
            @change="p.updateSet(...b(), item.id, s.id, { reps: num($event) })"
          />
          <input
            v-if="editing"
            v-model.lazy="s.target"
            class="target small"
            title="Target reps"
          />
          <span v-else class="small faint last">{{ p.lastTime(day, block.area, item.name, si) && `last ${p.lastTime(day, block.area, item.name, si)}` }}</span>
          <button v-if="editing" class="btn small danger" title="Delete set" @click="p.deleteSet(...b(), item.id, s.id)">✕</button>
        </div>
        <button class="btn small add-set" @click="p.addSet(...b(), item.id)">+ Set</button>
      </div>
    </li>
  </ul>

  <p v-if="!block.items.length && !editing" class="small muted empty">No details yet. Tap Edit to add tasks or exercises.</p>

  <div v-if="editing" class="add-row">
    <button class="btn" @click="p.addItem(...b(), 'task')">+ Task</button>
    <button class="btn" @click="p.addItem(...b(), 'exercise')">+ Exercise</button>
  </div>

  <textarea
    class="note"
    rows="2"
    v-model.lazy="block.note"
    placeholder="Notes…"
  />

  <!-- Block actions -->
  <div v-if="editing" class="block-actions">
    <button class="btn" @click="p.moveBlock(...b(), -1)">↑ Move up</button>
    <button class="btn" @click="p.moveBlock(...b(), 1)">↓ Move down</button>
    <button class="btn" @click="p.sortDay(day)">Sort day by time</button>
    <button class="btn" @click="copying = !copying">Copy to…</button>
    <button class="btn danger" @click="remove">Delete block</button>
  </div>

  <div v-if="editing && copying" class="copy">
    <label v-for="(d, i) in p.week.value?.days" :key="d.date" :class="{ disabled: i === day }">
      <input v-model="copyTo" type="checkbox" :value="i" :disabled="i === day" />
      {{ fmt(d.date, { weekday: 'short' }) }}
    </label>
    <button class="btn solid small" @click="applyCopy">Copy</button>
  </div>
  </div>
</template>

<style scoped>
h2 {
  font-size: 20px;
  margin: 0;
}

.sub {
  margin: 2px 0 14px;
}

.title-input {
  font-size: 20px;
  font-weight: 600;
  width: 100%;
  border-color: var(--line);
}

.row-fields {
  display: flex;
  gap: 8px;
  margin: 8px 0 14px;
}

.row-fields > * {
  border-color: var(--line);
}

.segmented {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  background: var(--hover);
  border-radius: 9px;
  padding: 3px;
  margin-bottom: 14px;
}

.segmented button {
  padding: 6px 0;
  border-radius: 7px;
  color: var(--muted);
  font-size: 13px;
}

.segmented button.active {
  background: var(--surface);
  color: var(--text);
  box-shadow: 0 1px 3px rgb(0 0 0 / 8%);
}

.segmented button.active.done,
.segmented button.active.min {
  color: var(--done);
}

.items {
  list-style: none;
  margin: 0;
  padding: 0;
}

.item {
  border-bottom: 1px solid var(--line);
}

.item-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 0;
  min-height: 46px;
}

.item-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  cursor: pointer;
}

.struck {
  color: var(--muted);
  text-decoration: line-through;
}

.item-edit {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.item-edit input {
  width: 100%;
  padding: 2px 6px;
}

.amount {
  display: flex;
  align-items: center;
  gap: 2px;
}

.amount input {
  width: 48px;
  text-align: right;
  border-color: var(--line);
}

.chev {
  display: inline-block;
  transition: transform 0.15s;
}

.chev.open {
  transform: rotate(90deg);
}

.tools {
  display: flex;
}

.tools .btn {
  padding: 4px 7px;
}

.tools .btn:disabled {
  opacity: 0.25;
}

.sets {
  padding: 0 0 10px 30px;
}

.set {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 3px 0;
}

.set-n {
  width: 38px;
}

.set input {
  border-color: var(--line);
  text-align: center;
}

.kg {
  width: 56px;
}

.reps {
  width: 46px;
}

.target {
  width: 56px;
}

.faint {
  color: var(--faint);
}

.last {
  margin-left: 4px;
}

.add-set {
  margin-top: 2px;
}

.empty {
  margin: 20px 0;
}

.add-row {
  display: flex;
  gap: 4px;
  margin: 8px 0;
}

.note {
  width: 100%;
  margin-top: 12px;
  resize: vertical;
  border-color: var(--line);
}

.block-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}

.copy {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
  padding: 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
}

.copy label {
  display: flex;
  align-items: center;
  gap: 4px;
}

.copy .disabled {
  opacity: 0.4;
}

@media (max-width: 640px) {
  .panel {
    border-left: 0;
  }
}
</style>
