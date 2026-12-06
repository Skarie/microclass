<script setup lang="ts">
/**
 * 「查看草稿」：结果页每道题下方的只读回看入口。
 *
 * 画布按快照采集时的宽高比等比缩放到弹窗内（圆不会变椭圆），
 * 用现有 `draft-scene` 渲染器重放笔画、文字与数学图形；白板快照铺白纸，
 * 透明批注快照保持透明底。禁止编辑：没有指针事件处理，只有 Esc / 关闭。
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import type { DraftSnapshotItem } from '@/api/draft';
import AppModal from '@/components/AppModal.vue';
import Icon from '@/components/Icon.vue';
import { fitDraftSnapshotBox } from '@/composables/draft-snapshot-collect';
import { IDENTITY_VIEW } from '@/composables/draft-view';
import { kindOf } from '@/composables/draft-geometry';
import { readInkPalette } from '@/composables/draft-render';
import { renderScene } from '@/composables/draft-scene';
import type { DraftStroke } from '@/composables/draft-types';
import { readMathColors } from './draft-math/math-render';
import { parseExpression } from './draft-math/parser';
import type { MathFunction, MathScene } from './draft-math/types';

const props = defineProps<{
  item: DraftSnapshotItem;
  /** 题号下标（0 起）；缺省时用「本题」 */
  index?: number;
}>();

const open = ref(false);
const stage = ref<HTMLElement | null>(null);
const canvas = ref<HTMLCanvasElement | null>(null);
let observer: ResizeObserver | null = null;

const board = computed(() => props.item.board === true);
/** 只接受形状正确的笔画：快照是外部数据，坏元素不能把结果页整页打崩 */
function isStrokeLike(value: unknown): value is DraftStroke {
  return typeof value === 'object' && value !== null && Array.isArray((value as { points?: unknown }).points);
}
const strokes = computed<DraftStroke[]>(() =>
  Array.isArray(props.item.strokes) ? props.item.strokes.filter(isStrokeLike) : [],
);
const shapes = computed(() => strokes.value.filter((stroke) => kindOf(stroke).startsWith('math-')));
const title = computed(() => (props.index === undefined ? '本题草稿' : `第 ${props.index + 1} 题草稿`));

/** 数学层：几何对象直接从 strokes 取，坐标系/函数按快照里的表达式重新解析 */
function mathSceneOf(el: HTMLCanvasElement): MathScene | null {
  const view = props.item.math;
  if (!view && shapes.value.length === 0) return null;
  const functions: MathFunction[] = (view?.functions ?? []).map((fn) => {
    let node: MathFunction['node'] = null;
    let error: string | null = null;
    if (fn.source.trim()) {
      try {
        node = parseExpression(fn.source);
      } catch (e) {
        error = e instanceof Error ? e.message : '表达式解析失败';
      }
    }
    return { id: fn.id, source: fn.source, color: fn.color, visible: fn.visible, node, error };
  });
  return {
    axes: view?.axes ?? { enabled: false, scale: 1 },
    functions,
    params: view?.params ?? { a: 1, b: 1, c: 1 },
    shapes: shapes.value,
    selected: null,
    preview: null,
    colors: readMathColors(el),
  };
}

function paint(): void {
  const el = canvas.value;
  const host = stage.value;
  if (!el || !host) return;
  const rect = host.getBoundingClientRect();
  const maxWidth = Math.max(240, Math.min(rect.width, 960));
  const maxHeight = Math.max(200, Math.min(window.innerHeight * 0.62, 640));
  const box = fitDraftSnapshotBox(props.item.size, maxWidth, maxHeight);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  el.width = Math.max(1, Math.round(box.width * dpr));
  el.height = Math.max(1, Math.round(box.height * dpr));
  el.style.width = `${box.width}px`;
  el.style.height = `${box.height}px`;
  const ctx = el.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (board.value) {
    const paper = getComputedStyle(el).getPropertyValue('--mc-paper-bg').trim();
    if (paper) {
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, box.width, box.height);
    }
  }
  renderScene(ctx, {
    size: box,
    view: IDENTITY_VIEW,
    palette: readInkPalette(el),
    strokes: strokes.value,
    board: board.value,
    grid: false,
    gridColor: 'transparent',
    selectedColor: 'transparent',
    math: mathSceneOf(el),
  });
}

function watchSize(): void {
  if (typeof ResizeObserver === 'undefined') return;
  observer?.disconnect();
  observer = new ResizeObserver(() => paint());
  if (stage.value) observer.observe(stage.value);
}

watch(open, async (value) => {
  if (!value) {
    observer?.disconnect();
    observer = null;
    return;
  }
  await nextTick();
  paint();
  watchSize();
});

onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <button class="mc-btn mc-btn--sm snapshot-open" type="button" :aria-label="`${title}：查看草稿`" @click="open = true">
    <Icon name="eye" :size="14" />
    查看草稿
  </button>

  <AppModal
    :open="open"
    :title="title"
    description="交卷时保存的原题演算，只读回看，不能修改。"
    width="920px"
    @close="open = false"
  >
    <div ref="stage" class="snapshot" :class="{ 'snapshot--paper': board }">
      <canvas
        ref="canvas"
        class="snapshot__canvas"
        :data-draft-paper="board ? '' : undefined"
        role="img"
        :aria-label="`${title}回看`"
      />
    </div>
    <template #footer>
      <button class="mc-btn" type="button" @click="open = false">关闭</button>
    </template>
  </AppModal>
</template>

<style scoped>
.snapshot-open {
  align-self: flex-start;
}

.snapshot {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 160px;
  padding: var(--mc-space-3);
  overflow: auto;
  border: 1px solid var(--mc-border);
  border-radius: var(--mc-radius);
  background: var(--mc-bg-sunken);
}

.snapshot--paper {
  background: var(--mc-paper-bg);
}

.snapshot__canvas {
  display: block;
  border-radius: var(--mc-radius-xs);
}

@media (max-width: 1023px) {
  .snapshot-open {
    min-height: var(--mc-touch-target-mobile);
  }

  .snapshot {
    padding: var(--mc-space-2);
  }
}
</style>
