<script setup lang="ts">
import Icon from '@/components/Icon.vue';
import { useDraft } from '@/composables/use-draft-context';
import { useDraftMathStore } from '@/composables/use-draft-math-context';
import { MATH_GRID_SCALES } from '@/composables/use-draft-math';

/**
 * 坐标系区：开关、网格档位（1×/2×/4×）与视图复位。
 * 缩放/平移沿用 v5 的手势与工具条，所以这里只放「单位密度」和「复位」。
 */
const { resetView, viewAtIdentity } = useDraft();
const math = useDraftMathStore();
</script>

<template>
  <section class="math-axes" aria-labelledby="math-axes-title">
    <div class="math-axes__head">
      <h3 id="math-axes-title" class="math-axes__title">坐标系</h3>
      <button
        class="mc-btn mc-btn--ghost mc-btn--sm math-axes__toggle"
        type="button"
        aria-label="坐标系"
        :aria-pressed="math.axes.value.enabled"
        @click="math.toggleAxes"
      >
        <Icon :name="math.axes.value.enabled ? 'check' : 'grid'" :size="14" />
        {{ math.axes.value.enabled ? '已开启' : '已关闭' }}
      </button>
    </div>

    <div class="math-axes__row" role="group" aria-label="网格密度">
      <span class="math-axes__label">网格</span>
      <button
        v-for="scale in MATH_GRID_SCALES"
        :key="scale"
        class="mc-btn mc-btn--ghost mc-btn--sm math-axes__scale"
        type="button"
        :aria-label="`网格 ${scale} 倍`"
        :aria-pressed="math.axes.value.scale === scale"
        @click="math.setGridScale(scale)"
      >
        {{ scale }}×
      </button>
      <button
        class="mc-btn mc-btn--ghost mc-btn--sm math-axes__reset"
        type="button"
        aria-label="复位数学视图"
        title="把平移与缩放复位到画布中心"
        :disabled="viewAtIdentity"
        @click="resetView"
      >
        复位
      </button>
    </div>

    <p v-if="!math.axes.value.enabled" class="math-axes__hint">开启后显示 24px 网格、x/y 轴、刻度与原点。</p>
  </section>
</template>

<style scoped>
.math-axes {
  display: flex;
  flex-direction: column;
  gap: var(--mc-space-2);
  padding-bottom: var(--mc-space-3);
  border-bottom: 1px solid var(--mc-border);
}

.math-axes__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mc-space-2);
}

.math-axes__title {
  margin: 0;
  color: var(--mc-text);
  font-size: var(--mc-text-sm);
  font-weight: var(--mc-font-semibold);
}

.math-axes__toggle[aria-pressed='true'] {
  border-color: var(--mc-primary-border);
  background: var(--mc-primary-soft);
  color: var(--mc-primary-fg);
}

.math-axes__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--mc-space-1);
}

.math-axes__label {
  color: var(--mc-text-secondary);
  font-size: var(--mc-text-xs);
}

.math-axes__scale,
.math-axes__reset {
  min-height: 28px;
  padding: 0 var(--mc-space-2);
  font-size: var(--mc-text-xs);
}

.math-axes__scale[aria-pressed='true'] {
  border-color: var(--mc-primary-border);
  background: var(--mc-primary-soft);
  color: var(--mc-primary-fg);
}

.math-axes__hint {
  margin: 0;
  color: var(--mc-text-muted);
  font-size: var(--mc-text-xs);
  line-height: var(--mc-leading-snug);
}

@media (max-width: 1023px) {
  .math-axes__toggle,
  .math-axes__scale,
  .math-axes__reset {
    min-height: var(--mc-touch-target-mobile);
    font-size: var(--mc-text-sm);
  }
}
</style>
