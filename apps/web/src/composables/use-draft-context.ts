import { inject, provide, type InjectionKey } from 'vue';
import type { useQuizDraft } from './use-quiz-draft';

/**
 * 草稿 store 的注入通道。
 *
 * 为什么用 provide/inject 而不是一路 props/emits：草稿有四个界面（入口胶囊、
 * 侧边抽屉、题目批注条、全屏白板）分散在题卡内外，但共享同一份状态
 * （当前题笔画、工具、墨色、撤销重做、模式、白板开关）。逐个传 props 会在
 * QuizStage 里堆出几十行样板；这里由 QuizStage 提供一次，草稿组件各自 inject，
 * 拿到的仍是**同一批 ref**（不是快照），所以跨组件改状态天然同步。
 */

export type DraftStore = ReturnType<typeof useQuizDraft>;

const KEY: InjectionKey<DraftStore> = Symbol('mc-quiz-draft');

export function provideDraft(store: DraftStore): DraftStore {
  provide(KEY, store);
  return store;
}

export function useDraft(): DraftStore {
  const store = inject(KEY, null);
  if (!store) throw new Error('草稿组件必须在 QuizStage 的草稿上下文内使用');
  return store;
}
