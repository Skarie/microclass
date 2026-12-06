import { nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue';
import { hitStroke, type DraftBox } from './draft-geometry';
import { ERASE_RADIUS, ERASER_BRUSH_PX, drawAnchors, drawStroke, inkColor, readInkPalette } from './draft-render';
import type { DraftPoint, DraftStroke, DraftTool } from './use-quiz-draft';
import type { DraftStore } from './use-draft-context';

/**
 * Canvas 2D 画板的指针交互：自由笔 / 直线 / 矩形 / 圆 / 曲线 / 橡皮（整笔、局部）、
 * 窗口缩放重绘、高 DPI。坐标全部存归一化值，窗口变化、切白板放大后重绘即可保住笔迹。
 * 笔画真源在 use-quiz-draft 的 Map 里，这里只持有「当前这一笔」的临时状态；
 * 曲线例外：未完成锚点存在 store 里（工具条要显示已放点数并支持完成/取消）。
 */

interface DraftCanvasOptions {
  canvas: Ref<HTMLCanvasElement | null>;
  stage: Ref<HTMLElement | null>;
  store: DraftStore;
}

/** 拖拽类工具 → 笔画类型（pen 走自由笔迹；curve / eraser 单独处理） */
const SHAPE_OF: Partial<Record<DraftTool, DraftStroke['kind']>> = { line: 'line', rect: 'rect', circle: 'circle' };
/** 双击判定窗口（毫秒）与两次点击的距离阈值（归一化） */
const DOUBLE_TAP_MS = 320;
const DOUBLE_TAP_GAP = 0.02;

export function useDraftCanvas(options: DraftCanvasOptions) {
  const { store } = options;
  const drawing = ref(false);
  /** 整笔擦除中（按命中删整条）；局部擦除走 erasePreview */
  const wholeErase = ref(false);
  /** 正在拖的这一笔：自由笔边拖边加点，几何图只更新第二个点 */
  const preview = ref<DraftStroke | null>(null);
  /** 局部擦除的临时轨迹：松手后作为 kind=erase 的笔画提交 */
  const erasePreview = ref<DraftStroke | null>(null);
  /** 曲线的指针悬停位置：只用于实时预览，不落笔 */
  const hover = ref<DraftPoint | null>(null);
  /** 本次整笔擦命中的笔画（按对象引用），松手后一次性提交 */
  const erased = new Set<DraftStroke>();
  let observer: ResizeObserver | null = null;
  let lastTapAt = 0;
  let lastTapPoint: DraftPoint | null = null;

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
    for (const stroke of store.strokes.value) {
      if (erased.has(stroke)) continue;
      drawStroke(ctx, stroke, size, inkColor(palette, stroke.ink));
    }
    const active = preview.value;
    if (active && !erased.has(active)) drawStroke(ctx, active, size, inkColor(palette, active.ink));
    if (erasePreview.value) drawStroke(ctx, erasePreview.value, size, inkColor(palette));
    const anchors = store.curvePoints.value;
    if (anchors.length > 0) {
      const points = hover.value ? [...anchors, hover.value] : anchors;
      const ink = inkColor(palette, store.ink.value);
      const kind = points.length > 1 ? 'curve' : 'free';
      drawStroke(ctx, { points, kind, ink: store.ink.value, width: store.inkWidth.value }, size, ink);
      drawAnchors(ctx, anchors, size, ink);
    }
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
    for (const stroke of store.strokes.value) {
      if (!erased.has(stroke) && hitStroke(stroke, px, py, size, ERASE_RADIUS)) {
        erased.add(stroke);
        changed = true;
      }
    }
    if (changed) render();
  }

  /** 曲线：点一下加一个锚点；双击（鼠标 detail≥2 或 320ms 内原地再点）结束 */
  function curveTap(event: PointerEvent, point: DraftPoint): void {
    const now = performance.now();
    const last = lastTapPoint;
    const near = last ? Math.hypot(point.x - last.x, point.y - last.y) < DOUBLE_TAP_GAP : false;
    const isDouble = event.detail >= 2 || (near && now - lastTapAt < DOUBLE_TAP_MS);
    lastTapAt = now;
    lastTapPoint = point;
    if (isDouble && store.curvePoints.value.length >= 2) {
      hover.value = null;
      store.finishCurve();
      render();
      return;
    }
    const anchors = store.curvePoints.value;
    const tail = anchors[anchors.length - 1];
    if (tail && Math.hypot(point.x - tail.x, point.y - tail.y) < 0.0005) return;
    store.addCurvePoint(point);
    hover.value = point;
    render();
  }

  function down(event: PointerEvent): void {
    if (drawing.value) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const point = pointOf(event);
    if (!point) return;
    const tool = store.tool.value;
    // 移动题图：画布不落笔，图片拖动由 QuizDraftImageMover 在画布上做命中转发
    if (tool === 'move') return;
    event.preventDefault();
    if (tool === 'curve') {
      curveTap(event, point);
      return;
    }
    options.canvas.value?.setPointerCapture(event.pointerId);
    drawing.value = true;
    if (tool === 'eraser') {
      if (store.eraseMode.value === 'pixel') {
        erasePreview.value = { points: [point], kind: 'erase', width: ERASER_BRUSH_PX };
        render();
      } else {
        wholeErase.value = true;
        eraseAt(point);
      }
      return;
    }
    preview.value = {
      points: [point],
      kind: SHAPE_OF[tool] ?? 'free',
      ink: store.ink.value,
      width: store.inkWidth.value,
    };
    render();
  }

  function move(event: PointerEvent): void {
    const point = pointOf(event);
    if (!point) return;
    if (!drawing.value) {
      // 曲线没按住也在预览：指针移到哪，最后一段就跟到哪
      if (store.tool.value === 'curve' && store.curvePoints.value.length > 0) {
        hover.value = point;
        render();
      }
      return;
    }
    if (wholeErase.value) {
      eraseAt(point);
      return;
    }
    const erase = erasePreview.value;
    if (erase) {
      const last = erase.points[erase.points.length - 1];
      if (last && Math.hypot(point.x - last.x, point.y - last.y) < 0.0005) return;
      erase.points.push(point);
      render();
      return;
    }
    const stroke = preview.value;
    if (!stroke) return;
    const last = stroke.points[stroke.points.length - 1];
    if (last && Math.hypot(point.x - last.x, point.y - last.y) < 0.0005) return;
    if (stroke.kind === 'free') stroke.points.push(point);
    // 几何图形只用起止两点，拖动中不断替换终点 → 实时预览
    else stroke.points = [stroke.points[0] ?? point, point];
    render();
  }

  function release(event?: PointerEvent): void {
    const el = options.canvas.value;
    if (el && event && el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);
  }

  function finish(event?: PointerEvent): void {
    release(event);
    if (!drawing.value) return;
    drawing.value = false;
    if (wholeErase.value) {
      wholeErase.value = false;
      const current = store.strokes.value;
      const next = current.filter((stroke) => !erased.has(stroke));
      const changed = next.length !== current.length;
      erased.clear();
      if (changed) store.replace(store.currentId.value, next);
      else render();
      return;
    }
    const erase = erasePreview.value;
    if (erase) {
      erasePreview.value = null;
      store.replace(store.currentId.value, [...store.strokes.value, { ...erase, points: erase.points.slice() }]);
      return;
    }
    const stroke = preview.value;
    preview.value = null;
    if (stroke)
      store.replace(store.currentId.value, [...store.strokes.value, { ...stroke, points: stroke.points.slice() }]);
    else render();
  }

  function cancel(event?: PointerEvent): void {
    release(event);
    drawing.value = false;
    wholeErase.value = false;
    erased.clear();
    preview.value = null;
    erasePreview.value = null;
    render();
  }

  function leave(): void {
    if (drawing.value || !store.curvePoints.value.length) return;
    hover.value = null;
    render();
  }

  function reset(): void {
    drawing.value = false;
    wholeErase.value = false;
    erased.clear();
    preview.value = null;
    erasePreview.value = null;
    hover.value = null;
    lastTapPoint = null;
  }

  watch(
    () => store.strokes.value,
    () => render(),
  );
  watch(
    () => store.curvePoints.value,
    () => {
      if (store.curvePoints.value.length === 0) hover.value = null;
      render();
    },
  );
  // 从曲线切走：已经点过两个点就落笔（别让用户白点），不足两点视为放弃
  watch(
    () => store.tool.value,
    (next, previous) => {
      if (previous === 'curve' && next !== 'curve' && store.curvePoints.value.length > 0) {
        if (store.curvePoints.value.length >= 2) store.finishCurve();
        else store.cancelCurve();
      }
      hover.value = null;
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
    reset();
  });

  return { drawing, down, move, finish, cancel, leave, render, resize };
}
