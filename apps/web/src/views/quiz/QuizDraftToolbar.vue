<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import Icon from '@/components/Icon.vue';
import type { DraftTool } from '@/composables/use-draft-canvas';

/**
 * 草稿工具条：笔 / 橡皮 / 撤销 / 清空。
 * 「清空」做行内二次确认（3 秒内再点一次），不弹原生 confirm，也不打断手写。
 */
const props = defineProps<{
  tool: DraftTool;
  canUndo: boolean;
  canClear: boolean;
}>();

const emit = defineEmits<{
  'select-tool': [tool: DraftTool];
  undo: [];
  clear: [];
}>();

const armed = ref(false);
let timer: number | undefined;

function disarm(): void {
  armed.value = false;
  if (timer !== undefined) {
    window.clearTimeout(timer);
    timer = undefined;
  }
}

function onClear(): void {
  if (!props.canClear) return;
  if (!armed.value) {
    armed.value = true;
    timer = window.setTimeout(disarm, 3000);
    return;
  }
  disarm();
  emit('clear');
}

// 切到没有笔画的题或笔画被清空后，确认态自动作废
watch(
  () => props.canClear,
  (can) => {
    if (!can) disarm();
  },
);

onBeforeUnmount(disarm);
</script>

<template>
  <div class="draft-tools" role="toolbar" aria-label="草稿工具">
    <button
      class="draft-tools__btn"
      :class="{ 'draft-tools__btn--on': tool === 'pen' }"
      type="button"
      aria-label="画笔"
      :aria-pressed="tool === 'pen'"
      @click="emit('select-tool', 'pen')"
    >
      <Icon name="pen-line" :size="14" />
      <span>笔</span>
    </button>

    <button
      class="draft-tools__btn"
      :class="{ 'draft-tools__btn--on': tool === 'eraser' }"
      type="button"
      aria-label="橡皮（整条擦除）"
      :aria-pressed="tool === 'eraser'"
      @click="emit('select-tool', 'eraser')"
    >
      <Icon name="eraser" :size="14" />
      <span>橡皮</span>
    </button>

    <button class="draft-tools__btn" type="button" aria-label="撤销上一步" :disabled="!canUndo" @click="emit('undo')">
      <Icon name="undo" :size="14" />
      <span>撤销</span>
    </button>

    <button
      class="draft-tools__btn"
      :class="{ 'draft-tools__btn--danger': armed }"
      type="button"
      :aria-label="armed ? '确认清空草稿' : '清空草稿'"
      :disabled="!canClear"
      @click="onClear"
    >
      <Icon name="trash" :size="14" />
      <span>{{ armed ? '确认清空' : '清空' }}</span>
    </button>
  </div>
</template>

<style scoped>
.draft-tools {
  display: flex;
  gap: var(--mc-space-1);
  padding: var(--mc-space-3) var(--mc-space-5);
}

.draft-tools__btn {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--mc-space-1);
  min-width: 0;
  min-height: 36px;
  padding: 0 var(--mc-space-1);
  border: 1px solid var(--mc-border);
  border-radius: var(--mc-radius-xs);
  background: var(--mc-bg-elevated);
  color: var(--mc-text-secondary);
  font: inherit;
  font-size: var(--mc-text-xs);
  cursor: pointer;
  white-space: nowrap;
  transition: var(--mc-transition-colors);
}

@media (hover: hover) and (pointer: fine) {
  .draft-tools__btn:hover:not(:disabled) {
    background: var(--mc-bg-hover);
    color: var(--mc-text);
  }
}

.draft-tools__btn:focus-visible {
  outline: var(--mc-focus-ring-width) solid var(--mc-primary);
  outline-offset: var(--mc-focus-ring-offset);
}

.draft-tools__btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.draft-tools__btn--on {
  border-color: var(--mc-primary-border);
  background: var(--mc-primary-soft);
  color: var(--mc-primary-fg);
}

.draft-tools__btn--danger {
  border-color: var(--mc-danger);
  background: var(--mc-danger-soft);
  color: var(--mc-danger-fg);
}

@media (max-width: 1023px) {
  .draft-tools {
    padding: var(--mc-space-3) var(--mc-space-4);
  }

  .draft-tools__btn {
    min-height: var(--mc-touch-target-mobile);
    font-size: var(--mc-text-sm);
  }
}
</style>
