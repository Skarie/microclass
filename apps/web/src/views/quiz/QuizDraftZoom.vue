<script setup lang="ts">
import { computed } from 'vue';
import Icon from '@/components/Icon.vue';
import { useDraft } from '@/composables/use-draft-context';
import { DRAFT_ZOOM_MAX, DRAFT_ZOOM_MIN, DRAFT_ZOOM_STEP, zoomStep } from '@/composables/draft-view';
import type { DraftBox } from '@/composables/draft-geometry';

/**
 * 画布缩放：显示当前倍率 +「复位」。
 *
 * 桌面另有 −/+ 按钮（每次 50%，两下到 200%），给没有触控板/不习惯 Ctrl+滚轮的用户；
 * 移动端只留倍率与复位 —— 捏合手势本身就在画布上，工具条越短越好、按钮仍 ≥44px。
 * 倍率用 aria-live 播报，读屏用户也能知道当前缩放。
 */
const { view, viewAtIdentity, setView, resetView } = useDraft();

const percent = computed(() => Math.round(view.value.zoom * 100));

function box(): DraftBox | null {
  const rect = document.querySelector<HTMLCanvasElement>('[data-draft-canvas]')?.getBoundingClientRect();
  if (!rect || rect.width === 0 || rect.height === 0) return null;
  return { width: rect.width, height: rect.height };
}

function step(delta: number): void {
  const size = box();
  if (size) setView(zoomStep(view.value, delta, size));
}
</script>

<template>
  <div class="draft-zoom" role="group" aria-label="画布缩放">
    <button
      class="mc-btn mc-btn--ghost mc-btn--sm mc-btn--icon draft-zoom__step"
      type="button"
      aria-label="缩小画布"
      title="缩小画布"
      :disabled="view.zoom <= DRAFT_ZOOM_MIN"
      @click="step(-DRAFT_ZOOM_STEP)"
    >
      <Icon name="minus" :size="14" />
    </button>
    <span class="draft-zoom__value" aria-live="polite" :aria-label="`当前缩放 ${percent}%`"> {{ percent }}% </span>
    <button
      class="mc-btn mc-btn--ghost mc-btn--sm mc-btn--icon draft-zoom__step"
      type="button"
      aria-label="放大画布"
      title="放大画布"
      :disabled="view.zoom >= DRAFT_ZOOM_MAX"
      @click="step(DRAFT_ZOOM_STEP)"
    >
      <Icon name="plus" :size="14" />
    </button>
    <button
      class="mc-btn mc-btn--ghost mc-btn--sm draft-zoom__reset"
      type="button"
      aria-label="复位缩放"
      title="复位缩放（1×）"
      :disabled="viewAtIdentity"
      @click="resetView"
    >
      复位
    </button>
  </div>
</template>

<style scoped>
.draft-zoom {
  display: inline-flex;
  align-items: center;
  gap: var(--mc-space-1);
  padding: 1px;
  border: 1px solid var(--mc-border);
  border-radius: var(--mc-radius-pill);
  background: var(--mc-bg-elevated);
}

.draft-zoom__step.mc-btn--icon {
  width: 28px;
  height: 28px;
  min-height: 28px;
  padding: 0;
}

.draft-zoom__value {
  min-width: 44px;
  color: var(--mc-text-secondary);
  font-size: var(--mc-text-xs);
  font-variant-numeric: tabular-nums;
  text-align: center;
  white-space: nowrap;
}

.draft-zoom__reset {
  min-height: 28px;
  padding: 0 var(--mc-space-2);
  font-size: var(--mc-text-xs);
}

@media (max-width: 1023px) {
  /* 移动端：捏合缩放是主路径，−/+ 收起；倍率 + 复位仍保留且 ≥44px */
  .draft-zoom {
    gap: var(--mc-space-1);
    padding: 0;
    border: 0;
    background: transparent;
  }

  .draft-zoom__step {
    display: none;
  }

  .draft-zoom__value {
    min-width: 48px;
    font-size: var(--mc-text-sm);
  }

  .draft-zoom__reset {
    min-height: var(--mc-touch-target-mobile);
    padding: 0 var(--mc-space-2);
    font-size: var(--mc-text-sm);
  }
}
</style>
