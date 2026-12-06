import type { DraftPoint, DraftKind, DraftStroke } from './use-quiz-draft';

/**
 * 草稿几何：纯函数，不碰 DOM、不碰 canvas，方便单测。
 *
 * 坐标约定：笔画里存的是归一化点（0~1），渲染/命中时再按当前画布像素尺寸换算。
 * 这样窗口缩放、切白板（画布变大）后按比例重绘，笔迹不会跑。
 * 几何图形只存起止两点：
 *   - 直线：起点 → 终点
 *   - 矩形：两点当对角，任意方向拖都可以
 *   - 圆：起点是圆心，终点决定半径（像素距离），所以永远是正圆而不是椭圆
 */

export interface DraftBox {
  width: number;
  height: number;
}

/** 归一化矩形（x 为左上角，w/h 非负） */
export interface DraftRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** 笔画类型：老数据没有 kind，按自由笔迹处理 */
export function kindOf(stroke: DraftStroke): DraftKind {
  return stroke.kind ?? 'free';
}

/** 归一化两点 → 非负宽高的矩形（左上角 + 宽高） */
export function normalizedRect(a: DraftPoint, b: DraftPoint): DraftRect {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
}

/** 圆的像素半径：起点为圆心，终点到圆心的距离 */
export function radiusPx(a: DraftPoint, b: DraftPoint, box: DraftBox): number {
  return Math.hypot((b.x - a.x) * box.width, (b.y - a.y) * box.height);
}

/** 点到线段的最短距离 */
export function segmentDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** 描边（不是填充）命中：只认图形轮廓附近，圆圈内部不擦 */
function hitRectOutline(rect: DraftRect, px: number, py: number, box: DraftBox, radius: number): boolean {
  const x0 = rect.x * box.width;
  const y0 = rect.y * box.height;
  const x1 = (rect.x + rect.w) * box.width;
  const y1 = (rect.y + rect.h) * box.height;
  const edges: [number, number, number, number][] = [
    [x0, y0, x1, y0],
    [x1, y0, x1, y1],
    [x1, y1, x0, y1],
    [x0, y1, x0, y0],
  ];
  return edges.some(([ax, ay, bx, by]) => segmentDistance(px, py, ax, ay, bx, by) <= radius);
}

function hitFree(stroke: DraftStroke, px: number, py: number, box: DraftBox, radius: number): boolean {
  if (stroke.points.length === 0) return false;
  if (stroke.points.length === 1) {
    const only = stroke.points[0];
    if (!only) return false;
    return Math.hypot(px - only.x * box.width, py - only.y * box.height) <= radius;
  }
  for (let i = 1; i < stroke.points.length; i += 1) {
    const a = stroke.points[i - 1];
    const b = stroke.points[i];
    if (!a || !b) continue;
    const hit = segmentDistance(px, py, a.x * box.width, a.y * box.height, b.x * box.width, b.y * box.height);
    if (hit <= radius) return true;
  }
  return false;
}

/**
 * 命中判定（橡皮用）：端点/轨迹距离阈值内算命中。
 * 几何图形按「描边」判定，圆内部空白处擦不到，和视觉一致。
 */
export function hitStroke(stroke: DraftStroke, px: number, py: number, box: DraftBox, radius: number): boolean {
  const kind = kindOf(stroke);
  const start = stroke.points[0];
  const end = stroke.points[stroke.points.length - 1];
  if (kind === 'free') return hitFree(stroke, px, py, box, radius);
  if (!start || !end) return false;
  const sx = start.x * box.width;
  const sy = start.y * box.height;
  if (kind === 'line') {
    return segmentDistance(px, py, sx, sy, end.x * box.width, end.y * box.height) <= radius;
  }
  if (kind === 'rect') return hitRectOutline(normalizedRect(start, end), px, py, box, radius);
  return Math.abs(Math.hypot(px - sx, py - sy) - radiusPx(start, end, box)) <= radius;
}
