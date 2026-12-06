<script setup lang="ts">
import { nextTick, reactive, ref, watch } from 'vue';
import { useDraftMathStore } from '@/composables/use-draft-math-context';

/**
 * 几何构造的输入表单（圆 / SSS / SAS / 正多边形）：
 * 只负责收参数与调 store，构造结果、校验错误、历史都在 store 里。
 */
const math = useDraftMathStore();

const sss = reactive({ a: 3, b: 4, c: 5 });
const sas = reactive({ b: 5, c: 4, angle: 60 });
const polygon = reactive({ sides: 6, radius: 2 });
const radius = ref(3);
const radiusUnit = ref<'unit' | 'px'>('unit');
const radiusInput = ref<HTMLInputElement | null>(null);

const SIDES = ['a', 'b', 'c'] as const;

function drawCircle(): void {
  if (math.addCircleFromInput(Number(radius.value), radiusUnit.value)) radius.value = 3;
}

watch(
  () => math.pendingCenter.value,
  (center) => {
    if (center) void nextTick(() => radiusInput.value?.focus());
  },
);
</script>

<template>
  <div v-if="math.shapeTool.value === 'circle'" class="math-form">
    <p class="math-form__hint">
      {{ math.pendingCenter.value ? '圆心已定：输入半径或直接在画布上拖拽。' : '先点画布选圆心，再输入半径或拖拽。' }}
    </p>
    <div class="math-form__row">
      <label class="math-form__field">
        <span class="math-form__label">半径</span>
        <input
          ref="radiusInput"
          v-model.number="radius"
          class="math-form__input"
          type="number"
          min="0.1"
          step="0.1"
          aria-label="半径"
        />
      </label>
      <div class="math-form__units" role="group" aria-label="半径单位">
        <button
          class="mc-btn mc-btn--ghost mc-btn--sm math-form__unit"
          type="button"
          aria-label="半径单位：单位"
          :aria-pressed="radiusUnit === 'unit'"
          @click="radiusUnit = 'unit'"
        >
          单位
        </button>
        <button
          class="mc-btn mc-btn--ghost mc-btn--sm math-form__unit"
          type="button"
          aria-label="半径单位：像素"
          :aria-pressed="radiusUnit === 'px'"
          @click="radiusUnit = 'px'"
        >
          像素
        </button>
      </div>
    </div>
    <button
      class="mc-btn mc-btn--primary mc-btn--sm math-form__draw"
      type="button"
      aria-label="绘制圆"
      :disabled="!math.pendingCenter.value"
      @click="drawCircle"
    >
      绘制圆
    </button>
  </div>

  <div v-else-if="math.shapeTool.value === 'triangle-sss'" class="math-form">
    <p class="math-form__hint">输入三边，自动校验三角形不等式，并按余弦定理定顶点。</p>
    <div class="math-form__row">
      <label v-for="key in SIDES" :key="key" class="math-form__field">
        <span class="math-form__label">边 {{ key }}</span>
        <input
          v-model.number="sss[key]"
          class="math-form__input"
          type="number"
          min="0.1"
          step="0.1"
          :aria-label="`边 ${key}`"
        />
      </label>
    </div>
    <button
      class="mc-btn mc-btn--primary mc-btn--sm math-form__draw"
      type="button"
      aria-label="绘制三角形"
      @click="math.addTriangleSSS(Number(sss.a), Number(sss.b), Number(sss.c))"
    >
      绘制三角形
    </button>
  </div>

  <div v-else-if="math.shapeTool.value === 'triangle-sas'" class="math-form">
    <p class="math-form__hint">两边 b、c 与夹角 A（度），自动算第三边并标注三个内角。</p>
    <div class="math-form__row">
      <label class="math-form__field">
        <span class="math-form__label">边 b</span>
        <input v-model.number="sas.b" class="math-form__input" type="number" min="0.1" step="0.1" aria-label="边 b" />
      </label>
      <label class="math-form__field">
        <span class="math-form__label">边 c</span>
        <input v-model.number="sas.c" class="math-form__input" type="number" min="0.1" step="0.1" aria-label="边 c" />
      </label>
      <label class="math-form__field">
        <span class="math-form__label">夹角</span>
        <input
          v-model.number="sas.angle"
          class="math-form__input"
          type="number"
          min="1"
          max="179"
          step="1"
          aria-label="夹角"
        />
      </label>
    </div>
    <button
      class="mc-btn mc-btn--primary mc-btn--sm math-form__draw"
      type="button"
      aria-label="绘制三角形"
      @click="math.addTriangleSAS(Number(sas.b), Number(sas.c), Number(sas.angle))"
    >
      绘制三角形
    </button>
  </div>

  <div v-else-if="math.shapeTool.value === 'polygon'" class="math-form">
    <p class="math-form__hint">边数 3–12，外接圆半径决定大小；顶点朝上。</p>
    <div class="math-form__row">
      <label class="math-form__field">
        <span class="math-form__label">边数</span>
        <input
          v-model.number="polygon.sides"
          class="math-form__input"
          type="number"
          min="3"
          max="12"
          step="1"
          aria-label="边数"
        />
      </label>
      <label class="math-form__field">
        <span class="math-form__label">外接圆半径</span>
        <input
          v-model.number="polygon.radius"
          class="math-form__input"
          type="number"
          min="0.1"
          step="0.1"
          aria-label="外接圆半径"
        />
      </label>
    </div>
    <button
      class="mc-btn mc-btn--primary mc-btn--sm math-form__draw"
      type="button"
      aria-label="绘制正多边形"
      @click="math.addPolygon(Number(polygon.sides), Number(polygon.radius))"
    >
      绘制正多边形
    </button>
  </div>
</template>

<style scoped>
.math-form {
  display: flex;
  flex-direction: column;
  gap: var(--mc-space-2);
  padding: var(--mc-space-2);
  border: 1px solid var(--mc-border);
  border-radius: var(--mc-radius-sm);
  background: var(--mc-bg-sunken);
}

.math-form__row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--mc-space-2);
}

.math-form__field {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--mc-space-1);
  min-width: 64px;
}

.math-form__label {
  color: var(--mc-text-secondary);
  font-size: var(--mc-text-xs);
}

.math-form__input {
  height: var(--mc-control-h);
  padding: 0 var(--mc-space-2);
  border: 1px solid var(--mc-border-strong);
  border-radius: var(--mc-radius-sm);
  background: var(--mc-bg-elevated);
  color: var(--mc-text);
  font-family: var(--mc-font-mono);
  font-size: var(--mc-text-sm);
}

.math-form__units {
  display: inline-flex;
  gap: var(--mc-space-1);
}

.math-form__unit {
  min-height: 28px;
  padding: 0 var(--mc-space-2);
  font-size: var(--mc-text-xs);
}

.math-form__unit[aria-pressed='true'] {
  border-color: var(--mc-primary-border);
  background: var(--mc-primary-soft);
  color: var(--mc-primary-fg);
}

.math-form__draw {
  align-self: flex-start;
  min-height: 28px;
  font-size: var(--mc-text-xs);
}

.math-form__hint {
  margin: 0;
  color: var(--mc-text-muted);
  font-size: var(--mc-text-xs);
  line-height: var(--mc-leading-snug);
}

@media (max-width: 1023px) {
  .math-form__unit,
  .math-form__draw {
    min-height: var(--mc-touch-target-mobile);
    font-size: var(--mc-text-sm);
  }

  .math-form__input {
    height: var(--mc-touch-target-mobile);
    font-size: var(--mc-text-md);
  }
}
</style>
