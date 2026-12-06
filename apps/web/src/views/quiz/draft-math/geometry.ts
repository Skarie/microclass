/**
 * 几何构造：纯函数，不碰 DOM / canvas，全部可在 Node 下单测。
 *
 * 坐标一律是「数学坐标」（单位 = 坐标系 1 格，y 轴向上），渲染层再用视口换算成像素。
 * 三角形约定（与教材一致）：顶点 A 对角 a，边 BC = a、CA = b、AB = c。
 *   - SSS：已知三边，用余弦定理求顶点；先校验三角形不等式；
 *   - SAS：已知两边 b、c 与夹角 A，先余弦定理求 a，再求 B、C；
 *   - 正多边形：外接圆半径 R，第一个顶点朝上（-90°），边数 3~12。
 * 所有函数返回「以原点为基准的顶点」，由调用方平移到落点后入库。
 */

export interface MathPoint {
  x: number;
  y: number;
}

export interface TriangleResult {
  /** 顶点 A、B、C（数学坐标，B 在原点、C 在 x 轴正方向） */
  vertices: [MathPoint, MathPoint, MathPoint];
  /** 三边 a=BC、b=CA、c=AB */
  sides: { a: number; b: number; c: number };
  /** 三个内角（度），顺序 A、B、C */
  angles: { A: number; B: number; C: number };
}

export interface PolygonResult {
  vertices: MathPoint[];
  /** 外接圆半径 */
  radius: number;
  sides: number;
  /** 边长 */
  edge: number;
}

/**
 * 存进笔画的几何对象（数学坐标）：与普通笔画同数组、同撤销栈。
 * `radiusValue` 是用户输入的原值，`radiusUnit` 决定标注显示「3」还是「120px」。
 */
export interface MathShape {
  kind: 'circle' | 'triangle' | 'polygon';
  center: MathPoint;
  /** 圆 / 正多边形：外接圆半径；三角形：外接圆半径（用于取景，0 表示未算） */
  radius: number;
  /** 顶点（圆为空数组，三角形 3 个，正多边形 3~12 个） */
  vertices: MathPoint[];
  /** 三角形的边 a/b/c（顺序同 vertices 的 A/B/C） */
  sides?: { a: number; b: number; c: number };
  /** 三角形的内角 A/B/C（度） */
  angles?: { A: number; B: number; C: number };
  /** 正多边形边数 */
  sidesCount?: number;
  /** 是否在顶点标注内角（SAS 构造时为 true） */
  showAngles?: boolean;
  /** 圆：用户输入半径与单位，用于标注 */
  radiusValue?: number;
  radiusUnit?: 'unit' | 'px';
}

/** 构造参数不合法（面板直接展示 message） */
export class GeometryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GeometryError';
  }
}

const EPS = 1e-9;

function positive(value: number, label: string): number {
  if (!Number.isFinite(value) || value <= 0) throw new GeometryError(`${label}必须是大于 0 的数`);
  return value;
}

function clampCos(value: number): number {
  return Math.min(1, Math.max(-1, value));
}

/** 三边算三个内角（度）：A 对 a，B 对 b，C 对 c */
export function anglesOf(a: number, b: number, c: number): { A: number; B: number; C: number } {
  const A = (Math.acos(clampCos((b * b + c * c - a * a) / (2 * b * c))) * 180) / Math.PI;
  const B = (Math.acos(clampCos((a * a + c * c - b * b) / (2 * a * c))) * 180) / Math.PI;
  return { A, B, C: Math.max(0, 180 - A - B) };
}

/**
 * SSS：三边定三角形。
 * 顶点 B=(0,0)、C=(a,0)，A 的 x 由余弦定理给出，y 取正根（图形朝上、可读）。
 */
export function triangleSSS(a: number, b: number, c: number): TriangleResult {
  positive(a, '边 a');
  positive(b, '边 b');
  positive(c, '边 c');
  // 不等式用相对误差：3、4、7 这种「几乎退化」的也要拦住
  const longest = Math.max(a, b, c);
  const sum = a + b + c - longest;
  if (sum <= longest + EPS) throw new GeometryError('三边不满足三角形不等式：任意两边之和必须大于第三边');
  const x = (c * c + a * a - b * b) / (2 * a);
  const y = Math.sqrt(Math.max(0, c * c - x * x));
  const vertices: [MathPoint, MathPoint, MathPoint] = [
    { x, y },
    { x: 0, y: 0 },
    { x: a, y: 0 },
  ];
  return { vertices, sides: { a, b, c }, angles: anglesOf(a, b, c) };
}

/**
 * SAS：两边 b、c 与夹角 A（度）。
 * A=(0,0)、B=(c,0)、C=(b·cosA, b·sinA)，第三边 a 用余弦定理。
 */
export function triangleSAS(b: number, c: number, angleA: number): TriangleResult {
  positive(b, '边 b');
  positive(c, '边 c');
  if (!Number.isFinite(angleA) || angleA <= 0 || angleA >= 180) {
    throw new GeometryError('夹角必须在 0° 到 180° 之间（不含端点）');
  }
  const rad = (angleA * Math.PI) / 180;
  const a = Math.sqrt(b * b + c * c - 2 * b * c * Math.cos(rad));
  if (!Number.isFinite(a) || a <= 0) throw new GeometryError('两边与夹角无法构成三角形');
  const vertices: [MathPoint, MathPoint, MathPoint] = [
    { x: 0, y: 0 },
    { x: c, y: 0 },
    { x: b * Math.cos(rad), y: b * Math.sin(rad) },
  ];
  const B = (Math.acos(clampCos((a * a + c * c - b * b) / (2 * a * c))) * 180) / Math.PI;
  const angles = { A: angleA, B, C: Math.max(0, 180 - angleA - B) };
  return { vertices, sides: { a, b, c }, angles };
}

/** 正多边形：边数 3~12、外接圆半径 R；首顶点朝上，便于和圆/三角形区分 */
export function regularPolygon(sides: number, radius: number): PolygonResult {
  if (!Number.isInteger(sides) || sides < 3 || sides > 12) {
    throw new GeometryError('正多边形边数必须是 3 到 12 的整数');
  }
  positive(radius, '外接圆半径');
  const vertices: MathPoint[] = [];
  for (let i = 0; i < sides; i += 1) {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / sides;
    vertices.push({ x: radius * Math.cos(angle), y: radius * Math.sin(angle) });
  }
  return { vertices, radius, sides, edge: 2 * radius * Math.sin(Math.PI / sides) };
}

/** 多边形重心：平移落点用（三角形是形心，正多边形是外接圆心） */
export function centroidOf(vertices: MathPoint[]): MathPoint {
  if (vertices.length === 0) return { x: 0, y: 0 };
  const sum = vertices.reduce((acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }), { x: 0, y: 0 });
  return { x: sum.x / vertices.length, y: sum.y / vertices.length };
}

/** 把顶点整体平移到 `center`（按重心对齐） */
export function centerAt(vertices: MathPoint[], center: MathPoint): MathPoint[] {
  const centroid = centroidOf(vertices);
  return vertices.map((point) => ({ x: point.x - centroid.x + center.x, y: point.y - centroid.y + center.y }));
}

/** 内角（度）保留一位小数：面板与画布标注共用 */
export function formatAngle(value: number): string {
  return `${Math.round(value * 10) / 10}°`;
}

/** 边长保留两位小数并去掉尾零 */
export function formatLength(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return String(rounded);
}

/** 计算多边形的边与顶点：绘图与命中检测共用（正多边形即 `regularPolygon`） */
export function edgesOf(vertices: MathPoint[]): [MathPoint, MathPoint][] {
  const edges: [MathPoint, MathPoint][] = [];
  for (let i = 0; i < vertices.length; i += 1) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    if (a && b) edges.push([a, b]);
  }
  return edges;
}
