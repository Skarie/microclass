import {
  ERASER_BRUSH_PX,
  TEXT_FONT_SIZE_DEFAULT,
  catmullRomSegments,
  kindOf,
  normalizedRect,
  radiusPx,
  type DraftBox,
} from './draft-geometry';
import type { DraftInk, DraftPoint, DraftStroke } from './use-quiz-draft';

/**
 * 草稿笔迹的 canvas 绘制：只负责「把一条笔画画出来」。
 *
 * 颜色从 tokens.css 的 --mc-ink-* 读，深浅色主题切换后下一次重绘就跟着变；
 * 几何图形、曲线、自由笔迹共用同一套绘制/撤销逻辑（都是一条 stroke）。
 * 局部擦除是 kind=erase 的笔画：渲染时 `destination-out` 扣掉之前画过的像素，
 * 因为每帧都是「清空 → 按顺序重画」，所以擦除结果可重放、可撤销、缩放不跑。
 */

/** 默认墨迹粗细（CSS px）：中号 4px；旧笔画没有 width 时也走这里 */
export const INK_WIDTH = 4;
/** 整笔擦除的命中半径（CSS px） */
export const ERASE_RADIUS = 12;
/** 文字字体：与界面一致的系统字体栈，canvas 不认 CSS 变量，只能写全 */
export const DRAFT_FONT_FAMILY =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
export { ERASER_BRUSH_PX };

const INK_VARS: Record<DraftInk, string> = {
  black: '--mc-ink-black',
  red: '--mc-ink-red',
  blue: '--mc-ink-blue',
  green: '--mc-ink-green',
};

export type InkPalette = Record<DraftInk, string>;

/**
 * 读出四色墨迹；每次重绘读一次，避免逐笔触发样式计算。
 *
 * `scope` 用来支持「白板纸面」：白板的 canvas 带 `data-draft-paper`，
 * 在它身上读会拿到 tokens.css 里的深墨覆盖值；不传就按当前主题读。
 */
export function readInkPalette(scope: Element | null = document.documentElement): InkPalette {
  const style = getComputedStyle(scope ?? document.documentElement);
  const read = (name: string): string => style.getPropertyValue(name).trim();
  return {
    black: read(INK_VARS.black),
    red: read(INK_VARS.red),
    blue: read(INK_VARS.blue),
    green: read(INK_VARS.green),
  };
}

export function inkColor(palette: InkPalette, ink?: DraftInk): string {
  return ink ? palette[ink] : palette.black;
}

const px = (point: DraftPoint, box: DraftBox): DraftPoint => ({
  x: point.x * box.width,
  y: point.y * box.height,
});

/** 单点（点一下不拖）：画一个直径等于笔宽的实心圆点 */
function dot(ctx: CanvasRenderingContext2D, point: DraftPoint, box: DraftBox, width: number): void {
  const center = px(point, box);
  ctx.beginPath();
  ctx.arc(center.x, center.y, width / 2, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * 自由笔迹：用「中点二次贝塞尔」平滑，避免鼠标事件稀疏时出现折线感。
 * 每个原始采样点作为控制点、相邻两点的中点作为曲线终点，最后补到最后一个点。
 */
function traceFree(ctx: CanvasRenderingContext2D, points: DraftPoint[], box: DraftBox): void {
  const first = points[0];
  if (!first) return;
  const start = px(first, box);
  ctx.moveTo(start.x, start.y);
  for (let i = 1; i < points.length - 1; i += 1) {
    const current = points[i];
    const next = points[i + 1];
    if (!current || !next) continue;
    const control = px(current, box);
    const mid = px({ x: (current.x + next.x) / 2, y: (current.y + next.y) / 2 }, box);
    ctx.quadraticCurveTo(control.x, control.y, mid.x, mid.y);
  }
  const last = points[points.length - 1];
  if (last) {
    const end = px(last, box);
    ctx.lineTo(end.x, end.y);
  }
}

/** 曲线：锚点之间用 Catmull-Rom 转成的三次贝塞尔，曲线严格过每个锚点 */
function traceCurve(ctx: CanvasRenderingContext2D, points: DraftPoint[], box: DraftBox): void {
  const segments = catmullRomSegments(points);
  const first = segments[0]?.from;
  if (first) {
    const start = px(first, box);
    ctx.moveTo(start.x, start.y);
  }
  for (const segment of segments) {
    const c1 = px(segment.c1, box);
    const c2 = px(segment.c2, box);
    const to = px(segment.to, box);
    ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, to.x, to.y);
  }
}

/**
 * 画一条笔画（自由笔迹 / 几何图形 / 曲线 / 局部擦除）。
 * `lineWidth` 只作为兜底；每条笔画自己的 width 优先（旧笔画没有 width）。
 */
export function drawStroke(
  ctx: CanvasRenderingContext2D,
  stroke: DraftStroke,
  box: DraftBox,
  color: string,
  lineWidth = INK_WIDTH,
): void {
  const start = stroke.points[0];
  if (!start) return;
  const kind = kindOf(stroke);
  // 数学几何由 math-render 按坐标系绘制，普通笔画层跳过，避免画两遍
  if (kind.startsWith('math-')) return;
  const width = stroke.width ?? lineWidth;

  if (kind === 'erase') {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = '#000';
    ctx.fillStyle = '#000';
    ctx.lineWidth = width || ERASER_BRUSH_PX;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (stroke.points.length === 1) {
      dot(ctx, start, box, ctx.lineWidth);
    } else {
      ctx.beginPath();
      traceFree(ctx, stroke.points, box);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (kind === 'text') {
    const fontSize = stroke.fontSize ?? TEXT_FONT_SIZE_DEFAULT;
    const at = px(start, box);
    ctx.save();
    ctx.fillStyle = color;
    ctx.font = `600 ${fontSize}px ${DRAFT_FONT_FAMILY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(stroke.text ?? '', at.x, at.y);
    ctx.restore();
    return;
  }

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (stroke.points.length === 1) {
    dot(ctx, start, box, width);
    return;
  }
  if (kind === 'free') {
    ctx.beginPath();
    traceFree(ctx, stroke.points, box);
    ctx.stroke();
    return;
  }
  if (kind === 'curve') {
    ctx.beginPath();
    traceCurve(ctx, stroke.points, box);
    ctx.stroke();
    return;
  }

  const end = stroke.points[stroke.points.length - 1] ?? start;
  if (kind === 'line') {
    ctx.beginPath();
    const a = px(start, box);
    const b = px(end, box);
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    return;
  }
  if (kind === 'rect') {
    const rect = normalizedRect(start, end);
    ctx.beginPath();
    ctx.rect(rect.x * box.width, rect.y * box.height, rect.w * box.width, rect.h * box.height);
    ctx.stroke();
    return;
  }
  const center = px(start, box);
  ctx.beginPath();
  ctx.arc(center.x, center.y, radiusPx(start, end, box), 0, Math.PI * 2);
  ctx.stroke();
}

/** 曲线未完成时画锚点：让用户看见「点已经放下了」，避免以为没反应 */
export function drawAnchors(ctx: CanvasRenderingContext2D, points: DraftPoint[], box: DraftBox, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  for (const point of points) {
    const center = px(point, box);
    ctx.beginPath();
    ctx.arc(center.x, center.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
