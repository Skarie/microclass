import { inject, provide, type InjectionKey } from 'vue';
import type { useDraftMath } from './use-draft-math';

/**
 * 数学画板 store 的注入通道：与草稿 store 分开，避免 use-quiz-draft 继续变长。
 * QuizStage 先 provide 草稿，再用草稿 store 构造数学 store，二者共享同一份 strokes。
 */

export type DraftMathStore = ReturnType<typeof useDraftMath>;

const KEY: InjectionKey<DraftMathStore> = Symbol('mc-draft-math');

export function provideDraftMath(math: DraftMathStore): DraftMathStore {
  provide(KEY, math);
  return math;
}

export function useDraftMathStore(): DraftMathStore {
  const math = inject(KEY, null);
  if (!math) throw new Error('数学画板组件必须在 QuizStage 的草稿上下文内使用');
  return math;
}
