<script setup lang="ts">
import Icon from '@/components/Icon.vue';
import { useDraftMathStore } from '@/composables/use-draft-math-context';

/**
 * 画板模式切换：自由批注 ↔ 数学画板。
 *
 * 二者共用同一块画布与历史栈（几何对象就是笔画），切换只变面板与指针行为；
 * 用 aria-pressed 表达当前模式，不靠颜色单独传递状态。
 */
const math = useDraftMathStore();

function choose(next: 'annotate' | 'math'): void {
  math.setMode(next);
  if (next === 'math') math.panelOpen.value = true;
}
</script>

<template>
  <div class="draft-modes" role="group" aria-label="画板模式">
    <button
      class="mc-btn mc-btn--ghost mc-btn--sm draft-modes__btn"
      type="button"
      aria-label="自由批注"
      title="自由批注：画笔 / 文字 / 图形 / 橡皮"
      :aria-pressed="math.mode.value === 'annotate'"
      @click="choose('annotate')"
    >
      <Icon name="pen-line" :size="14" />
      <span class="draft-modes__text">批注</span>
    </button>
    <button
      class="mc-btn mc-btn--ghost mc-btn--sm draft-modes__btn"
      type="button"
      aria-label="数学画板"
      title="数学画板：坐标系 / 函数图像 / 几何构造"
      :aria-pressed="math.mode.value === 'math'"
      @click="choose('math')"
    >
      <Icon name="trending-up" :size="14" />
      <span class="draft-modes__text">数学</span>
    </button>
  </div>
</template>

<style scoped>
.draft-modes {
  display: inline-flex;
  align-items: center;
  gap: var(--mc-space-1);
  padding: 1px;
  border: 1px solid var(--mc-border);
  border-radius: var(--mc-radius-pill);
  background: var(--mc-bg-elevated);
}

.draft-modes__btn {
  min-height: 28px;
  padding: 0 var(--mc-space-2);
  font-size: var(--mc-text-xs);
}

.draft-modes__btn[aria-pressed='true'] {
  border-color: var(--mc-primary-border);
  background: var(--mc-primary-soft);
  color: var(--mc-primary-fg);
}

@media (max-width: 1023px) {
  .draft-modes__btn {
    min-height: var(--mc-touch-target-mobile);
    padding: 0 var(--mc-space-2);
    font-size: var(--mc-text-sm);
  }
}
</style>
