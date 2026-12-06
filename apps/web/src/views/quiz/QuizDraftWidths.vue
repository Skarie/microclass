<script setup lang="ts">
import { useDraft } from '@/composables/use-draft-context';
import type { DraftWidth } from '@/composables/use-quiz-draft';

/**
 * 笔宽三档：细 2px / 中 4px / 粗 6px，默认中号。
 *
 * 用户反馈「墨迹太细」，但直接整体调粗会让圈关键词、划线这类细笔需求没得选，
 * 所以做成显式三档：按钮里的小圆点按真实像素画，选哪档一眼能看出差别。
 * 落笔时笔宽写进这一条笔画，换档不会把已画的线一起改粗。
 */
const { width, setWidth } = useDraft();

const WIDTHS: { value: DraftWidth; label: string; px: number }[] = [
  { value: 'thin', label: '细', px: 2 },
  { value: 'medium', label: '中', px: 4 },
  { value: 'thick', label: '粗', px: 6 },
];
</script>

<template>
  <div class="draft-widths" role="group" aria-label="笔迹粗细">
    <button
      v-for="item in WIDTHS"
      :key="item.value"
      class="draft-widths__btn"
      type="button"
      :aria-label="`${item.label}笔迹（${item.px} 像素）`"
      :aria-pressed="width === item.value"
      :title="`${item.label}·${item.px}px`"
      @click="setWidth(item.value)"
    >
      <span class="draft-widths__dot" :style="{ width: `${item.px}px`, height: `${item.px}px` }" aria-hidden="true" />
      <span class="draft-widths__label">{{ item.label }}</span>
    </button>
  </div>
</template>

<style scoped>
.draft-widths {
  display: flex;
  align-items: center;
  gap: var(--mc-space-1);
  padding: 1px;
  border: 1px solid var(--mc-border);
  border-radius: var(--mc-radius-pill);
  background: var(--mc-bg-elevated);
}

.draft-widths__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--mc-space-1);
  min-width: 32px;
  min-height: 28px;
  padding: 0 var(--mc-space-2);
  border: 0;
  border-radius: var(--mc-radius-pill);
  background: transparent;
  color: var(--mc-text-muted);
  font: inherit;
  font-size: var(--mc-text-xs);
  line-height: var(--mc-leading-tight);
  cursor: pointer;
  transition: var(--mc-transition-colors);
}

/* 桌面用圆点表达粗细、文字收起：8 工具 + 字号 + 缩放要挤进一行 */
@media (min-width: 1024px) {
  .draft-widths__label {
    display: none;
  }
}

.draft-widths__btn[aria-pressed='true'] {
  background: var(--mc-primary-soft);
  color: var(--mc-primary-fg);
}

.draft-widths__btn:focus-visible {
  outline: var(--mc-focus-ring-width) solid var(--mc-primary);
  outline-offset: var(--mc-focus-ring-offset);
}

.draft-widths__dot {
  display: inline-block;
  flex: none;
  border-radius: var(--mc-radius-pill);
  background: currentColor;
}

@media (max-width: 1023px) {
  .draft-widths {
    gap: 0;
    padding: 0;
    border: 0;
    background: transparent;
  }

  /* 移动端三档都要 ≥44px：视觉上仍是胶囊，热区靠 44px 高度撑满 */
  .draft-widths__btn {
    min-width: var(--mc-touch-target-mobile);
    min-height: var(--mc-touch-target-mobile);
    padding: 0;
  }

  .draft-widths__label {
    font-size: var(--mc-text-sm);
  }
}
</style>
