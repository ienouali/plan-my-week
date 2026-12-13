<script setup lang="ts">
import { computed, provide, ref } from 'vue';
import { useStorage } from '@storage-persist/vue';
import { createPlanner, PLANNER } from './planner';
import { useTheme, type ThemeChoice } from './theme';
import { fmt, weekLabel } from './dates';
import { exportCsv, exportJson, importData, parseBackup } from './backup';
import DayView from './components/DayView.vue';
import WeekView from './components/WeekView.vue';
import StatsView from './components/StatsView.vue';

const planner = createPlanner();
provide(PLANNER, planner);

const theme = useTheme();
const themes: { value: ThemeChoice; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

type View = 'day' | 'week' | 'stats';
// Remembered per device. Phones start on the day view, larger screens on the week.
const tab = useStorage<View>('view', window.innerWidth < 900 ? 'day' : 'week');
const views: { value: View; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'stats', label: 'Stats' },
];

const dayMode = computed(() => tab.value === 'day');
const title = computed(() => {
  const w = planner.week.value;
  if (!w) return 'Plan My Week';
  if (dayMode.value) return fmt(w.days[planner.dayIndex.value].date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  return weekLabel(w.id);
});
const canGo = (dir: -1 | 1) =>
  dayMode.value ? planner.canGoDay(dir) : dir === -1 ? planner.position.value > 0 : !planner.isLast.value;
const go = (dir: -1 | 1) => (dayMode.value ? planner.goDay(dir) : planner.go(dir));

function openDay(index: number) {
  planner.dayIndex.value = index;
  tab.value = 'day';
}
const menuOpen = ref(false);
const toast = ref('');
const fileInput = ref<HTMLInputElement>();

function notify(message: string) {
  toast.value = message;
  setTimeout(() => toast.value === message && (toast.value = ''), 3500);
}

async function run(action: () => Promise<void> | void, done?: string) {
  menuOpen.value = false;
  try {
    await action();
    if (done) notify(done);
  } catch (e) {
    notify(e instanceof Error ? e.message : String(e));
  }
}

async function onImport(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  await run(async () => {
    const data = parseBackup(await file.text());
    if (!confirm('Replace all data in this browser with this backup?')) throw new Error('Import cancelled.');
    await importData(planner.storage, data);
  }, 'Backup imported.');
}
</script>

<template>
  <header class="top">
    <div class="nav">
      <button class="btn arrow" :disabled="!canGo(-1)" :title="dayMode ? 'Previous day' : 'Previous week'" @click="go(-1)">‹</button>
      <h1>{{ title }}</h1>
      <button class="btn arrow" :disabled="!canGo(1)" :title="dayMode ? 'Next day' : 'Next week'" @click="go(1)">›</button>
      <button class="btn small" @click="planner.goToday()">Today</button>
    </div>

    <nav class="tabs">
      <button v-for="v in views" :key="v.value" :class="{ active: tab === v.value }" @click="tab = v.value">{{ v.label }}</button>
    </nav>

    <div class="menu">
      <button class="btn" title="More" @click="menuOpen = !menuOpen">•••</button>
      <!-- In <body>: the header's blur would otherwise confine this layer to the header. -->
      <Teleport to="body">
        <div v-if="menuOpen" class="menu-backdrop" @click="menuOpen = false" />
      </Teleport>
      <div v-if="menuOpen" class="menu-list">
        <button v-if="planner.isLast.value" @click="run(planner.newWeek, 'New week created from this one.')">New week</button>
        <hr v-if="planner.isLast.value" />
        <button @click="run(() => exportJson(planner.storage), 'Backup saved.')">Export backup (JSON)</button>
        <button @click="(menuOpen = false), fileInput?.click()">Import backup…</button>
        <button @click="run(async () => exportCsv(await planner.loadAllWeeks()))">Export for Excel (CSV)</button>
        <hr />
        <div class="theme" role="radiogroup" aria-label="Theme">
          <button
            v-for="t in themes"
            :key="t.value"
            role="radio"
            :aria-checked="theme === t.value"
            :class="{ active: theme === t.value }"
            @click="theme = t.value"
          >
            {{ t.label }}
          </button>
        </div>
      </div>
      <input ref="fileInput" type="file" accept="application/json,.json" hidden @change="onImport" />
    </div>
  </header>

  <main>
    <p v-if="planner.weekError.value" class="center muted">Could not read saved data: {{ planner.weekError.value.message }}</p>
    <p v-else-if="!planner.ready.value" class="center muted">Loading…</p>
    <template v-else>
      <DayView v-if="tab === 'day'" />
      <WeekView v-else-if="tab === 'week'" @open-day="openDay" />
      <StatsView v-else />
    </template>
  </main>

  <Transition name="fade">
    <div v-if="toast" class="toast">{{ toast }}</div>
  </Transition>
</template>

<style scoped>
.top {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 20px;
  background: color-mix(in srgb, var(--bg) 88%, transparent);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--line);
}

.nav {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

h1 {
  font-size: 16px;
  font-weight: 600;
  margin: 0 6px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.arrow {
  font-size: 20px;
  line-height: 1;
  padding: 2px 10px 4px;
}

.arrow:disabled {
  opacity: 0.25;
  cursor: default;
  background: none;
}

.tabs {
  display: flex;
  background: var(--hover);
  border-radius: 9px;
  padding: 3px;
}

.tabs button {
  padding: 5px 14px;
  border-radius: 7px;
  color: var(--muted);
}

.tabs button.active {
  background: var(--surface);
  color: var(--text);
  box-shadow: 0 1px 3px rgb(0 0 0 / 8%);
}

.menu {
  position: relative;
}



.menu-list {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  min-width: 220px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  box-shadow: 0 8px 24px rgb(0 0 0 / 12%);
  padding: 4px;
  display: flex;
  flex-direction: column;
}

.menu-list button {
  text-align: left;
  padding: 8px 10px;
  border-radius: 6px;
}

.menu-list button:hover {
  background: var(--hover);
}

.theme {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  background: var(--hover);
  border-radius: 8px;
  padding: 3px;
  margin: 2px 4px 4px;
}

.menu-list .theme button {
  text-align: center;
  padding: 5px 0;
  color: var(--muted);
}

.menu-list .theme button.active {
  background: var(--surface);
  color: var(--text);
  box-shadow: 0 1px 3px rgb(0 0 0 / 8%);
}

.menu-list .theme button:hover:not(.active) {
  background: none;
  color: var(--text);
}

.menu-list hr {
  border: 0;
  border-top: 1px solid var(--line);
  margin: 4px 0;
}

main {
  padding: 16px 20px 40px;
}

.center {
  text-align: center;
  margin-top: 80px;
}

.toast {
  position: fixed;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  background: var(--text);
  color: var(--surface);
  padding: 10px 16px;
  border-radius: 10px;
  z-index: 50;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (max-width: 640px) {
  .top {
    flex-wrap: wrap;
    padding: 8px 12px;
    gap: 6px;
  }
  .nav {
    flex-basis: 100%;
    order: -1;
  }
  .tabs {
    flex: 1;
  }
  .tabs button {
    flex: 1;
  }
  main {
    padding: 12px 12px 40px;
  }
}

:global(.menu-backdrop) {
  position: fixed;
  inset: 0;
  z-index: 9;
}
</style>
