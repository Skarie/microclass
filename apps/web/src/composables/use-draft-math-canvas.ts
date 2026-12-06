import type { Ref } from 'vue';
import { screenToMath } from '../views/quiz/draft-math/plotter';
import type { DraftMathStore } from './use-draft-math-context';

/**
 * 数学画板的指针交互：圆「点圆心 / 拖半径」、几何对象点选。
 *
 * 在数学模式下画布不再落墨：单击用于选图形，圆工具下第一次按下定圆心、拖动定半径。
 * 平移/缩放仍由 use-draft-gesture 先接管（空格拖、中键、双指），二者不冲突。
 */

interface Options {
  canvas: Ref<HTMLCanvasElement | null>;
  math: DraftMathStore;
}

export function useDraftMathCanvas({ canvas, math }: Options) {
  let dragging = false;

  function mathPointOf(event: PointerEvent): { x: number; y: number } | null {
    const element = canvas.value;
    const viewport = math.viewportNow();
    if (!element || !viewport) return null;
    const rect = element.getBoundingClientRect();
    return screenToMath({ x: event.clientX - rect.left, y: event.clientY - rect.top }, viewport);
  }

  /** 返回 true = 事件已被数学层消费，主画布不要再落笔 */
  function down(event: PointerEvent): boolean {
    if (math.mode.value !== 'math') return false;
    if (event.pointerType === 'mouse' && event.button !== 0) return false;
    const point = mathPointOf(event);
    if (!point) return false;
    if (math.shapeTool.value === 'circle') {
      if (!math.pendingCenter.value) math.beginCircleAt(point);
      else math.updateCircleDrag(point);
      dragging = true;
      canvas.value?.setPointerCapture(event.pointerId);
      return true;
    }
    math.selectShapeAt(point);
    return true;
  }

  function move(event: PointerEvent): boolean {
    if (!dragging || math.mode.value !== 'math') return false;
    const point = mathPointOf(event);
    if (point) math.updateCircleDrag(point);
    return true;
  }

  function finish(event: PointerEvent): boolean {
    if (!dragging) return false;
    dragging = false;
    if (canvas.value?.hasPointerCapture(event.pointerId)) canvas.value.releasePointerCapture(event.pointerId);
    // 只是点一下（半径太小）时保留圆心，等面板里的半径输入框
    math.finishCircleDrag();
    return true;
  }

  function cancel(): void {
    dragging = false;
    math.clearPendingCircle();
  }

  /** 数学模式下画布只做选点，不做自由落笔 */
  function blocksDrawing(): boolean {
    return math.mode.value === 'math';
  }

  return { down, move, finish, cancel, blocksDrawing };
}
