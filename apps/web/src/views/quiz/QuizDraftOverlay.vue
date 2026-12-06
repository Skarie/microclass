<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import QuizDraftToolbar from './QuizDraftToolbar.vue';
import { useDraft } from '@/composables/use-draft-context';
import { useDraftCanvas } from '@/composables/use-draft-canvas';

/**
 * 全屏批注层：整块可视区（顶栏下方 → 屏幕底部）铺一张透明画布。
 *
 * 为什么不再做侧边抽屉：题目只占屏幕中间一块，旁边留给草稿的面积反而更小；
 * 现在画布铺满可视区，题干、选项、答题卡都在墨迹下面，题干外的空白处也能直接写。
 *
 * 层级与点击：画布层 z-index=modal，从顶栏下方开始，顶栏（sticky，z 更小）完全不被覆盖，
 * 主题/导航按钮仍然可点；工具条单独 teleport 到 body 并高一档，保证悬浮条始终可点，
 * 不会被题目里的草稿入口胶囊（打开后抬到画布之上）压住。
 *
 * 进入批注时页面滚动锁住：画布是 fixed 的，如果页面还在滚，墨迹会和题目错位；
 * 退出 / 路由离开时还原。选项禁用由 QuizStage 负责，这里只负责画布与 Esc。
 */
const props = defineProps<{ index: number }>();

const store = useDraft();
const { strokes, tool, ink, board, currentId } = store;

const stage = ref<HTMLElement | null>(null);
const canvas = ref<HTMLCanvasElement | null>(null);

const { down, move, finish, cancel, render } = useDraftCanvas({
  canvas,
  stage,
  strokes: () => strokes.value,
  tool,
  ink,
  commit: (next) => store.replace(currentId.value, next),
});

const layerLabel = computed(() => `第 ${props.index + 1} 题全屏批注层`);
const canvasLabel = computed(() => `第 ${props.index + 1} 题批注画布，共 ${strokes.value.length} 笔`);

let previousOverflow = '';

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  store.close();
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
});

// 白板切换会把墨色换成纸面深墨；DOM 更新后立刻重画，别让旧色停到下一笔
watch(board, () => render(), { flush: 'post' });
</script>

<template>
  <Teleport to="body">
    <div
      ref="stage"
      class="draft-layer"
      :class="{ 'draft-layer--board': board }"
      :data-draft-overlay="''"
      :data-board="board ? 'true' : 'false'"
      :data-draft-paper="board || undefined"
      role="application"
      :aria-label="layerLabel"
      tabindex="0"
    >
      <canvas
        ref="canvas"
        class="draft-layer__canvas"
        :class="{ 'draft-layer__canvas--erase': tool === 'eraser' }"
        :data-draft-canvas="''"
        :data-strokes="strokes.length"
        role="img"
        :aria-label="canvasLabel"
        @pointerdown="down"
        @pointermove="move"
        @pointerup="finish"
        @pointercancel="cancel"
      />
    </div>
  </Teleport>

  <Teleport to="body">
    <QuizDraftToolbar />
  </Teleport>
</template>

<style scoped>
/* 画布层：从顶栏下沿铺到屏幕底部；透明时题目/选项/答题卡都在墨迹下面 */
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

/* 白板：同一块画布换不透明纸面，并盖住顶栏，仍是全屏 */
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

/* 焦点环画在画布内侧：整屏一圈，不遮内容也不产生滚动 */
.draft-layer:focus-visible {
  outline: var(--mc-focus-ring-width) solid var(--mc-primary);
  outline-offset: calc(var(--mc-focus-ring-width) * -1);
}
</style>
