import { nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue';
import { hitStroke, type DraftBox } from './draft-geometry';
import { ERASE_RADIUS, drawStroke, inkColor, readInkPalette } from './draft-render';
import type { DraftInk, DraftPoint, DraftStroke, DraftTool } from './use-quiz-draft';

/**
 * Canvas 2D 画板的指针交互：自由笔 / 直线 / 矩形 / 圆（拖拽 + 实时预览）/ 橡皮（整条擦除）、
 * 窗口缩放重绘、高 DPI。
 *
 * 坐标全部存归一化值，所以窗口变化、切白板放大后只要重绘就能保住已有笔画。
 * 笔画真源在 use-quiz-draft 的 Map 里，这里只负责"当前这一笔"的临时状态。
 */

interface DraftCanvasOptions {
  canvas: Ref<HTMLCanvasElement | null>;
  stage: Ref<HTMLElement | null>;
  /** 读取当前题的笔画（父级 Map 的投影） */
  strokes: () => DraftStroke[];
  /** 当前工具与墨色由上层 store 持有，切换后下一笔生效 */
  tool: Ref<DraftTool>;
  ink: Ref<DraftInk>;
  /** 一次操作结束：提交完整的新笔画数组 */
  commit: (next: DraftStroke[]) => void;
}

/** 工具 → 笔画类型（pen 不在表里，走自由笔迹） */
const SHAPE_OF: Partial<Record<DraftTool, DraftStroke['kind']>> = {
  line: 'line',
  rect: 'rect',
  circle: 'circle',
};

export function useDraftCanvas(options: DraftCanvasOptions) {
  const drawing = ref(false);
  const erasing = ref(false);
  /** 正在拖的这一笔（自由笔迹会边拖边加点，几何图只更新第二个点） */
  const preview = ref<DraftStroke | null>(null);
  /** 本次橡皮拖动中命中的笔画（按对象引用），松手后一次性提交 */
  const erased = new Set<DraftStroke>();
  let observer: ResizeObserver | null = null;

  function box(): DraftBox | null {
    const rect = options.canvas.value?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    return { width: rect.width, height: rect.height };
  }

  function render(): void {
    const el = options.canvas.value;
    const ctx = el?.getContext('2d');
    const size = box();
    if (!el || !ctx || !size) return;
    ctx.clearRect(0, 0, size.width, size.height);
    const palette = readInkPalette(el);
    for (const stroke of options.strokes()) {
      if (erased.has(stroke)) continue;
      drawStroke(ctx, stroke, size, inkColor(palette, stroke.ink));
    }
    const active = preview.value;
    if (active && !erased.has(active)) drawStroke(ctx, active, size, inkColor(palette, active.ink));
  }

  function resize(): void {
    const el = options.canvas.value;
    const size = box();
    if (!el || !size) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    el.width = Math.round(size.width * ratio);
    el.height = Math.round(size.height * ratio);
    const ctx = el.getContext('2d');
    if (!ctx) return;
    // 用设备像素放大位图，但绘制仍按 CSS px 记坐标，避免高分屏发虚
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    render();
  }

  function pointOf(event: PointerEvent): DraftPoint | null {
    const el = options.canvas.value;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height };
  }

  function eraseAt(point: DraftPoint): void {
    const size = box();
    const ctx = options.canvas.value?.getContext('2d');
    if (!size || !ctx) return;
    const px = point.x * size.width;
    const py = point.y * size.height;
    let changed = false;
    for (const stroke of options.strokes()) {
      if (!erased.has(stroke) && hitStroke(stroke, px, py, size, ERASE_RADIUS)) {
        erased.add(stroke);
        changed = true;
      }
    }
    if (changed) render();
  }

  function down(event: PointerEvent): void {
    if (drawing.value) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const point = pointOf(event);
    if (!point) return;
    event.preventDefault();
    options.canvas.value?.setPointerCapture(event.pointerId);
    drawing.value = true;
    if (options.tool.value === 'eraser') {
      erasing.value = true;
      eraseAt(point);
      return;
    }
    preview.value = { points: [point], kind: SHAPE_OF[options.tool.value] ?? 'free', ink: options.ink.value };
    render();
  }

  function move(event: PointerEvent): void {
    if (!drawing.value) return;
    const point = pointOf(event);
    if (!point) return;
    if (erasing.value) {
      eraseAt(point);
      return;
    }
    const stroke = preview.value;
    if (!stroke) return;
    if (stroke.kind === 'free') {
      const last = stroke.points[stroke.points.length - 1];
      if (last && Math.hypot(point.x - last.x, point.y - last.y) < 0.0005) return;
      stroke.points.push(point);
    } else {
      // 几何图形只用起止两点，拖动中不断替换终点 → 实时预览
      stroke.points = [stroke.points[0] ?? point, point];
    }
    render();
  }

  function finish(event?: PointerEvent): void {
    const el = options.canvas.value;
    if (el && event && el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);
    drawing.value = false;
    if (erasing.value) {
      erasing.value = false;
      const current = options.strokes();
      const next = current.filter((stroke) => !erased.has(stroke));
      const changed = next.length !== current.length;
      erased.clear();
      if (changed) options.commit(next);
      return;
    }
    const stroke = preview.value;
    preview.value = null;
    if (stroke) options.commit([...options.strokes(), { ...stroke, points: stroke.points.slice() }]);
    else render();
  }

  function cancel(event: PointerEvent): void {
    const el = options.canvas.value;
    if (el && el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);
    drawing.value = false;
    erasing.value = false;
    erased.clear();
    preview.value = null;
    render();
  }

  function reset(): void {
    drawing.value = false;
    erasing.value = false;
    erased.clear();
    preview.value = null;
  }

  watch(
    () => options.strokes(),
    () => {
      render();
    },
  );

  // 画板挂载时取一次尺寸；之后交给 ResizeObserver（切白板、改窗口、题卡长高都走它）
  onMounted(() => {
    void nextTick(() => {
      resize();
      observer = new ResizeObserver(() => resize());
      if (options.stage.value) observer.observe(options.stage.value);
    });
  });

  onBeforeUnmount(() => {
    observer?.disconnect();
    observer = null;
  });

  return { drawing, preview, down, move, finish, cancel, reset, render, resize };
}
