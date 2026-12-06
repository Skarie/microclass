import { computed, ref } from 'vue';

/**
 * 题目旁草稿（纯内存）：每道题一份笔画，刷新即清空。
 *
 * 为什么不做持久化：这是"随手演算"的草稿，不是笔记；用户明确要求刷新后消失。
 * 因此这里**刻意不碰** localStorage / sessionStorage / IndexedDB，也不发给服务端。
 *
 * 第二版要点：
 * - 两种展示方式（侧边抽屉 / 直接在题目上批注）**共用同一份笔画 Map**，
 *   切模式只是换一块画布挂载，数据不搬家，所以切来切去不丢笔迹；
 * - 撤销与重做各自一条栈，步数上限 20；落新笔会清空重做栈（常规编辑器语义）。
 */

/** 画板上的一个点：归一化到 [0, 1]，窗口尺寸变化时按比例重绘即可保住笔画。 */
export interface DraftPoint {
  x: number;
  y: number;
}

/** 笔画类型：自由笔迹是整条轨迹，几何图形只存起止两点。 */
export type DraftKind = 'free' | 'line' | 'rect' | 'circle';

/** 墨迹颜色：墨黑 / 红 / 蓝 / 绿，实际色值走 tokens.css 的 --mc-ink-*。 */
export type DraftInk = 'black' | 'red' | 'blue' | 'green';

/** 工具：自由笔 + 三种几何图形 + 橡皮。 */
export type DraftTool = 'pen' | 'line' | 'rect' | 'circle' | 'eraser';

/** 草稿的两种展开方式：侧边抽屉（默认）/ 覆盖在题目上的批注层。 */
export type DraftMode = 'side' | 'annotate';

/** 一条笔画 = 一次 pointerdown → pointerup。 */
export interface DraftStroke {
  points: DraftPoint[];
  /** 缺省按自由笔迹渲染，兼容第一版只存 points 的数据 */
  kind?: DraftKind;
  /** 缺省用墨黑 */
  ink?: DraftInk;
}

/** 每题最多保留的撤销/重做步数。 */
export const DRAFT_HISTORY_LIMIT = 20;

type StrokeMap = Map<number, DraftStroke[]>;
/** 撤销/重做栈：题目 id → 若干个「笔画数组」快照（每格是一整步） */
type SnapshotMap = Map<number, DraftStroke[][]>;

export function useQuizDraft() {
  const open = ref(false);
  const mode = ref<DraftMode>('side');
  /** 白板：把当前题的画布放大到整屏，退出后回到原来的模式 */
  const board = ref(false);
  const tool = ref<DraftTool>('pen');
  const ink = ref<DraftInk>('black');
  const currentId = ref<number | null>(null);
  /** 题目 id → 笔画；换题只切 currentId，数据仍留在 Map 里。 */
  const byQuestion = ref<StrokeMap>(new Map());
  /** 题目 id → 撤销快照栈（只存内存）。 */
  const past = ref<SnapshotMap>(new Map());
  /** 题目 id → 重做快照栈。 */
  const future = ref<SnapshotMap>(new Map());

  const strokes = computed<DraftStroke[]>(() =>
    currentId.value === null ? [] : (byQuestion.value.get(currentId.value) ?? []),
  );
  const canUndo = computed(() => {
    const id = currentId.value;
    return id !== null && (past.value.get(id)?.length ?? 0) > 0;
  });
  const canRedo = computed(() => {
    const id = currentId.value;
    return id !== null && (future.value.get(id)?.length ?? 0) > 0;
  });
  const hasInk = computed(() => strokes.value.length > 0);
  /** 「在题目上写」是否生效：模式选它 + 草稿处于打开状态 */
  const annotating = computed(() => open.value && mode.value === 'annotate');

  function select(id: number | null): void {
    currentId.value = id;
  }

  function write(id: number, next: DraftStroke[]): void {
    const map = new Map(byQuestion.value);
    map.set(id, next);
    byQuestion.value = map;
  }

  /** 压栈并裁到上限：栈底最旧的一步被丢掉 */
  function push(stack: SnapshotMap, id: number, snapshot: DraftStroke[]): SnapshotMap {
    const map = new Map(stack);
    const next = [...(map.get(id) ?? []), snapshot];
    if (next.length > DRAFT_HISTORY_LIMIT) next.shift();
    map.set(id, next);
    return map;
  }

  /**
   * 弹出一格快照，同时返回"弹完之后的栈"。
   * 必须把新栈一起返回：只返回快照而忘了写回，栈永远不减，撤销/重做会死循环。
   */
  function take(stack: SnapshotMap, id: number): [SnapshotMap, DraftStroke[] | undefined] {
    const entries = stack.get(id) ?? [];
    const snapshot = entries[entries.length - 1];
    const map = new Map(stack);
    map.set(id, entries.slice(0, -1));
    return [map, snapshot];
  }

  function replace(id: number | null, next: DraftStroke[]): void {
    if (id === null) return;
    past.value = push(past.value, id, byQuestion.value.get(id) ?? []);
    // 落了新笔，原来的"未来"就不成立了
    future.value = new Map(future.value).set(id, []);
    write(id, next);
  }

  function undo(id: number | null): void {
    if (id === null) return;
    const [stack, previous] = take(past.value, id);
    if (!previous) return;
    past.value = stack;
    future.value = push(future.value, id, byQuestion.value.get(id) ?? []);
    write(id, previous);
  }

  function redo(id: number | null): void {
    if (id === null) return;
    const [stack, next] = take(future.value, id);
    if (!next) return;
    future.value = stack;
    past.value = push(past.value, id, byQuestion.value.get(id) ?? []);
    write(id, next);
  }

  function clear(id: number | null): void {
    if (id === null || (byQuestion.value.get(id)?.length ?? 0) === 0) return;
    replace(id, []);
  }

  function setMode(next: DraftMode): void {
    mode.value = next;
    open.value = true;
  }

  function setTool(next: DraftTool): void {
    tool.value = next;
  }

  function setInk(next: DraftInk): void {
    ink.value = next;
  }

  function toggleBoard(): void {
    board.value = !board.value;
    if (board.value) open.value = true;
  }

  function toggle(): void {
    open.value = !open.value;
    if (!open.value) board.value = false;
  }

  function close(): void {
    open.value = false;
    board.value = false;
  }

  return {
    open,
    mode,
    board,
    annotating,
    tool,
    ink,
    currentId,
    strokes,
    canUndo,
    canRedo,
    hasInk,
    select,
    replace,
    undo,
    redo,
    clear,
    setMode,
    setTool,
    setInk,
    toggleBoard,
    toggle,
    close,
  };
}
