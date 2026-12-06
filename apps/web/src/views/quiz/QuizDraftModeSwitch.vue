<script setup lang="ts">
import { useDraft } from '@/composables/use-draft-context';
import type { DraftMode } from '@/composables/use-quiz-draft';

/**
 * 草稿展示方式：侧边抽屉 / 直接在题目上写。
 *
 * 两个模式共用同一份笔画（store 里按题 id 存），所以来回切不丢线；
 * 选项做成两段式按钮，当前段有描边 + 底色，并且 aria-pressed 同步。
 */
const { mode, setMode } = useDraft();

const OPTIONS: { value: DraftMode; label: string; hint: string }[] = [
  { value: 'side', label: '侧边草稿', hint: '右侧抽屉里演算，不挡题目' },
  { value: 'annotate', label: '在题目上写', hint: '直接在题干与选项上圈画' },
];
</script>

<template>
  <div class="draft-mode" role="group" aria-label="草稿展示方式">
    <button
      v-for="option in OPTIONS"
      :key="option.value"
      class="draft-mode__btn"
      :class="{ 'draft-mode__btn--on': mode === option.value }"
      type="button"
      :title="option.hint"
      :aria-label="`${option.label}（${option.hint}）`"
      :aria-pressed="mode === option.value"
      @click="setMode(option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<style scoped>
.draft-mode {
  display: flex;
  gap: var(--mc-space-1);
  padding: var(--mc-space-1);
  border: 1px solid var(--mc-border);
  border-radius: var(--mc-radius-xs);
  background: var(--mc-bg-sunken);
}

.draft-mode__btn {
  flex: 1;
  min-height: 28px;
  padding: 0 var(--mc-space-2);
  border: 1px solid transparent;
  border-radius: var(--mc-radius-xs);
  background: transparent;
  color: var(--mc-text-muted);
  font: inherit;
  font-size: var(--mc-text-xs);
  cursor: pointer;
  white-space: nowrap;
  transition: var(--mc-transition-colors);
}

@media (hover: hover) and (pointer: fine) {
  .draft-mode__btn:hover {
    color: var(--mc-text);
  }
}

.draft-mode__btn:focus-visible {
  outline: var(--mc-focus-ring-width) solid var(--mc-primary);
  outline-offset: var(--mc-focus-ring-offset);
}

.draft-mode__btn--on {
  border-color: var(--mc-border-strong);
  background: var(--mc-bg-elevated);
  color: var(--mc-text);
  font-weight: var(--mc-font-semibold);
}

@media (max-width: 1023px) {
  .draft-mode__btn {
    min-height: var(--mc-touch-target-mobile);
    font-size: var(--mc-text-sm);
  }
}
</style>
