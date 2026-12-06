import { nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue';
import { hitStroke, type DraftBox } from './draft-geometry';
import { ERASE_RADIUS, ERASER_BRUSH_PX, readInkPalette } from './draft-render';
import { renderScene } from './draft-scene';
import { screenToDraft } from './draft-view';
import { useDraftCurve } from './use-draft-curve';
import { useDraftGesture } from './use-draft-gesture';
import { useDraftText } from './use-draft-text';
import type { DraftPoint, DraftStroke, DraftTool } from './use-quiz-draft';
import type { DraftStore } from './use-draft-context';
import type { MathScene } from '../views/quiz/draft-math/types';

/**
 * Canvas 2D 画板的指针交互：自由笔 / 直线 / 矩形 / 圆 / 曲线 / 橡皮（整笔、局部）、
 * 文字标注、视图缩放平移、窗口缩放重绘、高 DPI。
 *
 * 坐标全部存归一化值（相对未缩放画布），渲染时先套视图变换；落笔时按逆变换映射，
 * 所以缩放、平移、切白板、改窗口大小都不会让笔迹跑位。
 * 这一层只做「调度」：曲线 / 手势 / 文字 / 数学画板各在独立 composable 里。
 */

interface DraftCanvasOptions {
  canvas: Ref<HTMLCanvasElement | null>;
  stage: Ref<HTMLElement | null>;
  store: DraftStore;
  /** 数学画板：进入数学模式后接管指针，并给渲染层提供场景快照 */
  mathDown?: (event: PointerEvent) => boolean;
  mathMove?: (event: PointerEvent) => boolean;
  mathFinish?: (event: PointerEvent) => boolean;
  mathScene?: () => MathScene | null;
}

/** 拖拽类工具 → 笔画类型（pen 走自由笔迹；curve / eraser / text 单独处理） */
const SHAPE_OF: Partial<Record<DraftTool, DraftStroke['kind']>> = { line: 'line', rect: 'rect', circle: 'circle' };

export function useDraftCanvas(options: DraftCanvasOptions) {
  const { store } = options;
  const drawing = ref(false);
  const wholeErase = ref(false);
  const preview = ref<DraftStroke | null>(null);
  const erasePreview = ref<DraftStroke | null>(null);
  const erased = new Set<DraftStroke>();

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
    const style = getComputedStyle(el);
    const palette = readInkPalette(el);
    renderScene(ctx, {
      size,
      view: store.view.value,
      palette,
      strokes: store.strokes.value,
      board: store.board.value,
      grid: store.grid.value,
      gridColor: style.getPropertyValue('--mc-paper-fg').trim() || palette.black,
      selectedColor: style.getPropertyValue('--mc-primary').trim() || palette.black,
      erased,
      preview: preview.value,
      erasePreview: erasePreview.value,
      curveAnchors: store.curvePoints.value,
      curveHover: curve.hover.value,
      curveInk: store.ink.value,
      curveWidth: store.inkWidth.value,
      selected: text.selected.value,
      math: options.mathScene?.() ?? null,
    });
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
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    render();
  }

  function pointOf(event: PointerEvent): DraftPoint | null {
    const el = options.canvas.value;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return screenToDraft(event.clientX, event.clientY, rect, store.view.value);
  }

  function cancelStroke(): void {
    drawing.value = false;
    wholeErase.value = false;
    erased.clear();
    preview.value = null;
    erasePreview.value = null;
    render();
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

  const text = useDraftText({ canvas: options.canvas, store });
  const curve = useDraftCurve({ store, render });
  const gesture = useDraftGesture({ canvas: options.canvas, store, onInterrupt: cancelStroke });

  function down(event: PointerEvent): void {
    if (gesture.begin(event)) {
      if (drawing.value) cancelStroke();
      return;
    }
    if (drawing.value) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    // 数学模式先接管：选几何对象 / 定圆心，画布不落墨
    if (options.mathDown?.(event)) {
      event.preventDefault();
      return;
    }
    const point = pointOf(event);
    if (!point) return;
    if (text.down(event, point)) {
      // 输入框在 pointerdown 的微任务里挂载；必须阻止画布层抢焦点，否则输入框会闪一下消失
      event.preventDefault();
      return;
    }
    const tool = store.tool.value;
    if (tool === 'move') return;
    event.preventDefault();
    if (tool === 'curve') {
      curve.tap(event, point);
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
    if (gesture.move(event)) return;
    if (options.mathMove?.(event)) return;
    const point = pointOf(event);
    if (!point) return;
    if (text.move(event, point)) return;
    if (!drawing.value) {
      if (store.tool.value === 'curve' && store.curvePoints.value.length > 0) curve.hoverAt(point);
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
    else stroke.points = [stroke.points[0] ?? point, point];
    render();
  }

  function release(event?: PointerEvent): void {
    const el = options.canvas.value;
    if (el && event && el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);
  }

  function finish(event?: PointerEvent): void {
    if (event && gesture.end(event)) {
      release(event);
      return;
    }
    if (event && options.mathFinish?.(event)) {
      release(event);
      return;
    }
    if (text.up()) {
      release(event);
      return;
    }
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
    if (text.dragging.value) text.up();
    gesture.cancel();
    cancelStroke();
  }

  function leave(): void {
    if (drawing.value || !store.curvePoints.value.length) return;
    curve.clear();
    render();
  }

  function reset(): void {
    cancelStroke();
    text.reset();
    curve.reset();
    gesture.cancel();
  }

  watch(
    () => [
      store.strokes.value,
      store.view.value,
      store.board.value,
      store.grid.value,
      text.selected.value,
      options.mathScene?.(),
    ],
    () => render(),
  );

  onMounted(() => {
    void nextTick(() => {
      resize();
      observer = new ResizeObserver(() => resize());
      if (options.stage.value) observer.observe(options.stage.value);
    });
  });

  let observer: ResizeObserver | null = null;

  onBeforeUnmount(() => {
    observer?.disconnect();
    observer = null;
    reset();
  });

  return { drawing, down, move, finish, cancel, leave, render, resize, text, gesture };
}
