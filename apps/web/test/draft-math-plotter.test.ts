import { describe, expect, it } from 'vitest';
import { parseExpression } from '../src/views/quiz/draft-math/parser';
import {
  chooseLabelStep,
  createViewport,
  formatAxisNumber,
  hitMathShape,
  mathToScreen,
  pixelPerUnit,
  sampleFunction,
  screenToMath,
  toMathX,
  toScreenX,
  visibleRange,
} from '../src/views/quiz/draft-math/plotter';
import type { DraftView } from '../src/composables/draft-view';

/**
 * 坐标系视口与函数采样：双向映射、可见范围、刻度步长、
 * 定义域空洞 / 渐近线断线，以及几何对象命中。
 */
const BOX = { width: 400, height: 300 };
const IDENTITY: DraftView = { zoom: 1, panX: 0, panY: 0 };
const node = (source: string) => parseExpression(source);

describe('视口与坐标换算', () => {
  it('原点落在画布中心，数学单位 24px', () => {
    const viewport = createViewport(BOX, IDENTITY, 1);
    expect(viewport.originX).toBe(200);
    expect(viewport.originY).toBe(150);
    expect(pixelPerUnit(viewport)).toBe(24);
    const screen = mathToScreen({ x: 0, y: 0 }, viewport);
    expect(screen).toEqual({ x: 200, y: 150 });
  });

  it('屏幕与数学坐标双向映射可往返，且 y 轴向上', () => {
    const viewport = createViewport(BOX, IDENTITY, 1);
    const screen = mathToScreen({ x: 2.5, y: -1.5 }, viewport);
    expect(screen.x).toBe(260);
    expect(screen.y).toBe(186);
    const back = screenToMath(screen, viewport);
    expect(back.x).toBeCloseTo(2.5);
    expect(back.y).toBeCloseTo(-1.5);
  });

  it('缩放与平移参与换算', () => {
    const viewport = createViewport(BOX, { zoom: 2, panX: 10, panY: -20 }, 1);
    expect(toScreenX(0, viewport)).toBe(410);
    expect(toMathX(410, viewport)).toBe(0);
    const screen = mathToScreen({ x: 1, y: 0 }, viewport);
    expect(screen.x).toBe(458);
  });

  it('网格档位把单位放大到 48 / 96px', () => {
    expect(pixelPerUnit(createViewport(BOX, IDENTITY, 2))).toBe(48);
    expect(pixelPerUnit(createViewport(BOX, IDENTITY, 4))).toBe(96);
  });

  it('可见范围以画布四边为准', () => {
    const range = visibleRange(createViewport(BOX, IDENTITY, 1));
    expect(range.xMin).toBeCloseTo(-200 / 24);
    expect(range.xMax).toBeCloseTo(200 / 24);
    expect(range.yMin).toBeCloseTo(-150 / 24);
    expect(range.yMax).toBeCloseTo(150 / 24);
  });

  it('刻度步长按像素密度取 1/2/5×10ⁿ，数字格式随步长', () => {
    expect(chooseLabelStep(24)).toBe(5);
    expect(chooseLabelStep(48)).toBe(2);
    expect(chooseLabelStep(96)).toBe(1);
    expect(chooseLabelStep(8)).toBe(10);
    expect(formatAxisNumber(2, 2)).toBe('2');
    expect(formatAxisNumber(0.5, 0.5)).toBe('0.5');
    expect(formatAxisNumber(-0.5, 0.5)).toBe('-0.5');
    expect(formatAxisNumber(0.0001, 1)).toBe('0');
  });
});

describe('函数采样与断线', () => {
  it('y=x^2 采样成一条连续曲线，且经过 (1,1)', () => {
    const viewport = createViewport(BOX, IDENTITY, 1);
    const segments = sampleFunction(node('x^2'), { a: 1, b: 1, c: 1 }, viewport);
    expect(segments).toHaveLength(1);
    const points = segments[0] ?? [];
    expect(points.length).toBe(401);
    const atOne = points.find((point) => Math.abs(point.x - 224) < 1);
    expect(atOne).toBeDefined();
    expect(atOne?.y).toBeCloseTo(126, 0);
  });

  it('sqrt(x) 在定义域外断开，只从 x=0 起画', () => {
    const viewport = createViewport(BOX, IDENTITY, 1);
    const segments = sampleFunction(node('sqrt(x)'), { a: 1, b: 1, c: 1 }, viewport);
    expect(segments).toHaveLength(1);
    expect(segments[0]?.[0]?.x).toBe(200);
  });

  it('1/x 在渐近线处断成两段，不会连出一条竖线', () => {
    const viewport = createViewport(BOX, IDENTITY, 1);
    const segments = sampleFunction(node('1/x'), { a: 1, b: 1, c: 1 }, viewport);
    expect(segments.length).toBe(2);
    expect(segments[0]?.at(-1)?.x).toBeLessThan(200);
    expect(segments[1]?.[0]?.x).toBeGreaterThan(200);
  });

  it('tan(x) 有多个极点，采样出多段', () => {
    const viewport = createViewport(BOX, IDENTITY, 1);
    const segments = sampleFunction(node('tan(x)'), { a: 1, b: 1, c: 1 }, viewport);
    expect(segments.length).toBeGreaterThanOrEqual(5);
  });

  it('参数 a/b 参与求值：a*sin(b*x)', () => {
    const viewport = createViewport(BOX, IDENTITY, 1);
    const flat = sampleFunction(node('a*sin(b*x)'), { a: 0, b: 1, c: 1 }, viewport);
    expect(flat).toHaveLength(1);
    const points = flat[0] ?? [];
    expect(points.every((point) => Math.abs(point.y - 150) < 0.001)).toBe(true);
  });
});

describe('几何对象命中', () => {
  const circle = {
    kind: 'circle' as const,
    center: { x: 0, y: 0 },
    radius: 2,
    vertices: [],
  };
  const triangle = {
    kind: 'triangle' as const,
    center: { x: 1, y: 1 },
    radius: 2,
    vertices: [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 0, y: 4 },
    ],
  };

  it('圆按圆周距离与圆心热区命中，远处不命中', () => {
    expect(hitMathShape(circle, { x: 2, y: 0 }, 0.2)).toBe(true);
    expect(hitMathShape(circle, { x: 0.1, y: 0 }, 0.2)).toBe(true);
    expect(hitMathShape(circle, { x: 2.5, y: 0 }, 0.2)).toBe(false);
  });

  it('三角形描边与内部都命中，外部不命中', () => {
    expect(hitMathShape(triangle, { x: 2, y: 0 }, 0.2)).toBe(true);
    expect(hitMathShape(triangle, { x: 1, y: 1 }, 0.1)).toBe(true);
    expect(hitMathShape(triangle, { x: 3.5, y: 3.5 }, 0.2)).toBe(false);
  });
});
