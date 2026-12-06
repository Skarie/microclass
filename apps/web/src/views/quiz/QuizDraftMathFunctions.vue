<script setup lang="ts">
import { nextTick } from 'vue';
import Icon from '@/components/Icon.vue';
import { useDraftMathStore } from '@/composables/use-draft-math-context';
import { MATH_FUNCTION_LIMIT } from '@/composables/use-draft-math';
import type { MathParams } from '../quiz/draft-math/types';

/**
 * 函数区：最多 5 条 y = f(x)，每条可换色 / 隐藏 / 删除；参数 a/b/c 共用一组滑块。
 * 解析失败在行内用 aria-live 提示，不弹窗、不阻断其它行。
 */
const math = useDraftMathStore();

const PARAMS: { key: keyof MathParams; label: string }[] = [
  { key: 'a', label: 'a' },
  { key: 'b', label: 'b' },
  { key: 'c', label: 'c' },
];

async function add(): Promise<void> {
  const fn = math.addFunction();
  if (!fn) return;
  await nextTick();
  document.querySelector<HTMLInputElement>(`[data-math-fn-input="${fn.id}"]`)?.focus();
}

function swatch(color: number): string {
  return `var(--mc-chart-${color + 1})`;
}
</script>

<template>
  <section class="math-fn" aria-labelledby="math-fn-title">
    <div class="math-fn__head">
      <h3 id="math-fn-title" class="math-fn__title">函数图像</h3>
      <button
        class="mc-btn mc-btn--ghost mc-btn--sm math-fn__add"
        type="button"
        aria-label="添加函数"
        :disabled="math.functions.value.length >= MATH_FUNCTION_LIMIT"
        @click="add"
      >
        <Icon name="plus" :size="14" />
        添加
      </button>
    </div>

    <p v-if="math.functions.value.length === 0" class="math-fn__empty">
      还没有函数。添加一条，输入 <code>y = x^2</code> 试试。
    </p>

    <ul v-else class="math-fn__list">
      <li v-for="(fn, index) in math.functions.value" :key="fn.id" class="math-fn__row">
        <div class="math-fn__line">
          <span class="math-fn__prefix" aria-hidden="true">y =</span>
          <input
            class="math-fn__input"
            type="text"
            inputmode="text"
            autocomplete="off"
            spellcheck="false"
            :data-math-fn-input="fn.id"
            :aria-label="`函数 ${index + 1} 表达式`"
            :value="fn.source"
            placeholder="例如 x^2 + sin(x)"
            @input="math.setFunctionSource(fn.id, ($event.target as HTMLInputElement).value)"
          />
          <button
            class="mc-btn mc-btn--ghost mc-btn--icon mc-btn--sm math-fn__icon"
            type="button"
            :aria-label="`切换函数 ${index + 1} 颜色`"
            title="切换颜色"
            @click="math.setFunctionColor(fn.id, (fn.color + 1) % 5)"
          >
            <span class="math-fn__swatch" :style="{ background: swatch(fn.color) }" aria-hidden="true"></span>
          </button>
          <button
            class="mc-btn mc-btn--ghost mc-btn--icon mc-btn--sm math-fn__icon"
            type="button"
            :aria-label="fn.visible ? `隐藏函数 ${index + 1}` : `显示函数 ${index + 1}`"
            :aria-pressed="fn.visible"
            :title="fn.visible ? '隐藏曲线' : '显示曲线'"
            @click="math.toggleFunctionVisible(fn.id)"
          >
            <Icon :name="fn.visible ? 'eye' : 'x-circle'" :size="14" />
          </button>
          <button
            class="mc-btn mc-btn--ghost mc-btn--icon mc-btn--sm math-fn__icon"
            type="button"
            :aria-label="`删除函数 ${index + 1}`"
            title="删除这条函数"
            @click="math.removeFunction(fn.id)"
          >
            <Icon name="trash" :size="14" />
          </button>
        </div>
        <p v-if="fn.error" class="math-fn__error" role="alert" aria-live="polite">
          <Icon name="alert" :size="12" />
          {{ fn.error }}
        </p>
      </li>
    </ul>

    <div class="math-fn__params" role="group" aria-label="函数参数">
      <label v-for="item in PARAMS" :key="item.key" class="math-fn__param">
        <span class="math-fn__param-label">{{ item.label }} = {{ math.params.value[item.key] }}</span>
        <input
          class="math-fn__range"
          type="range"
          min="-5"
          max="5"
          step="0.1"
          :aria-label="`参数 ${item.label}`"
          :value="math.params.value[item.key]"
          @input="math.setParam(item.key, Number(($event.target as HTMLInputElement).value))"
        />
      </label>
    </div>

    <p class="math-fn__hint">
      支持 + − × ÷ ^、sin cos tan、sqrt abs ln log exp、pi e 与参数 a b c（例：a*sin(b*x)+c）。
    </p>
  </section>
</template>

<style scoped>
.math-fn {
  display: flex;
  flex-direction: column;
  gap: var(--mc-space-2);
  padding-bottom: var(--mc-space-3);
  border-bottom: 1px solid var(--mc-border);
}

.math-fn__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mc-space-2);
}

.math-fn__title {
  margin: 0;
  color: var(--mc-text);
  font-size: var(--mc-text-sm);
  font-weight: var(--mc-font-semibold);
}

.math-fn__add {
  min-height: 28px;
  padding: 0 var(--mc-space-2);
  font-size: var(--mc-text-xs);
}

.math-fn__empty,
.math-fn__hint {
  margin: 0;
  color: var(--mc-text-muted);
  font-size: var(--mc-text-xs);
  line-height: var(--mc-leading-snug);
}

.math-fn__empty code {
  color: var(--mc-text-secondary);
  font-family: var(--mc-font-mono);
}

.math-fn__list {
  display: flex;
  flex-direction: column;
  gap: var(--mc-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.math-fn__row {
  display: flex;
  flex-direction: column;
  gap: var(--mc-space-1);
}

.math-fn__line {
  display: flex;
  align-items: center;
  gap: var(--mc-space-1);
}

.math-fn__prefix {
  color: var(--mc-text-secondary);
  font-family: var(--mc-font-mono);
  font-size: var(--mc-text-sm);
}

.math-fn__input {
  flex: 1;
  min-width: 0;
  height: var(--mc-control-h);
  padding: 0 var(--mc-space-2);
  border: 1px solid var(--mc-border-strong);
  border-radius: var(--mc-radius-sm);
  background: var(--mc-bg-elevated);
  color: var(--mc-text);
  font-family: var(--mc-font-mono);
  font-size: var(--mc-text-sm);
}

.math-fn__input:focus-visible {
  outline: var(--mc-focus-ring-width) solid var(--mc-primary);
  outline-offset: var(--mc-focus-ring-offset);
}

.math-fn__icon.mc-btn--icon {
  width: 28px;
  height: 28px;
  min-height: 28px;
  padding: 0;
}

.math-fn__swatch {
  display: block;
  width: 14px;
  height: 14px;
  border: 1px solid var(--mc-border-strong);
  border-radius: var(--mc-radius-pill);
}

.math-fn__error {
  display: flex;
  align-items: center;
  gap: var(--mc-space-1);
  margin: 0;
  color: var(--mc-danger-fg);
  font-size: var(--mc-text-xs);
  line-height: var(--mc-leading-snug);
}

.math-fn__params {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--mc-space-2);
}

.math-fn__param {
  display: flex;
  flex-direction: column;
  gap: var(--mc-space-1);
}

.math-fn__param-label {
  color: var(--mc-text-secondary);
  font-size: var(--mc-text-xs);
  font-variant-numeric: tabular-nums;
}

.math-fn__range {
  width: 100%;
  accent-color: var(--mc-primary);
}

@media (max-width: 1023px) {
  .math-fn__add,
  .math-fn__icon.mc-btn--icon {
    width: var(--mc-touch-target-mobile);
    min-height: var(--mc-touch-target-mobile);
  }

  .math-fn__input {
    height: var(--mc-touch-target-mobile);
    font-size: var(--mc-text-md);
  }

  .math-fn__range {
    height: var(--mc-touch-target-mobile);
  }
}
</style>
