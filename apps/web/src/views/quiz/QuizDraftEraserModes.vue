<script setup lang="ts">
import Icon from '@/components/Icon.vue';
import { useDraft } from '@/composables/use-draft-context';
import type { EraseMode } from '@/composables/use-quiz-draft';

/**
 * 橡皮两种擦法：整笔擦 / 局部擦。
 *
 * 为什么不做成一个「智能橡皮」自动判断：两种意图完全不同 —— 擦掉一整条辅助线要一次到位，
 * 擦掉圈错的一小块要像素级；自动猜必然猜错。分段控件只在选中橡皮时出现，
 * 用 aria-pressed 表达选中，文案直接说人话（整笔擦 / 局部擦）。
 */
const { eraseMode, setEraseMode } = useDraft();

const MODES: { value: EraseMode; label: string; icon: 'eraser' | 'pen-line'; hint: string }[] = [
  { value: 'stroke', label: '整笔擦', icon: 'eraser', hint: '碰到哪条线就删整条，适合删辅助线' },
  { value: 'pixel', label: '局部擦', icon: 'pen-line', hint: '像橡皮一样只擦掉碰到的像素，适合修细节' },
];
</script>

<template>
  <div class="draft-erase" role="group" aria-label="橡皮模式">
    <button
      v-for="item in MODES"
      :key="item.value"
      class="draft-erase__btn"
      type="button"
      :aria-label="item.label"
      :aria-pressed="eraseMode === item.value"
      :title="item.hint"
      @click="setEraseMode(item.value)"
    >
      <Icon :name="item.icon" :size="14" />
      <span class="draft-erase__label">{{ item.label }}</span>
    </button>
  </div>
</template>

<style scoped>
.draft-erase {
  display: flex;
  align-items: center;
  gap: var(--mc-space-1);
  padding: 1px;
  border: 1px solid var(--mc-border);
  border-radius: var(--mc-radius-pill);
  background: var(--mc-bg-elevated);
}

.draft-erase__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--mc-space-1);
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
  white-space: nowrap;
  transition: var(--mc-transition-colors);
}

.draft-erase__btn[aria-pressed='true'] {
  background: var(--mc-primary-soft);
  color: var(--mc-primary-fg);
}

.draft-erase__btn:focus-visible {
  outline: var(--mc-focus-ring-width) solid var(--mc-primary);
  outline-offset: var(--mc-focus-ring-offset);
}

@media (max-width: 1023px) {
  .draft-erase {
    gap: 0;
    padding: 0;
    border: 0;
    background: transparent;
  }

  .draft-erase__btn {
    min-height: var(--mc-touch-target-mobile);
    padding: 0 var(--mc-space-2);
  }

  .draft-erase__label {
    font-size: var(--mc-text-sm);
  }
}
</style>
