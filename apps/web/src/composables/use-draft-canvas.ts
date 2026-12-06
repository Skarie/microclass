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

/**
 * Canvas 2D 画板的指针交互：自由笔 / 直线 / 矩形 / 圆 / 曲线 / 橡皮（整笔、局部）、
 * 文字标注、视图缩放平移、窗口缩放重绘、高 DPI。
 *
 * 坐标全部存归一化值（相对未缩放画布），渲染时先套视图变换；落笔时按逆变换映射，
 * 所以缩放、平移、切白板、改窗口大小都不会让笔迹跑位。
 *
 * 这一层只做「调度」：曲线在 `use-draft-curve`、手势在 `use-draft-gesture`、
 * 文字在 `use-draft-text`，各自独立可测，主画布保持在一屏能读完的长度。
 */

interface DraftCanvasOptions {
  canvas: Ref<HTMLCanvasElement | null>;
  stage: Ref<HTMLElement | null>;
  store: DraftStore;
}

/** 拖拽类工具 → 笔画类型（pen 走自由笔迹；curve / eraser / text 单独处理） */
const SHAPE_OF: Partial<Record<DraftTool, DraftStroke['kind']>> = { line: 'line', rect: 'rect', circle: 'circle' };

export function useDraftCanvas(options: DraftCanvasOptions) {
  const { store } = options;
  const drawing = ref(false);
  /** 整笔擦除中（按命中删整条）；局部擦除走 erasePreview */
  const wholeErase = ref(false);
  /** 正在拖的这一笔：自由笔边拖边加点，几何图只更新第二个点 */
  const preview = ref<DraftStroke | null>(null);
  /** 局部擦除的临时轨迹：松手后作为 kind=erase 的笔画提交 */
  const erasePreview = ref<DraftStroke | null>(null);
  /** 本次整笔擦命中的笔画（按对象引用），松手后一次性提交 */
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
    // 用设备像素放大位图，但绘制仍按 CSS px 记坐标，避免高分屏发虚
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
    // 手势优先：双指 / 空格拖 / 中键拖会打断刚开始的笔画
    if (gesture.begin(event)) {
      if (drawing.value) cancelStroke();
      return;
    }
    if (drawing.value) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const point = pointOf(event);
    if (!point) return;
    if (text.down(event, point)) {
      // 文字输入框在 pointerdown 的微任务里挂载并聚焦；必须阻止浏览器默认的
      // 「聚焦到 tabindex=0 的画布层」，否则输入框刚聚焦就被 stage 抢走（表现为闪一下消失）
      event.preventDefault();
      return;
    }
    const tool = store.tool.value;
    // 移动题图：画布不落笔，图片拖动由 QuizDraftImageMover 在画布上做命中转发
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
    const point = pointOf(event);
    if (!point) return;
    if (text.move(event, point)) return;
    if (!drawing.value) {
      // 曲线没按住也在预览：指针移到哪，最后一段就跟到哪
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
    // 几何图形只用起止两点，拖动中不断替换终点 → 实时预览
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

  // 笔画、视图、纸面、网格、文字选中都是「只影响画面」的状态：一变就重画
  watch(
    () => [store.strokes.value, store.view.value, store.board.value, store.grid.value, text.selected.value],
    () => render(),
  );

  // 画板挂载时取一次尺寸；之后交给 ResizeObserver（切白板、改窗口、题卡长高都走它）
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
