import type { DraftPoint, DraftKind, DraftStroke, DraftWidth } from './use-quiz-draft';

/**
 * 草稿几何：纯函数，不碰 DOM、不碰 canvas，方便单测。
 *
 * 坐标约定：笔画里存的是归一化点（0~1），渲染/命中时再按当前画布像素尺寸换算。
 * 这样窗口缩放、切白板（画布变大）后按比例重绘，笔迹不会跑。
 * 几何图形只存起止两点：
 *   - 直线：起点 → 终点
 *   - 矩形：两点当对角，任意方向拖都可以
 *   - 圆：起点是圆心，终点决定半径（像素距离），所以永远是正圆而不是椭圆
 *   - 曲线：每个锚点一个点，点与点之间用 Catmull-Rom 转三次贝塞尔平滑
 *   - 局部擦除：一条 kind=erase 的自由轨迹，渲染时用 destination-out 扣掉像素
 */

export interface DraftBox {
  width: number;
  height: number;
}

/** 笔宽三档的像素值：细 2 / 中 4 / 粗 6（桌面 CSS px，高 DPI 由画布缩放处理） */
export const INK_WIDTH_PX: Record<DraftWidth, number> = { thin: 2, medium: 4, thick: 6 };

/** 局部擦除的笔刷直径（CSS px）：比笔迹宽，擦起来跟手 */
export const ERASER_BRUSH_PX = 20;

/** 文字缺省字号与行高：落笔与命中用同一套，避免"看得见却选不中" */
export const TEXT_FONT_SIZE_DEFAULT = 18;
export const TEXT_LINE_HEIGHT = 1.25;

/** 文字宽度估算：CJK 按一个字宽、西文按 0.58 字宽；只用于选中框与命中，不参与排版 */
export function textWidthPx(text: string, fontSize: number): number {
  let width = 0;
  for (const char of text) {
    width += /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/.test(char) ? fontSize : fontSize * 0.58;
  }
  return Math.max(fontSize * 0.5, width);
}

/** 文字对象在画布上的像素包围盒（左上角为落点，textBaseline=top） */
export function textBoundsPx(stroke: DraftStroke, box: DraftBox): DraftRect {
  const point = stroke.points[0] ?? { x: 0, y: 0 };
  const fontSize = stroke.fontSize ?? TEXT_FONT_SIZE_DEFAULT;
  return {
    x: point.x * box.width,
    y: point.y * box.height,
    w: textWidthPx(stroke.text ?? '', fontSize),
    h: fontSize * TEXT_LINE_HEIGHT,
  };
}

/** 文字命中：落点周围一个包围盒；四边各留 4px，手指/触控笔都更好点中 */
export function hitText(stroke: DraftStroke, px: number, py: number, box: DraftBox): boolean {
  const rect = textBoundsPx(stroke, box);
  const pad = 4;
  return px >= rect.x - pad && px <= rect.x + rect.w + pad && py >= rect.y - pad && py <= rect.y + rect.h + pad;
}

/** 一段三次贝塞尔（归一化坐标，含起点、两个控制点、终点） */
export interface CurveSegment {
  from: DraftPoint;
  c1: DraftPoint;
  c2: DraftPoint;
  to: DraftPoint;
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

function hitPolyline(points: DraftPoint[], px: number, py: number, box: DraftBox, radius: number): boolean {
  if (points.length === 0) return false;
  if (points.length === 1) {
    const only = points[0];
    if (!only) return false;
    return Math.hypot(px - only.x * box.width, py - only.y * box.height) <= radius;
  }
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    if (!a || !b) continue;
    const hit = segmentDistance(px, py, a.x * box.width, a.y * box.height, b.x * box.width, b.y * box.height);
    if (hit <= radius) return true;
  }
  return false;
}

/**
 * Catmull-Rom → 三次贝塞尔：曲线工具用「过锚点」的平滑线，不是把点连成折线。
 * 每个锚点两侧各取一个邻居算切线，转成标准 bezier 控制点；少于 2 个点返回空。
 * 纯函数，渲染与命中（采样后）共用同一套曲线，保证"画出来"和"擦得到"一致。
 */
export function catmullRomSegments(points: DraftPoint[]): CurveSegment[] {
  const segments: CurveSegment[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    if (!p0 || !p1 || !p2 || !p3) continue;
    segments.push({
      from: p1,
      c1: { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 },
      c2: { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 },
      to: p2,
    });
  }
  return segments;
}

/** 三次贝塞尔在 t 处的点（归一化坐标） */
export function bezierPoint(segment: CurveSegment, t: number): DraftPoint {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * segment.from.x + b * segment.c1.x + c * segment.c2.x + d * segment.to.x,
    y: a * segment.from.y + b * segment.c1.y + c * segment.c2.y + d * segment.to.y,
  };
}

/** 把曲线采样成折线（命中判定用）：每段 8 个采样点足够准 */
export function curvePolyline(points: DraftPoint[], perSegment = 8): DraftPoint[] {
  const segments = catmullRomSegments(points);
  const first = segments[0]?.from ?? points[0];
  if (!first) return [];
  const out: DraftPoint[] = [first];
  for (const segment of segments) {
    for (let i = 1; i <= perSegment; i += 1) out.push(bezierPoint(segment, i / perSegment));
  }
  return out;
}

/**
 * 命中判定（橡皮用）：端点/轨迹距离阈值内算命中。
 * 几何图形按「描边」判定，圆内部空白处擦不到，和视觉一致。
 * 局部擦除轨迹（kind=erase）不可再被整笔擦命中，否则会"擦掉橡皮"。
 */
export function hitStroke(stroke: DraftStroke, px: number, py: number, box: DraftBox, radius: number): boolean {
  const kind = kindOf(stroke);
  const start = stroke.points[0];
  const end = stroke.points[stroke.points.length - 1];
  // 数学几何自己按坐标系选中/删除，不参与橡皮命中
  if (kind.startsWith('math-')) return false;
  if (kind === 'erase') return false;
  if (kind === 'text') return hitText(stroke, px, py, box);
  if (kind === 'free') return hitPolyline(stroke.points, px, py, box, radius);
  if (kind === 'curve') return hitPolyline(curvePolyline(stroke.points), px, py, box, radius);
  if (!start || !end) return false;
  const sx = start.x * box.width;
  const sy = start.y * box.height;
  if (kind === 'line') {
    return segmentDistance(px, py, sx, sy, end.x * box.width, end.y * box.height) <= radius;
  }
  if (kind === 'rect') return hitRectOutline(normalizedRect(start, end), px, py, box, radius);
  return Math.abs(Math.hypot(px - sx, py - sy) - radiusPx(start, end, box)) <= radius;
}
