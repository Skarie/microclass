<script setup lang="ts">
import Icon from '@/components/Icon.vue';
import { useDraftMathStore } from '@/composables/use-draft-math-context';
import type { ShapeTool } from '@/composables/use-draft-math';
import QuizDraftMathShapeForms from './QuizDraftMathShapeForms.vue';

/**
 * 几何构造区：工具选择 + 输入表单 + 已构造对象列表。
 * 参数校验失败写在行内（aria-live）；构造成功后对象进同一撤销栈，列表里可删。
 */
const math = useDraftMathStore();

const TOOLS: { value: ShapeTool; label: string }[] = [
  { value: 'circle', label: '圆' },
  { value: 'triangle-sss', label: '三角形 SSS' },
  { value: 'triangle-sas', label: '三角形 SAS' },
  { value: 'polygon', label: '正多边形' },
];

function pick(next: ShapeTool): void {
  math.setShapeTool(math.shapeTool.value === next ? 'none' : next);
}
</script>

<template>
  <section class="math-shapes" aria-labelledby="math-shapes-title">
    <div class="math-shapes__head">
      <h3 id="math-shapes-title" class="math-shapes__title">几何构造</h3>
      <span class="math-shapes__count">{{ math.shapeCount.value }} 个</span>
    </div>

    <div class="math-shapes__tools" role="group" aria-label="几何工具">
      <button
        v-for="item in TOOLS"
        :key="item.value"
        class="mc-btn mc-btn--ghost mc-btn--sm math-shapes__tool"
        type="button"
        :aria-label="item.label"
        :aria-pressed="math.shapeTool.value === item.value"
        @click="pick(item.value)"
      >
        {{ item.label }}
      </button>
    </div>

    <QuizDraftMathShapeForms />

    <p v-if="math.shapeError.value" class="math-shapes__error" role="alert" aria-live="polite">
      <Icon name="alert" :size="12" />
      {{ math.shapeError.value }}
    </p>

    <ul v-if="math.shapes.value.length > 0" class="math-shapes__list" aria-label="已构造图形">
      <li v-for="(stroke, index) in math.shapes.value" :key="index" class="math-shapes__item">
        <span class="math-shapes__item-text">{{ math.shapeLabel(stroke) }}</span>
        <button
          class="mc-btn mc-btn--ghost mc-btn--icon mc-btn--sm math-shapes__del"
          type="button"
          :aria-label="`删除图形 ${index + 1}`"
          title="删除这个图形"
          @click="math.removeShape(stroke)"
        >
          <Icon name="trash" :size="14" />
        </button>
      </li>
    </ul>

    <p class="math-shapes__hint">点画布上的图形可选中，Delete 删除，Esc 取消选中。</p>
  </section>
</template>

<style scoped>
.math-shapes {
  display: flex;
  flex-direction: column;
  gap: var(--mc-space-2);
}

.math-shapes__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mc-space-2);
}

.math-shapes__title {
  margin: 0;
  color: var(--mc-text);
  font-size: var(--mc-text-sm);
  font-weight: var(--mc-font-semibold);
}

.math-shapes__count {
  color: var(--mc-text-muted);
  font-size: var(--mc-text-xs);
}

.math-shapes__tools {
  display: flex;
  flex-wrap: wrap;
  gap: var(--mc-space-1);
}

.math-shapes__tool {
  min-height: 28px;
  padding: 0 var(--mc-space-2);
  font-size: var(--mc-text-xs);
}

.math-shapes__tool[aria-pressed='true'] {
  border-color: var(--mc-primary-border);
  background: var(--mc-primary-soft);
  color: var(--mc-primary-fg);
}

.math-shapes__hint {
  margin: 0;
  color: var(--mc-text-muted);
  font-size: var(--mc-text-xs);
  line-height: var(--mc-leading-snug);
}

.math-shapes__error {
  display: flex;
  align-items: center;
  gap: var(--mc-space-1);
  margin: 0;
  color: var(--mc-danger-fg);
  font-size: var(--mc-text-xs);
  line-height: var(--mc-leading-snug);
}

.math-shapes__list {
  display: flex;
  flex-direction: column;
  gap: var(--mc-space-1);
  margin: 0;
  padding: 0;
  list-style: none;
}

.math-shapes__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mc-space-2);
  min-height: 28px;
  padding-left: var(--mc-space-2);
  border: 1px solid var(--mc-border);
  border-radius: var(--mc-radius-sm);
  background: var(--mc-bg-elevated);
}

.math-shapes__item-text {
  overflow: hidden;
  color: var(--mc-text-secondary);
  font-size: var(--mc-text-xs);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.math-shapes__del.mc-btn--icon {
  width: 28px;
  height: 28px;
  min-height: 28px;
  padding: 0;
}

@media (max-width: 1023px) {
  .math-shapes__tool {
    min-height: var(--mc-touch-target-mobile);
    font-size: var(--mc-text-sm);
  }

  .math-shapes__del.mc-btn--icon {
    width: var(--mc-touch-target-mobile);
    min-height: var(--mc-touch-target-mobile);
  }
}
</style>
