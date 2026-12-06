<script setup lang="ts">
import { useDraft } from '@/composables/use-draft-context';
import type { DraftFontSize } from '@/composables/use-quiz-draft';

/**
 * 文字字号三档：14 / 18 / 24px。
 *
 * 只在文字工具激活时占「笔宽」的位置，按钮直接写像素值，选哪档一眼能看出大小；
 * 默认 18px —— 14px 在 390 宽的题上偏小，24px 适合写结论。
 */
const { fontSize, setFontSize } = useDraft();

const SIZES: { value: DraftFontSize; label: string }[] = [
  { value: 14, label: '小' },
  { value: 18, label: '中' },
  { value: 24, label: '大' },
];
</script>

<template>
  <div class="draft-fonts" role="group" aria-label="文字字号">
    <button
      v-for="item in SIZES"
      :key="item.value"
      class="draft-fonts__btn"
      type="button"
      :aria-label="`${item.label}字号（${item.value} 像素）`"
      :aria-pressed="fontSize === item.value"
      :title="`${item.label}字号 ${item.value}px`"
      @click="setFontSize(item.value)"
    >
      {{ item.value }}
    </button>
  </div>
</template>

<style scoped>
.draft-fonts {
  display: flex;
  align-items: center;
  gap: var(--mc-space-1);
  padding: 1px;
  border: 1px solid var(--mc-border);
  border-radius: var(--mc-radius-pill);
  background: var(--mc-bg-elevated);
}

.draft-fonts__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 40px;
  min-height: 28px;
  padding: 0 var(--mc-space-2);
  border: 0;
  border-radius: var(--mc-radius-pill);
  background: transparent;
  color: var(--mc-text-muted);
  font: inherit;
  font-size: var(--mc-text-xs);
  font-variant-numeric: tabular-nums;
  line-height: var(--mc-leading-tight);
  cursor: pointer;
  transition: var(--mc-transition-colors);
}

.draft-fonts__btn[aria-pressed='true'] {
  background: var(--mc-primary-soft);
  color: var(--mc-primary-fg);
}

.draft-fonts__btn:focus-visible {
  outline: var(--mc-focus-ring-width) solid var(--mc-primary);
  outline-offset: var(--mc-focus-ring-offset);
}

@media (max-width: 1023px) {
  .draft-fonts {
    gap: 0;
    padding: 0;
    border: 0;
    background: transparent;
  }

  .draft-fonts__btn {
    min-width: var(--mc-touch-target-mobile);
    min-height: var(--mc-touch-target-mobile);
    padding: 0;
    font-size: var(--mc-text-sm);
  }
}
</style>
