/**
 * 坐标系视口 + 函数采样 + 几何命中：纯函数，不碰 DOM / canvas，可直接单测。
 *
 * 坐标链路（与 v5 缩放平移共用一套）：
 *   屏幕 px = pan + zoom × (原点 + 单位 × 数学坐标)
 *   数学坐标 x 向右、y 向上；原点默认在画布中心，单位默认 24px（可 1×/2×/4×）。
 * 渲染层只拿 `MathViewport` 做换算，所以缩放/平移/换单位后，函数与图形自动跟随。
 */

import { segmentDistance } from '../../../composables/draft-geometry';
import type { DraftBox } from '../../../composables/draft-geometry';
import type { DraftView } from '../../../composables/draft-view';
import { edgesOf, type MathPoint, type MathShape } from './geometry';
import { evaluateNode, type ExprNode, type MathScope } from './parser';

/** 未缩放时 1 个数学单位对应的屏幕像素；1×/2×/4× 由网格档位再乘 */
export const MATH_UNIT_PX = 24;

export interface MathViewport {
  width: number;
  height: number;
  /** 未乘视图缩放时每单位的像素（24 × 网格档位） */
  unit: number;
  /** 原点在屏幕上的坐标（已含 view.pan / view.zoom） */
  originX: number;
  originY: number;
  zoom: number;
  panX: number;
  panY: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

/** 屏幕上 1 个数学单位实际占多少像素（含缩放） */
export function pixelPerUnit(viewport: MathViewport): number {
  return viewport.unit * viewport.zoom;
}

/** 由画布尺寸、视图缩放与网格档位算出视口；所有换算都以它为准 */
export function createViewport(box: DraftBox, view: DraftView, gridScale: number): MathViewport {
  return {
    width: box.width,
    height: box.height,
    unit: MATH_UNIT_PX * Math.max(1, gridScale),
    originX: box.width / 2,
    originY: box.height / 2,
    zoom: view.zoom,
    panX: view.panX,
    panY: view.panY,
  };
}

export function toScreenX(x: number, viewport: MathViewport): number {
  return viewport.panX + viewport.zoom * (viewport.originX + viewport.unit * x);
}

export function toScreenY(y: number, viewport: MathViewport): number {
  return viewport.panY + viewport.zoom * (viewport.originY - viewport.unit * y);
}

export function toMathX(screenX: number, viewport: MathViewport): number {
  return ((screenX - viewport.panX) / viewport.zoom - viewport.originX) / viewport.unit;
}

export function toMathY(screenY: number, viewport: MathViewport): number {
  return (viewport.originY - (screenY - viewport.panY) / viewport.zoom) / viewport.unit;
}

export function screenToMath(point: ScreenPoint, viewport: MathViewport): MathPoint {
  return { x: toMathX(point.x, viewport), y: toMathY(point.y, viewport) };
}

export function mathToScreen(point: MathPoint, viewport: MathViewport): ScreenPoint {
  return { x: toScreenX(point.x, viewport), y: toScreenY(point.y, viewport) };
}

/** 当前可见的数学坐标范围（刻度与网格只画这一段） */
export function visibleRange(viewport: MathViewport): { xMin: number; xMax: number; yMin: number; yMax: number } {
  return {
    xMin: toMathX(0, viewport),
    xMax: toMathX(viewport.width, viewport),
    yMin: toMathY(viewport.height, viewport),
    yMax: toMathY(0, viewport),
  };
}

/**
 * 刻度标签间距：让相邻数字至少隔 56px，再取 1/2/5×10ⁿ 的「整步长」。
 * 24px 一格时是 2 或 5，4× 网格时自动降到 1 或 0.5，数字不会挤成一条。
 */
export function chooseLabelStep(unit: number): number {
  const raw = 56 / Math.max(1, unit);
  const power = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / power;
  const nice = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  return nice * power;
}

/** 轴上的数字：步长是小数时保留对应位数，整数步长不带小数点 */
export function formatAxisNumber(value: number, step: number): string {
  if (Math.abs(value) < step / 1000) return '0';
  const decimals = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step)));
  return Number(value.toFixed(decimals)).toString();
}

/**
 * 按屏幕像素列采样一个函数，返回多段折线（每个元素是一条连续曲线）。
 * 断线规则：
 *   1. 结果 NaN / ±Infinity（定义域空洞，如 sqrt(-1)、ln(0)）→ 断开；
 *   2. 相邻列的 y 像素跳变超过画布高度的 1.5 倍（渐近线、tan 的极点）→ 断开，
 *      避免把 1/x 两侧的无穷远点连成一条竖线；
 *   3. 单点段直接丢弃（比如 sqrt(x) 只在 x=0 有一个点）。
 */
export function sampleFunction(node: ExprNode, params: Omit<MathScope, 'x'>, viewport: MathViewport): ScreenPoint[][] {
  const segments: ScreenPoint[][] = [];
  const jumpLimit = Math.max(120, viewport.height * 1.5);
  const maxAbs = 1e5;
  let current: ScreenPoint[] = [];
  let previousY = Number.NaN;
  const flush = (): void => {
    if (current.length >= 2) segments.push(current);
    current = [];
  };
  const columns = Math.max(1, Math.round(viewport.width));
  for (let column = 0; column <= columns; column += 1) {
    const x = toMathX(column, viewport);
    const y = evaluateNode(node, { ...params, x });
    const screenY = toScreenY(y, viewport);
    if (!Number.isFinite(y) || !Number.isFinite(screenY) || Math.abs(screenY) > maxAbs) {
      flush();
      previousY = Number.NaN;
      continue;
    }
    if (Number.isFinite(previousY) && Math.abs(screenY - previousY) > jumpLimit) flush();
    current.push({ x: column, y: screenY });
    previousY = screenY;
  }
  flush();
  return segments;
}

/** 点是否在多边形内部（射线法）：选中细长的三角形时更好点 */
function pointInPolygon(point: MathPoint, vertices: MathPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i, i += 1) {
    const a = vertices[i];
    const b = vertices[j];
    if (!a || !b) continue;
    const crosses = a.y > point.y !== b.y > point.y;
    if (crosses && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y || 1e-12) + a.x) inside = !inside;
  }
  return inside;
}

/**
 * 几何对象命中：圆看「到圆周的距离」，多边形看描边距离或内部。
 * tolerance 用数学单位（调用方按 8~10 屏幕 px 换算），触控与鼠标都能选中。
 */
export function hitMathShape(shape: MathShape, point: MathPoint, tolerance: number): boolean {
  if (shape.kind === 'circle') {
    const distance = Math.hypot(point.x - shape.center.x, point.y - shape.center.y);
    return Math.abs(distance - shape.radius) <= tolerance || distance <= tolerance;
  }
  for (const [a, b] of edgesOf(shape.vertices)) {
    const ax = a.x;
    const ay = a.y;
    const bx = b.x;
    const by = b.y;
    if (segmentDistance(point.x, point.y, ax, ay, bx, by) <= tolerance) return true;
  }
  return pointInPolygon(point, shape.vertices);
}

/** 圆周上的一个点（半径标注线终点）：取右侧，跟随缩放 */
export function circleAnchor(shape: MathShape): MathPoint {
  return { x: shape.center.x + shape.radius, y: shape.center.y };
}

/** 三角形某条边的中点，向重心外侧偏移一点作为边长标签位置 */
export function edgeLabelPoint(a: MathPoint, b: MathPoint, center: MathPoint, offset: number): MathPoint {
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const length = Math.hypot(mid.x - center.x, mid.y - center.y) || 1;
  return { x: mid.x + ((mid.x - center.x) / length) * offset, y: mid.y + ((mid.y - center.y) / length) * offset };
}
