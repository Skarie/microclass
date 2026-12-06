<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import QuizDraftMathPanel from './QuizDraftMathPanel.vue';
import QuizDraftTextInput from './QuizDraftTextInput.vue';
import QuizDraftToolbar from './QuizDraftToolbar.vue';
import { useDraft } from '@/composables/use-draft-context';
import { useDraftCanvas } from '@/composables/use-draft-canvas';
import { useDraftMathCanvas } from '@/composables/use-draft-math-canvas';
import { useDraftMathScene } from '@/composables/use-draft-math-scene';
import { useDraftMathStore } from '@/composables/use-draft-math-context';
import { clearDraftNotice } from '@/composables/draft-notice';
import type { DraftTool } from '@/composables/use-quiz-draft';

/**
 * 全屏批注层：整块可视区（顶栏下方 → 屏幕底部）铺一张透明画布。
 *
 * 为什么不做侧边抽屉：题目只占屏幕中间一块，旁边留给草稿的面积反而更小；
 * 现在画布铺满可视区，题干、选项、答题卡都在墨迹下面，题干外的空白处也能直接写。
 *
 * 层级与点击：画布层 z-index=modal，从顶栏下方开始，顶栏（sticky，z 更小）完全不被覆盖，
 * 主题/导航按钮仍然可点；工具条单独 teleport 到 body 并高一档，保证悬浮条始终可点。
 *
 * 文字：点画布后就地弹出输入框（Enter/点空白确认，Esc 取消）；已有文字可拖动、
 * 方向键微调、Delete 删除，全部进同一条撤销栈。
 *
 * 键盘：Ctrl/Cmd+Z 撤销、Ctrl/Cmd+Shift+Z 重做、Esc 逐层收口、Enter 完成曲线、B/T/E/L/R/C/M 切工具。
 */
const props = defineProps<{ index: number }>();

const store = useDraft();
const {
  strokes,
  tool,
  eraseMode,
  board,
  grid,
  currentId,
  curvePoints,
  curvePending,
  width: inkWidthName,
  fontSize,
  ink,
  zoom,
  finishCurve,
  cancelCurve,
  undo,
  redo,
  setTool,
  close,
} = store;

const stage = ref<HTMLElement | null>(null);
const canvas = ref<HTMLCanvasElement | null>(null);

const math = useDraftMathStore();
const mathCanvas = useDraftMathCanvas({ canvas, math });
const mathScene = useDraftMathScene(canvas, math);

const { down, move, finish, cancel, leave, render, text, gesture } = useDraftCanvas({
  canvas,
  stage,
  store,
  mathDown: mathCanvas.down,
  mathMove: mathCanvas.move,
  mathFinish: mathCanvas.finish,
  mathScene: () => mathScene.value,
});
const editing = text.editing;
const selectedText = text.selected;
const panMode = gesture.panMode;

const layerLabel = computed(() => `第 ${props.index + 1} 题全屏批注层`);
const mathLabel = computed(() => {
  if (math.mode.value !== 'math') return '';
  return `，数学画板：坐标系${math.axes.value.enabled ? '开启' : '关闭'}，${math.plottedCount.value} 条函数，${math.shapeCount.value} 个图形`;
});
const canvasLabel = computed(() => {
  const curve = curvePending.value ? `，曲线进行中 ${curvePoints.value.length} 点` : '';
  const textHint = selectedText.value ? '，已选中文字' : '';
  return `第 ${props.index + 1} 题批注画布，共 ${strokes.value.length} 笔，缩放 ${Math.round(zoom.value * 100)}%${curve}${textHint}${mathLabel.value}`;
});

const SHORTCUT: Partial<Record<string, DraftTool>> = {
  b: 'pen',
  t: 'text',
  e: 'eraser',
  l: 'line',
  r: 'rect',
  c: 'circle',
  m: 'move',
};

const ARROWS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];

let previousOverflow = '';

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
}

function onKeydown(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.isComposing) return;
  const mod = event.ctrlKey || event.metaKey;
  const key = event.key.toLowerCase();

  if (mod && key === 'z') {
    event.preventDefault();
    if (event.shiftKey) redo(currentId.value);
    else undo(currentId.value);
    return;
  }
  if (mod && key === 'y') {
    event.preventDefault();
    redo(currentId.value);
    return;
  }
  if (isTypingTarget(event.target)) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    // 逐层收口：数学选中 → 待定圆心 → 数学面板 → 文字选中 → 曲线 → 退出
    if (math.mode.value === 'math') {
      if (math.selected.value) math.clearSelection();
      else if (math.pendingCenter.value) math.clearPendingCircle();
      else if (math.panelOpen.value) math.panelOpen.value = false;
      else close();
      return;
    }
    if (selectedText.value) text.clearSelection();
    else if (curvePending.value) cancelCurve();
    else close();
    return;
  }
  if (math.mode.value === 'math' && (event.key === 'Delete' || event.key === 'Backspace') && math.selected.value) {
    event.preventDefault();
    math.deleteSelected();
    return;
  }
  if ((event.key === 'Delete' || event.key === 'Backspace') && selectedText.value) {
    event.preventDefault();
    text.removeSelected();
    return;
  }
  if (selectedText.value && ARROWS.includes(event.key)) {
    event.preventDefault();
    const step = event.shiftKey ? 32 : 8;
    const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
    const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
    text.nudge(dx, dy);
    return;
  }
  if (event.key === 'Enter') {
    if (!curvePending.value) return;
    event.preventDefault();
    finishCurve();
    return;
  }
  if (mod || event.altKey || event.ctrlKey) return;
  if (math.mode.value === 'math') return;
  const next = SHORTCUT[key];
  if (!next) return;
  event.preventDefault();
  setTool(next);
}

onMounted(() => {
  previousOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  window.addEventListener('keydown', onKeydown);
  void nextTick(() => stage.value?.focus());
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  document.body.style.overflow = previousOverflow;
  // 画布卸载时把未完成曲线与提示收掉，下次打开不该接上一次的半条线/旧 toast
  cancelCurve();
  math.resetInteraction();
  math.setMode('annotate');
  clearDraftNotice();
});

// 白板切换会把墨色换成纸面深墨；DOM 更新后立刻重画，别让旧色停到下一笔
watch(board, () => render(), { flush: 'post' });
</script>

<template>
  <Teleport to="body">
    <div
      ref="stage"
      class="draft-layer"
      :class="{ 'draft-layer--board': board, 'draft-layer--move': tool === 'move' }"
      :data-draft-overlay="''"
      :data-board="board ? 'true' : 'false'"
      :data-tool="tool"
      :data-erase-mode="eraseMode"
      :data-width="inkWidthName"
      :data-font-size="fontSize"
      :data-ink="ink"
      :data-draft-paper="board || undefined"
      role="application"
      :aria-label="layerLabel"
      tabindex="0"
    >
      <canvas
        ref="canvas"
        class="draft-layer__canvas"
        :class="{
          'draft-layer__canvas--erase': tool === 'eraser',
          'draft-layer__canvas--move': tool === 'move',
          'draft-layer__canvas--text': tool === 'text',
          'draft-layer__canvas--pan': panMode,
        }"
        :data-draft-canvas="''"
        :data-strokes="strokes.length"
        :data-zoom="Math.round(zoom * 100)"
        :data-grid="grid ? 'true' : 'false'"
        :data-selected-text="selectedText ? 'true' : 'false'"
        :data-math-mode="math.mode.value"
        :data-math-axes="math.axes.value.enabled ? 'true' : 'false'"
        :data-math-plotted="math.plottedCount.value"
        :data-math-shapes="math.shapeCount.value"
        role="img"
        :aria-label="canvasLabel"
        @pointerdown="down"
        @pointermove="move"
        @pointerup="finish"
        @pointercancel="cancel"
        @pointerleave="leave"
      />
      <QuizDraftTextInput
        v-if="editing"
        :point="editing"
        :font-size="fontSize"
        :ink="ink"
        @confirm="text.confirm"
        @cancel="text.cancelEdit"
      />
    </div>
  </Teleport>

  <Teleport to="body">
    <QuizDraftToolbar />
    <QuizDraftMathPanel v-if="math.mode.value === 'math'" />
  </Teleport>
</template>

<style scoped>
.draft-layer {
  position: fixed;
  top: var(--mc-topbar-height);
  right: 0;
  bottom: 0;
  left: 0;
  z-index: var(--mc-z-modal);
  overflow: hidden;
  touch-action: none;
  user-select: none;
}

.draft-layer--board {
  top: 0;
  background: var(--mc-paper-bg);
}

.draft-layer__canvas {
  display: block;
  width: 100%;
  height: 100%;
  cursor: crosshair;
  touch-action: none;
}

.draft-layer__canvas--erase {
  cursor: cell;
}

/* 文字工具：落点处出现输入框，光标提示可点文字选中 */
.draft-layer__canvas--text {
  cursor: text;
}

/* 移动题图：画布仍接指针（命中图片才转发），光标提示可拖 */
.draft-layer__canvas--move {
  cursor: grab;
}

/* 空格 / 中键平移：整块画布抓手 */
.draft-layer__canvas--pan {
  cursor: grab;
}

/* 焦点环画在画布内侧：整屏一圈，不遮内容也不产生滚动 */
.draft-layer:focus-visible {
  outline: var(--mc-focus-ring-width) solid var(--mc-primary);
  outline-offset: calc(var(--mc-focus-ring-width) * -1);
}
</style>
