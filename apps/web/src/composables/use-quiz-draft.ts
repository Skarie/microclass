import { computed, ref } from 'vue';

/**
 * 题目旁草稿（纯内存）：每道题一份笔画，刷新即清空。
 *
 * 为什么不做持久化：这是"随手演算"的草稿，不是笔记；用户明确要求刷新后消失。
 * 因此这里**刻意不碰** localStorage / sessionStorage / IndexedDB，也不发给服务端。
 */

/** 画板上的一个点：归一化到 [0, 1]，窗口尺寸变化时按比例重绘即可保住笔画。 */
export interface DraftPoint {
  x: number;
  y: number;
}

/** 一条笔画 = 一次 pointerdown → pointerup 的完整轨迹。 */
export interface DraftStroke {
  points: DraftPoint[];
}

/** 每题最多保留的撤销步数。 */
export const DRAFT_HISTORY_LIMIT = 20;

export function useQuizDraft() {
  const open = ref(false);
  const currentId = ref<number | null>(null);
  /** 题目 id → 笔画；换题只切 currentId，数据仍留在 Map 里。 */
  const byQuestion = ref(new Map<number, DraftStroke[]>());
  /** 题目 id → 撤销快照栈（只存内存）。 */
  const history = ref(new Map<number, DraftStroke[][]>());

  const strokes = computed<DraftStroke[]>(() =>
    currentId.value === null ? [] : (byQuestion.value.get(currentId.value) ?? []),
  );
  const canUndo = computed(() => {
    const id = currentId.value;
    return id !== null && (history.value.get(id)?.length ?? 0) > 0;
  });
  const hasInk = computed(() => strokes.value.length > 0);

  function select(id: number | null): void {
    currentId.value = id;
  }

  function write(id: number, next: DraftStroke[]): void {
    const map = new Map(byQuestion.value);
    map.set(id, next);
    byQuestion.value = map;
  }

  function remember(id: number): void {
    const map = new Map(history.value);
    const stack = [...(map.get(id) ?? []), byQuestion.value.get(id) ?? []];
    if (stack.length > DRAFT_HISTORY_LIMIT) stack.shift();
    map.set(id, stack);
    history.value = map;
  }

  function replace(id: number | null, next: DraftStroke[]): void {
    if (id === null) return;
    remember(id);
    write(id, next);
  }

  function undo(id: number | null): void {
    if (id === null) return;
    const stack = history.value.get(id) ?? [];
    const previous = stack[stack.length - 1];
    if (!previous) return;
    const map = new Map(history.value);
    map.set(id, stack.slice(0, -1));
    history.value = map;
    write(id, previous);
  }

  function clear(id: number | null): void {
    if (id === null || (byQuestion.value.get(id)?.length ?? 0) === 0) return;
    replace(id, []);
  }

  function toggle(): void {
    open.value = !open.value;
  }

  function close(): void {
    open.value = false;
  }

  return { open, currentId, strokes, canUndo, hasInk, select, replace, undo, clear, toggle, close };
}
