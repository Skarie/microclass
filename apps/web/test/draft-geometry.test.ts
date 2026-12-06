import { describe, expect, it } from 'vitest';
import {
  INK_WIDTH_PX,
  catmullRomSegments,
  clamp01,
  curvePolyline,
  hitStroke,
  hitText,
  kindOf,
  normalizedRect,
  radiusPx,
  segmentDistance,
  textBoundsPx,
  textWidthPx,
  type DraftBox,
} from '../src/composables/draft-geometry';
import type { DraftStroke } from '../src/composables/use-quiz-draft';

/**
 * 几何工具（直线 / 矩形 / 圆）的纯函数层：拖拽方向、半径换算、橡皮命中。
 * 这些是画布上"看得见对不对"的地方，但逻辑本身不需要 canvas，所以在 node 里直接测。
 */

const BOX: DraftBox = { width: 200, height: 100 };

const at = (x: number, y: number) => ({ x, y });

describe('草稿几何：拖拽方向与换算', () => {
  it('归一化点夹在 0~1（越界或 NaN 都退回边界）', () => {
    expect(clamp01(-3)).toBe(0);
    expect(clamp01(3)).toBe(1);
    expect(clamp01(Number.NaN)).toBe(0);
    expect(clamp01(0.42)).toBeCloseTo(0.42);
  });

  it('矩形：任意方向拖都得到非负宽高（右下 → 左上也不塌成 0）', () => {
    const forward = normalizedRect(at(0.1, 0.2), at(0.5, 0.8));
    const backward = normalizedRect(at(0.5, 0.8), at(0.1, 0.2));
    expect(forward.x).toBeCloseTo(0.1);
    expect(forward.y).toBeCloseTo(0.2);
    expect(forward.w).toBeCloseTo(0.4);
    expect(forward.h).toBeCloseTo(0.6);
    expect(backward).toEqual(forward);
  });

  it('圆：半径按像素距离算，所以 200×100 画布上 x/y 缩放不一致也是正圆', () => {
    // 终点在 x 上差 0.1 → 20px；y 上差 0.2 → 20px；两点像素距离 20√2，不是 0.1 的"椭圆半径"
    expect(radiusPx(at(0.5, 0.5), at(0.6, 0.7), BOX)).toBeCloseTo(Math.hypot(20, 20), 5);
    expect(radiusPx(at(0.5, 0.5), at(0.5, 0.5), BOX)).toBe(0);
  });

  it('点到线段的距离：端点外按端点算，线上为 0', () => {
    expect(segmentDistance(5, 0, 0, 0, 10, 0)).toBeCloseTo(0);
    expect(segmentDistance(5, 3, 0, 0, 10, 0)).toBeCloseTo(3);
    expect(segmentDistance(-4, 0, 0, 0, 10, 0)).toBeCloseTo(4);
    // 退化线段（起止重合）等价于点距
    expect(segmentDistance(3, 4, 0, 0, 0, 0)).toBeCloseTo(5);
  });
});

describe('草稿几何：橡皮命中', () => {
  const box: DraftBox = { width: 100, height: 100 };

  it('自由笔迹：轨迹附近命中、远处不命中', () => {
    const stroke: DraftStroke = { points: [at(0.1, 0.1), at(0.9, 0.9)] };
    expect(hitStroke(stroke, 50, 50, box, 12)).toBe(true);
    expect(hitStroke(stroke, 50, 90, box, 12)).toBe(false);
  });

  it('直线：只认线段本身', () => {
    const stroke: DraftStroke = { kind: 'line', points: [at(0, 0), at(1, 0)] };
    expect(hitStroke(stroke, 50, 5, box, 12)).toBe(true);
    expect(hitStroke(stroke, 50, 60, box, 12)).toBe(false);
  });

  it('矩形：按描边判定，内部空白擦不到', () => {
    const stroke: DraftStroke = { kind: 'rect', points: [at(0.2, 0.2), at(0.8, 0.8)] };
    expect(hitStroke(stroke, 20, 50, box, 12)).toBe(true); // 左边
    expect(hitStroke(stroke, 50, 20, box, 12)).toBe(true); // 上边
    expect(hitStroke(stroke, 50, 50, box, 12)).toBe(false); // 正中间
  });

  it('圆：按圆周判定，圆心擦不到', () => {
    const stroke: DraftStroke = { kind: 'circle', points: [at(0.5, 0.5), at(0.8, 0.5)] };
    expect(hitStroke(stroke, 80, 50, box, 12)).toBe(true); // 圆周上（半径 30px）
    expect(hitStroke(stroke, 50, 50, box, 12)).toBe(false); // 圆心
    expect(hitStroke(stroke, 0, 50, box, 12)).toBe(false); // 圆外远处
  });

  it('缺省 kind 的老数据按自由笔迹处理', () => {
    expect(kindOf({ points: [at(0, 0)] })).toBe('free');
    expect(kindOf({ kind: 'circle', points: [at(0, 0)] })).toBe('circle');
  });

  it('笔宽三档：细 2 / 中 4 / 粗 6', () => {
    expect(INK_WIDTH_PX).toEqual({ thin: 2, medium: 4, thick: 6 });
  });
});

describe('草稿几何：文字对象', () => {
  const box: DraftBox = { width: 200, height: 100 };

  it('文字宽度按字号估算：CJK 一字宽、西文 0.58 字宽', () => {
    expect(textWidthPx('面积', 18)).toBeCloseTo(36);
    expect(textWidthPx('ab', 20)).toBeCloseTo(23.2);
    // 空串也至少给半个字宽，选中框不会退化成 0
    expect(textWidthPx('', 18)).toBeCloseTo(9);
  });

  it('包围盒以落点为左上角，字号缺省 18、行高 1.25', () => {
    const stroke: DraftStroke = { kind: 'text', points: [at(0.1, 0.2)], text: '面积', fontSize: 24 };
    const rect = textBoundsPx(stroke, box);
    expect(rect.x).toBeCloseTo(20);
    expect(rect.y).toBeCloseTo(20);
    expect(rect.w).toBeCloseTo(48);
    expect(rect.h).toBeCloseTo(30);
    const fallback = textBoundsPx({ kind: 'text', points: [at(0, 0)], text: 'A' }, box);
    expect(fallback.h).toBeCloseTo(22.5);
  });

  it('文字命中按包围盒，四边留 4px 热区；远处不命中', () => {
    const stroke: DraftStroke = { kind: 'text', points: [at(0.1, 0.2)], text: '面积', fontSize: 18 };
    expect(hitText(stroke, 25, 25, box)).toBe(true);
    expect(hitText(stroke, 68, 45, box)).toBe(false);
    expect(hitStroke(stroke, 25, 25, box, 12)).toBe(true);
    expect(hitStroke(stroke, 150, 90, box, 12)).toBe(false);
  });
});

describe('草稿几何：曲线', () => {
  const box: DraftBox = { width: 100, height: 100 };

  it('Catmull-Rom 过每个锚点：段数 = 点数 - 1，首尾对齐', () => {
    const points = [at(0.1, 0.5), at(0.4, 0.1), at(0.7, 0.8), at(0.9, 0.4)];
    const segments = catmullRomSegments(points);
    expect(segments).toHaveLength(3);
    expect(segments[0]?.from).toEqual(points[0]);
    expect(segments[segments.length - 1]?.to).toEqual(points[points.length - 1]);
    for (let i = 0; i < segments.length; i += 1) {
      expect(segments[i]?.to).toEqual(points[i + 1]);
    }
  });

  it('少于两个点没有曲线段；采样折线首尾仍是原锚点', () => {
    expect(catmullRomSegments([at(0.2, 0.2)])).toEqual([]);
    expect(curvePolyline([at(0.2, 0.2)])).toEqual([at(0.2, 0.2)]);
    const sampled = curvePolyline([at(0.1, 0.1), at(0.5, 0.5), at(0.9, 0.1)]);
    expect(sampled[0]).toEqual(at(0.1, 0.1));
    expect(sampled[sampled.length - 1]).toEqual(at(0.9, 0.1));
  });

  it('曲线按平滑后的轨迹命中：锚点附近能擦到，远处擦不到', () => {
    const stroke: DraftStroke = { kind: 'curve', points: [at(0.1, 0.5), at(0.5, 0.1), at(0.9, 0.5)] };
    expect(hitStroke(stroke, 10, 50, box, 12)).toBe(true);
    expect(hitStroke(stroke, 50, 10, box, 12)).toBe(true);
    // 曲线下方（三点构成倒 U，底部中间是空的）
    expect(hitStroke(stroke, 50, 95, box, 12)).toBe(false);
  });

  it('局部擦除的轨迹不会被整笔擦命中（否则会「擦掉橡皮」）', () => {
    const stroke: DraftStroke = { kind: 'erase', points: [at(0.2, 0.2), at(0.8, 0.8)] };
    expect(hitStroke(stroke, 50, 50, box, 12)).toBe(false);
  });
});
