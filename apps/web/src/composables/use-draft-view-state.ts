import { computed, ref } from 'vue';
import { IDENTITY_VIEW, isIdentityView, type DraftView } from './draft-view';

/**
 * 视图状态（缩放 / 平移）的 ref 包装。
 *
 * 单独一层是为了让 `use-quiz-draft` 只负责「题目数据 + 历史 + 工具」，
 * 也方便切题 / 关层时统一复位视图，而不把渲染细节塞进 store。
 */
export function useDraftViewState() {
  const view = ref<DraftView>({ ...IDENTITY_VIEW });
  const zoom = computed(() => view.value.zoom);
  const atIdentity = computed(() => isIdentityView(view.value));

  function setView(next: DraftView): void {
    view.value = next;
  }

  function resetView(): void {
    view.value = { ...IDENTITY_VIEW };
  }

  return { view, zoom, atIdentity, setView, resetView };
}
