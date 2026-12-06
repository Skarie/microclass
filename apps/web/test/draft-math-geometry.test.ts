import { describe, expect, it } from 'vitest';
import {
  GeometryError,
  anglesOf,
  centerAt,
  centroidOf,
  edgesOf,
  formatAngle,
  formatLength,
  regularPolygon,
  triangleSAS,
  triangleSSS,
} from '../src/views/quiz/draft-math/geometry';

/** 几何构造：SSS / SAS 的边长与角度、三角形不等式、正多边形与落点平移。 */
const close = (value: number, expected: number): void => expect(value).toBeCloseTo(expected, 2);

describe('SSS 三角形', () => {
  it('3-4-5 是直角三角形，顶点与角度正确', () => {
    const result = triangleSSS(3, 4, 5);
    expect(result.vertices[1]).toEqual({ x: 0, y: 0 });
    close(result.vertices[2].x, 3);
    close(result.vertices[0].x, 3);
    close(result.vertices[0].y, 4);
    close(result.angles.C, 90);
    close(result.angles.A, 36.87);
    close(result.angles.B, 53.13);
  });

  it('等边三角形三个角都是 60 度', () => {
    const result = triangleSSS(2, 2, 2);
    close(result.angles.A, 60);
    close(result.angles.B, 60);
    close(result.angles.C, 60);
    close(result.vertices[0].y, Math.sqrt(3));
  });

  it('拒绝不满足三角形不等式的三边', () => {
    expect(() => triangleSSS(1, 1, 3)).toThrow(GeometryError);
    expect(() => triangleSSS(3, 4, 7)).toThrow(/不等式/);
  });

  it('拒绝非正数边长', () => {
    expect(() => triangleSSS(0, 2, 2)).toThrow(/大于 0/);
    expect(() => triangleSSS(2, -1, 2)).toThrow(GeometryError);
    expect(() => triangleSSS(2, 2, Number.NaN)).toThrow(GeometryError);
  });
});

describe('SAS 三角形', () => {
  it('两边 4/5 夹角 60 度：第三边与顶点由余弦定理给出', () => {
    const result = triangleSAS(4, 5, 60);
    close(result.sides.a, Math.sqrt(21));
    close(result.vertices[2].x, 2);
    close(result.vertices[2].y, 2 * Math.sqrt(3));
    close(result.angles.A, 60);
  });

  it('夹角 90 度时第三边是斜边', () => {
    const result = triangleSAS(3, 4, 90);
    close(result.sides.a, 5);
    close(result.angles.A, 90);
  });

  it('夹角必须在 0~180 度之间', () => {
    expect(() => triangleSAS(3, 4, 0)).toThrow(/夹角/);
    expect(() => triangleSAS(3, 4, 180)).toThrow(/夹角/);
    expect(() => triangleSAS(3, 4, Number.NaN)).toThrow(/夹角/);
  });

  it('拒绝非正数边长', () => {
    expect(() => triangleSAS(0, 4, 60)).toThrow(/大于 0/);
  });
});

describe('正多边形与辅助计算', () => {
  it('正六边形有 6 个顶点、边长等于半径、首顶点朝上', () => {
    const result = regularPolygon(6, 2);
    expect(result.vertices).toHaveLength(6);
    close(result.edge, 2);
    close(result.vertices[0]?.x ?? NaN, 0);
    close(result.vertices[0]?.y ?? NaN, -2);
  });

  it('边数必须是 3~12 的整数', () => {
    expect(() => regularPolygon(2, 2)).toThrow(/3 到 12/);
    expect(() => regularPolygon(13, 2)).toThrow(/3 到 12/);
    expect(() => regularPolygon(6.5, 2)).toThrow(/3 到 12/);
    expect(() => regularPolygon(6, 0)).toThrow(/大于 0/);
  });

  it('重心与 centerAt 把图形平移到落点', () => {
    const vertices = regularPolygon(4, 2).vertices;
    const centroid = centroidOf(vertices);
    close(centroid.x, 0);
    close(centroid.y, 0);
    const moved = centerAt(vertices, { x: 10, y: -5 });
    const movedCentroid = centroidOf(moved);
    close(movedCentroid.x, 10);
    close(movedCentroid.y, -5);
  });

  it('anglesOf 与标注格式化', () => {
    const angles = anglesOf(3, 4, 5);
    close(angles.C, 90);
    expect(formatAngle(36.869)).toBe('36.9°');
    expect(formatLength(2.006)).toBe('2.01');
    expect(formatLength(3)).toBe('3');
  });

  it('edgesOf 首尾闭合，长度为顶点数', () => {
    const edges = edgesOf(regularPolygon(5, 1).vertices);
    expect(edges).toHaveLength(5);
    expect(edges[0]?.[0]).toEqual(edges[4]?.[1]);
  });
});
