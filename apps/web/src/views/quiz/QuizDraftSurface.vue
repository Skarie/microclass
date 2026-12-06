<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue';
import { useDraft } from '@/composables/use-draft-context';
import { useDraftCanvas } from '@/composables/use-draft-canvas';

/**
 * 草稿画板本体：一块 canvas + 指针交互。
 *
 * 侧边抽屉、题目批注层、全屏白板都用它——三者只是外壳不同，
 * 笔画都写回同一个 store（按题 id 存），所以来回切不丢线。
 * 三种变体的差别只在定位与背景，样式不穿透子组件。
 */
const props = withDefaults(
  defineProps<{
    /** pad=抽屉里 / annotate=盖在题卡上 / board=全屏白板 */
    variant: 'pad' | 'annotate' | 'board';
    /** 画板的可读名（第几题） */
    label: string;
    /** 空画板时的提示语（批注层不显示，免得压在题干上） */
    hint?: string;
    /** 挂载后把焦点收到画板上：切模式时焦点不掉到 body */
    autofocus?: boolean;
  }>(),
  { hint: '', autofocus: false },
);

const store = useDraft();
const { strokes, tool, ink } = store;

const stage = ref<HTMLElement | null>(null);
const canvas = ref<HTMLCanvasElement | null>(null);

const { drawing, down, move, finish, cancel } = useDraftCanvas({
  canvas,
  stage,
  strokes: () => strokes.value,
  tool,
  ink,
  commit: (next) => store.replace(store.currentId.value, next),
});

const empty = computed(() => strokes.value.length === 0 && !drawing.value);
const canvasLabel = computed(() => `${props.label}，共 ${strokes.value.length} 笔`);
const showHint = computed(() => props.variant !== 'annotate' && empty.value && props.hint !== '');

onMounted(() => {
  if (props.autofocus) void nextTick(() => stage.value?.focus());
});
</script>

<template>
  <div
    ref="stage"
    class="draft-surface"
    :class="[`draft-surface--${variant}`, { 'draft-surface--erase': tool === 'eraser' }]"
    :data-strokes="strokes.length"
    :data-draft-surface="variant"
    role="application"
    :aria-label="label"
    tabindex="0"
  >
    <canvas
      ref="canvas"
      class="draft-surface__canvas"
      role="img"
      :aria-label="canvasLabel"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="finish"
      @pointercancel="cancel"
    />
    <p v-if="showHint" class="draft-surface__hint">{{ hint }}</p>
  </div>
</template>

<style scoped>
.draft-surface {
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  touch-action: none;
  cursor: crosshair;
  user-select: none;
}

.draft-surface__canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}

.draft-surface--erase {
  cursor: cell;
}

.draft-surface:focus-visible {
  outline: var(--mc-focus-ring-width) solid var(--mc-primary);
  outline-offset: var(--mc-focus-ring-offset);
}

/* 抽屉里：占满剩余高度 + 细边框 */
.draft-surface--pad {
  flex: 1;
  margin: 0 var(--mc-space-5) var(--mc-space-3);
  border: 1px solid var(--mc-border-strong);
  border-radius: var(--mc-radius-xs);
  background: var(--mc-bg-elevated);
}

/* 题目批注层：透明墨迹铺在题干上，不遮文字、不挡布局 */
.draft-surface--annotate {
  position: absolute;
  inset: 0;
  border-radius: var(--mc-radius-xs);
  background: transparent;
}

/* 全屏白板：整块可用，白底（暗色下是暗底）便于演算 */
.draft-surface--board {
  flex: 1;
  background: var(--mc-bg-elevated);
}

.draft-surface__hint {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: var(--mc-space-4);
  color: var(--mc-text-muted);
  font-size: var(--mc-text-xs);
  text-align: center;
  pointer-events: none;
  user-select: none;
}

@media (max-width: 1023px) {
  .draft-surface--pad {
    margin: 0 var(--mc-space-4) var(--mc-space-2);
  }
}
</style>
