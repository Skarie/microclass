import { computed, ref, watch } from 'vue';
import type { MathPoint } from '../views/quiz/draft-math/geometry';
import { mathShapesOf } from '../views/quiz/draft-math/math-shapes';
import { MathExpressionError, parseExpression } from '../views/quiz/draft-math/parser';
import {
  createViewport,
  hitMathShape,
  pixelPerUnit,
  screenToMath,
  type MathViewport,
} from '../views/quiz/draft-math/plotter';
import type { CirclePreview, MathAxes, MathFunction, MathParams } from '../views/quiz/draft-math/types';
import type { DraftStroke } from './draft-types';
import type { DraftStore } from './use-draft-context';
import { useDraftMathShapes } from './use-draft-math-shapes';

/**
 * 数学画板状态：坐标系、函数列表、参数 a/b/c、几何构造与选中。
 *
 * 几何对象不是另一套数据：它们作为 `kind:'math-*' + math` 的笔画写进同一个 strokes 数组，
 * 所以撤销/重做/清空/切题天然与手写笔迹一致；函数与坐标系开关属于视图状态，不进历史。
 * 纯计算（解析、采样、几何）全在 `views/quiz/draft-math/`，这里只做状态与落笔。
 */

export type MathMode = 'annotate' | 'math';
export type ShapeTool = 'none' | 'circle' | 'triangle-sss' | 'triangle-sas' | 'polygon';

export const MATH_FUNCTION_LIMIT = 5;
export const MATH_GRID_SCALES = [1, 2, 4] as const;
const COLOR_SLOTS = 5;

export function useDraftMath(store: DraftStore) {
  const mode = ref<MathMode>('annotate');
  const panelOpen = ref(true);
  const axes = ref<MathAxes>({ enabled: false, scale: 1 });
  const functions = ref<MathFunction[]>([]);
  const params = ref<MathParams>({ a: 1, b: 1, c: 1 });
  const shapeTool = ref<ShapeTool>('none');
  const pendingCenter = ref<MathPoint | null>(null);
  const preview = ref<CirclePreview | null>(null);
  const selected = ref<DraftStroke | null>(null);
  const shapeError = ref<string | null>(null);
  const includeAxes = ref(true);
  let nextId = 1;

  const shapes = computed(() => mathShapesOf(store.strokes.value));
  const shapeCount = computed(() => shapes.value.length);
  const plottedCount = computed(() => functions.value.filter((fn) => fn.visible && fn.node).length);
  const hasMathContent = computed(() => axes.value.enabled || plottedCount.value > 0 || shapeCount.value > 0);
  const selectedShape = computed(() => selected.value?.math ?? null);

  /** 当前画布视口：几何构造与拖拽半径都按它换算 */
  function viewportNow(): MathViewport | null {
    const element = document.querySelector<HTMLCanvasElement>('[data-draft-canvas]');
    const rect = element?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    return createViewport({ width: rect.width, height: rect.height }, store.view.value, axes.value.scale);
  }

  /** 当前视图中心的数学坐标：三角形与正多边形落在这里 */
  function viewCenter(): MathPoint {
    const viewport = viewportNow();
    if (!viewport) return { x: 0, y: 0 };
    return screenToMath({ x: viewport.width / 2, y: viewport.height / 2 }, viewport);
  }

  function setMode(next: MathMode): void {
    mode.value = next;
    if (next === 'annotate') resetInteraction();
  }

  function toggleAxes(): void {
    axes.value = { ...axes.value, enabled: !axes.value.enabled };
    if (axes.value.enabled) includeAxes.value = true;
  }

  function setGridScale(scale: number): void {
    axes.value = { enabled: axes.value.enabled, scale };
  }

  function touchAxes(): void {
    if (!axes.value.enabled) axes.value = { ...axes.value, enabled: true };
  }

  function describeError(error: unknown): string {
    if (error instanceof MathExpressionError) {
      return error.position > 0 ? `${error.message}（第 ${error.position + 1} 个字符）` : error.message;
    }
    return '表达式解析失败';
  }

  function addFunction(): MathFunction | null {
    if (functions.value.length >= MATH_FUNCTION_LIMIT) return null;
    const fn: MathFunction = {
      id: nextId,
      source: '',
      color: functions.value.length % COLOR_SLOTS,
      visible: true,
      node: null,
      error: null,
    };
    nextId += 1;
    functions.value = [...functions.value, fn];
    return fn;
  }

  function setFunctionSource(id: number, source: string): void {
    functions.value = functions.value.map((fn) => {
      if (fn.id !== id) return fn;
      const text = source.trim();
      if (!text) return { ...fn, source, node: null, error: null };
      try {
        const node = parseExpression(text);
        touchAxes();
        return { ...fn, source, node, error: null };
      } catch (error) {
        return { ...fn, source, node: null, error: describeError(error) };
      }
    });
  }

  function removeFunction(id: number): void {
    functions.value = functions.value.filter((fn) => fn.id !== id);
  }

  function setFunctionColor(id: number, color: number): void {
    functions.value = functions.value.map((fn) => (fn.id === id ? { ...fn, color } : fn));
  }

  function toggleFunctionVisible(id: number): void {
    functions.value = functions.value.map((fn) => (fn.id === id ? { ...fn, visible: !fn.visible } : fn));
  }

  function setParam(name: keyof MathParams, value: number): void {
    const next = Math.min(5, Math.max(-5, Number.isFinite(value) ? value : 0));
    params.value = { ...params.value, [name]: Math.round(next * 10) / 10 };
  }

  function setShapeTool(next: ShapeTool): void {
    shapeTool.value = next;
    selected.value = null;
    shapeError.value = null;
    if (next !== 'circle') {
      pendingCenter.value = null;
      preview.value = null;
    }
  }

  function selectShapeAt(point: MathPoint): boolean {
    const viewport = viewportNow();
    if (!viewport) return false;
    const tolerance = 10 / pixelPerUnit(viewport);
    for (let i = shapes.value.length - 1; i >= 0; i -= 1) {
      const stroke = shapes.value[i];
      const shape = stroke?.math;
      if (stroke && shape && hitMathShape(shape, point, tolerance)) {
        selected.value = stroke;
        return true;
      }
    }
    selected.value = null;
    return false;
  }

  function resetInteraction(): void {
    selected.value = null;
    shapeTool.value = 'none';
    preview.value = null;
    pendingCenter.value = null;
    shapeError.value = null;
  }

  const shapeActions = useDraftMathShapes({
    store,
    selected,
    shapeError,
    pendingCenter,
    preview,
    viewCenter,
    viewportNow,
    touchAxes,
  });

  watch(
    () => store.strokes.value,
    (list) => {
      if (selected.value && !list.includes(selected.value)) selected.value = null;
    },
  );
  watch(
    () => store.currentId.value,
    () => resetInteraction(),
  );

  return {
    mode,
    panelOpen,
    axes,
    functions,
    params,
    shapeTool,
    pendingCenter,
    preview,
    selected,
    selectedShape,
    shapeError,
    includeAxes,
    shapes,
    shapeCount,
    plottedCount,
    hasMathContent,
    viewportNow,
    viewCenter,
    setMode,
    toggleAxes,
    setGridScale,
    addFunction,
    setFunctionSource,
    removeFunction,
    setFunctionColor,
    toggleFunctionVisible,
    setParam,
    setShapeTool,
    selectShapeAt,
    resetInteraction,
    ...shapeActions,
  };
}
