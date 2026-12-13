<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { usePlanner } from '../planner';
import { fmt } from '../dates';
import BlockDetails from './BlockDetails.vue';

const props = defineProps<{ day: number; blockId: string; startEditing?: boolean }>();
const emit = defineEmits<{ close: [] }>();

const p = usePlanner();
const block = computed(() => p.week.value?.days[props.day]?.blocks.find((b) => b.id === props.blockId));
const date = computed(() => p.week.value?.days[props.day]?.date ?? '');
const editing = ref(!!props.startEditing);

const onKey = (e: KeyboardEvent) => e.key === 'Escape' && emit('close');
onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <div class="backdrop" @click="emit('close')" />
  <aside v-if="block" class="panel" role="dialog" :aria-label="block.title">
    <header class="bar">
      <button class="btn" title="Close" @click="emit('close')">✕</button>
      <span class="small muted">{{ fmt(date, { weekday: 'long', day: 'numeric', month: 'short' }) }}</span>
      <button class="btn" :class="{ solid: editing }" @click="editing = !editing">{{ editing ? 'Done' : 'Edit' }}</button>
    </header>

    <div class="scroll">
      <BlockDetails :day="day" :block-id="blockId" :editing="editing" show-title @deleted="emit('close')" />
    </div>
  </aside>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  background: rgb(0 0 0 / 18%);
  z-index: 20;
}

.panel {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(460px, 100vw);
  background: var(--surface);
  border-left: 1px solid var(--line);
  box-shadow: -8px 0 30px rgb(0 0 0 / 10%);
  z-index: 21;
  display: flex;
  flex-direction: column;
  animation: slide 0.18s ease-out;
}

@keyframes slide {
  from {
    transform: translateX(24px);
    opacity: 0;
  }
}

.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-bottom: 1px solid var(--line);
}

.scroll {
  overflow-y: auto;
  padding: 16px 18px 40px;
  flex: 1;
}

</style>
