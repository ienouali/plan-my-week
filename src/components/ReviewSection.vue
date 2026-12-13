<script setup lang="ts">
import { computed } from 'vue';
import { usePlanner } from '../planner';
import type { Review } from '../types';

const p = usePlanner();
const week = computed(() => p.week.value!);

const fields: { key: keyof Review; label: string }[] = [
  { key: 'completed', label: 'What did I complete?' },
  { key: 'blocked', label: 'What blocked me?' },
  { key: 'change', label: 'What do I change next week?' },
  { key: 'wins', label: 'Wins of the week' },
];
</script>

<template>
  <details class="review">
    <summary>Weekly review</summary>
    <div class="grid">
      <label v-for="f in fields" :key="f.key">
        <span class="small muted">{{ f.label }}</span>
        <textarea v-model.lazy="week.review[f.key]" rows="3" />
      </label>
    </div>
  </details>
</template>

<style scoped>
.review {
  margin-top: 28px;
  max-width: 900px;
}

summary {
  cursor: pointer;
  font-weight: 600;
  padding: 6px 0;
  color: var(--muted);
}

.review[open] summary {
  color: var(--text);
}

.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-top: 8px;
}

label {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

textarea {
  border-color: var(--line);
  background: var(--surface);
  resize: vertical;
}

@media (max-width: 640px) {
  .grid {
    grid-template-columns: 1fr;
  }
}
</style>
