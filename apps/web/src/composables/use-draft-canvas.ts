import { nextTick, onBeforeUnmount, ref, watch, type Ref } from 'vue';
import type { DraftPoint, DraftStroke } from './use-quiz-draft';

/**
 * Canvas 2D 画板的指针交互：笔 / 橡皮（整条擦除）/ 撤销、窗口缩放重绘、高 DPI。
 * 坐标全部存归一化值，所以窗口变化后只要重绘就能保住已有笔画。
 * 笔画真源在 use-quiz-draft 的 Map 里，这里只负责"当前这一笔"的临时状态。
 */

export type DraftTool = 'pen' | 'eraser';

interface DraftCanvasOptions {
  canvas: Ref<HTMLCanvasElement | null>;
  stage: Ref<HTMLElement | null>;
  open: Ref<boolean>;
  /** 读取当前题的笔画（父级 Map 的投影） */
  strokes: () => DraftStroke[];
  /** 一次操作结束：提交完整的新笔画数组 */
  commit: (next: DraftStroke[]) => void;
}

/** 墨迹粗细（CSS px）。 */
const INK_WIDTH = 2;
/** 橡皮命中半径（CSS px）：落在笔画附近即整条擦除。 */
const ERASE_RADIUS = 12;
/** 墨迹颜色跟随正文 token，深浅色主题都清晰。 */
const INK_TOKEN = '--mc-text';

export function useDraftCanvas(options: DraftCanvasOptions) {
  const tool = ref<DraftTool>('pen');
  const drawing = ref(false);
  const erasing = ref(false);
  const active = ref<DraftStroke | null>(null);
  /** 本次橡皮拖动中命中的笔画（按对象引用），松手后一次性提交。 */
  const erased = new Set<DraftStroke>();
  let observer: ResizeObserver | null = null;

  function ink(): string {
    return getComputedStyle(document.documentElement).getPropertyValue(INK_TOKEN).trim();
  }

  function drawStroke(ctx: CanvasRenderingContext2D, stroke: DraftStroke, width: number, height: number): void {
    const first = stroke.points[0];
    if (!first) return;
    ctx.beginPath();
    if (stroke.points.length === 1) {
      ctx.arc(first.x * width, first.y * height, INK_WIDTH / 2, 0, Math.PI * 2);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fill();
      return;
    }
    ctx.moveTo(first.x * width, first.y * height);
    for (let i = 1; i < stroke.points.length; i += 1) {
      const p = stroke.points[i];
      if (p) ctx.lineTo(p.x * width, p.y * height);
    }
    ctx.stroke();
  }

  function render(): void {
    const el = options.canvas.value;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    ctx.clearRect(0, 0, rect.width, rect.height);
    ctx.strokeStyle = ink();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = INK_WIDTH;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const stroke of options.strokes()) {
      if (!erased.has(stroke)) drawStroke(ctx, stroke, rect.width, rect.height);
    }
    if (active.value && !erased.has(active.value)) drawStroke(ctx, active.value, rect.width, rect.height);
  }

  function resize(): void {
    const el = options.canvas.value;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    el.width = Math.round(rect.width * ratio);
    el.height = Math.round(rect.height * ratio);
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

  function hit(stroke: DraftStroke, px: number, py: number, width: number, height: number): boolean {
    if (stroke.points.length === 0) return false;
    const first = stroke.points[0];
    if (!first) return false;
    if (stroke.points.length === 1) {
      return Math.hypot(px - first.x * width, py - first.y * height) <= ERASE_RADIUS;
    }
    for (let i = 1; i < stroke.points.length; i += 1) {
      const a = stroke.points[i - 1];
      const b = stroke.points[i];
      if (!a || !b) continue;
      const ax = a.x * width;
      const ay = a.y * height;
      const bx = b.x * width;
      const by = b.y * height;
      const dx = bx - ax;
      const dy = by - ay;
      const length = dx * dx + dy * dy;
      const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length));
      if (Math.hypot(px - (ax + t * dx), py - (ay + t * dy)) <= ERASE_RADIUS) return true;
    }
    return false;
  }

  function eraseAt(point: DraftPoint): void {
    const el = options.canvas.value;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const rect = el.getBoundingClientRect();
    const px = point.x * rect.width;
    const py = point.y * rect.height;
    let changed = false;
    for (const stroke of options.strokes()) {
      if (!erased.has(stroke) && hit(stroke, px, py, rect.width, rect.height)) {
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
    if (tool.value === 'eraser') {
      erasing.value = true;
      eraseAt(point);
      return;
    }
    active.value = { points: [point] };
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
    const stroke = active.value;
    if (!stroke) return;
    const last = stroke.points[stroke.points.length - 1];
    if (last && Math.hypot(point.x - last.x, point.y - last.y) < 0.0005) return;
    stroke.points.push(point);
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
    const stroke = active.value;
    active.value = null;
    if (stroke) options.commit([...options.strokes(), { points: stroke.points.slice() }]);
  }

  function cancel(event: PointerEvent): void {
    const el = options.canvas.value;
    if (el && el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);
    drawing.value = false;
    erasing.value = false;
    erased.clear();
    active.value = null;
    render();
  }

  function reset(): void {
    drawing.value = false;
    erasing.value = false;
    erased.clear();
    active.value = null;
  }

  watch(
    () => options.open.value,
    (open) => {
      if (!open) {
        observer?.disconnect();
        observer = null;
        reset();
        return;
      }
      void nextTick(() => {
        resize();
        observer = new ResizeObserver(() => resize());
        if (options.stage.value) observer.observe(options.stage.value);
      });
    },
  );

  // 换题 / 撤销 / 清空都会替换笔画数组：重绘整块画板，旧内容自然消失
  watch(
    () => options.strokes(),
    () => {
      if (options.open.value) render();
    },
  );

  onBeforeUnmount(() => {
    observer?.disconnect();
    observer = null;
  });

  return { tool, drawing, active, down, move, finish, cancel, reset, render, resize };
}
