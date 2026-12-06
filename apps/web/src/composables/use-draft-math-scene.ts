import { computed, type Ref } from 'vue';
import { readMathColors } from '../views/quiz/draft-math/math-render';
import type { MathScene } from '../views/quiz/draft-math/types';
import type { DraftMathStore } from './use-draft-math-context';

/**
 * 把数学 store 的响应式状态压成一帧场景快照，交给 draft-scene 绘制。
 * 单独一层是为了让 QuizDraftOverlay 只做「接线」，不堆渲染细节。
 */
export function useDraftMathScene(canvas: Ref<HTMLCanvasElement | null>, math: DraftMathStore) {
  return computed<MathScene | null>(() => {
    // 切回「批注」也保留数学层：用户要能在函数图像上圈点、写演算，不能一切换就消失
    if (!math.hasMathContent.value) return null;
    return {
      axes: math.axes.value,
      functions: math.functions.value,
      params: math.params.value,
      shapes: math.shapes.value,
      selected: math.selected.value,
      preview: math.preview.value,
      colors: readMathColors(canvas.value),
    };
  });
}
