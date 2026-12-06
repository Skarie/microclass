import type { Ref } from 'vue';
import {
  centerAt,
  GeometryError,
  regularPolygon,
  triangleSAS,
  triangleSSS,
  type MathPoint,
  type MathShape,
} from '../views/quiz/draft-math/geometry';
import { pixelPerUnit, type MathViewport } from '../views/quiz/draft-math/plotter';
import type { CirclePreview } from '../views/quiz/draft-math/types';
import type { DraftStroke } from './draft-types';
import type { DraftStore } from './use-draft-context';

/**
 * 数学画板的几何动作：圆 / SSS / SAS / 正多边形，以及选中、删除、对象描述。
 *
 * 拆出来是因为这些动作只依赖「笔画数组 + 几个选中态」，与函数/参数/坐标系开关无关；
 * 几何对象统一以 `kind:'math-*' + math` 的笔画入库，历史与撤销仍然只有一套。
 */

interface Options {
  store: DraftStore;
  selected: Ref<DraftStroke | null>;
  shapeError: Ref<string | null>;
  pendingCenter: Ref<MathPoint | null>;
  preview: Ref<CirclePreview | null>;
  /** 当前视图中心的数学坐标（三角形/正多边形落点） */
  viewCenter: () => MathPoint;
  viewportNow: () => MathViewport | null;
  /** 落一个几何对象后自动打开坐标系 */
  touchAxes: () => void;
}

export const MAX_RADIUS_UNITS = 10000;
const round2 = (value: number): number => Math.round(value * 100) / 100;

export function useDraftMathShapes(options: Options) {
  const { store, selected, shapeError, pendingCenter, preview } = options;

  function pushShape(shape: MathShape, kind: DraftStroke['kind']): void {
    const stroke: DraftStroke = { points: [], kind, math: shape };
    store.replace(store.currentId.value, [...store.strokes.value, stroke]);
    selected.value = stroke;
    shapeError.value = null;
    options.touchAxes();
  }

  function circumradius(vertices: MathPoint[], center: MathPoint): number {
    return vertices.reduce((max, point) => Math.max(max, Math.hypot(point.x - center.x, point.y - center.y)), 0);
  }

  function fail(error: unknown): false {
    shapeError.value = error instanceof GeometryError ? error.message : '几何构造失败';
    return false;
  }

  function addTriangleSSS(a: number, b: number, c: number): boolean {
    try {
      const result = triangleSSS(a, b, c);
      const center = options.viewCenter();
      const vertices = centerAt(result.vertices, center);
      pushShape(
        {
          kind: 'triangle',
          center,
          radius: circumradius(vertices, center),
          vertices,
          sides: result.sides,
          angles: result.angles,
        },
        'math-triangle',
      );
      return true;
    } catch (error) {
      return fail(error);
    }
  }

  function addTriangleSAS(b: number, c: number, angle: number): boolean {
    try {
      const result = triangleSAS(b, c, angle);
      const center = options.viewCenter();
      const vertices = centerAt(result.vertices, center);
      pushShape(
        {
          kind: 'triangle',
          center,
          radius: circumradius(vertices, center),
          vertices,
          sides: result.sides,
          angles: result.angles,
          showAngles: true,
        },
        'math-triangle',
      );
      return true;
    } catch (error) {
      return fail(error);
    }
  }

  function addPolygon(sides: number, radius: number): boolean {
    try {
      const result = regularPolygon(sides, radius);
      const center = options.viewCenter();
      pushShape(
        { kind: 'polygon', center, radius, vertices: centerAt(result.vertices, center), sidesCount: sides },
        'math-polygon',
      );
      return true;
    } catch (error) {
      return fail(error);
    }
  }

  /** 圆：第一次点画布选圆心，随后既可拖拽定半径，也可在面板里输入 */
  function beginCircleAt(center: MathPoint): void {
    pendingCenter.value = center;
    preview.value = { center, radius: 0 };
    selected.value = null;
    shapeError.value = null;
  }

  function updateCircleDrag(point: MathPoint): void {
    const center = pendingCenter.value;
    if (!center) return;
    preview.value = { center, radius: Math.hypot(point.x - center.x, point.y - center.y) };
  }

  /** 松手：拖出的半径够大就直接落笔；只是点一下则保留圆心等输入框 */
  function finishCircleDrag(): boolean {
    const center = pendingCenter.value;
    const current = preview.value;
    preview.value = null;
    if (!center || !current) return false;
    const viewport = options.viewportNow();
    if (!viewport || current.radius * pixelPerUnit(viewport) < 6) return false;
    const radius = round2(current.radius);
    if (radius <= 0 || radius > MAX_RADIUS_UNITS) return false;
    pushShape({ kind: 'circle', center, radius, vertices: [], radiusValue: radius, radiusUnit: 'unit' }, 'math-circle');
    pendingCenter.value = null;
    return true;
  }

  /** 面板输入半径：像素按当前缩放换算成数学单位，单位则直接用 */
  function addCircleFromInput(value: number, unit: 'unit' | 'px'): boolean {
    const center = pendingCenter.value;
    const viewport = options.viewportNow();
    if (!center || !viewport) {
      shapeError.value = '请先在画布上点一下圆心';
      return false;
    }
    if (!Number.isFinite(value) || value <= 0) {
      shapeError.value = '半径必须是大于 0 的数';
      return false;
    }
    const radius = round2(unit === 'px' ? value / pixelPerUnit(viewport) : value);
    if (radius <= 0 || radius > MAX_RADIUS_UNITS) {
      shapeError.value = '半径超出可绘制范围';
      return false;
    }
    pushShape(
      { kind: 'circle', center, radius, vertices: [], radiusValue: unit === 'px' ? value : radius, radiusUnit: unit },
      'math-circle',
    );
    pendingCenter.value = null;
    return true;
  }

  function removeShape(stroke: DraftStroke): void {
    store.replace(
      store.currentId.value,
      store.strokes.value.filter((item) => item !== stroke),
    );
    if (selected.value === stroke) selected.value = null;
  }

  function deleteSelected(): boolean {
    if (!selected.value) return false;
    removeShape(selected.value);
    return true;
  }

  function clearSelection(): void {
    selected.value = null;
  }

  function clearPendingCircle(): void {
    pendingCenter.value = null;
    preview.value = null;
  }

  function shapeLabel(stroke: DraftStroke): string {
    const shape = stroke.math;
    if (!shape) return '图形';
    if (shape.kind === 'circle') {
      const value = shape.radiusValue ?? shape.radius;
      return `圆 · r = ${round2(value)}${shape.radiusUnit === 'px' ? 'px' : ''}`;
    }
    if (shape.kind === 'triangle' && shape.sides) {
      return `三角形 · ${round2(shape.sides.a)} / ${round2(shape.sides.b)} / ${round2(shape.sides.c)}`;
    }
    return `正${shape.sidesCount ?? 0}边形 · R = ${round2(shape.radius)}`;
  }

  return {
    addTriangleSSS,
    addTriangleSAS,
    addPolygon,
    beginCircleAt,
    updateCircleDrag,
    finishCircleDrag,
    addCircleFromInput,
    removeShape,
    deleteSelected,
    clearSelection,
    clearPendingCircle,
    shapeLabel,
  };
}
