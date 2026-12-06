import { computed, ref } from 'vue';
import { INK_WIDTH_PX } from './draft-geometry';
import { useQuizImageShifts } from './use-quiz-image-shifts';

/**
 * 题目批注层（纯内存）：每道题一份笔画，刷新即清空。
 *
 * 为什么不做持久化：这是「随手演算」的草稿，不是笔记；用户明确要求刷新后消失。
 * 因此这里**刻意不碰** localStorage / sessionStorage / IndexedDB，也不发给服务端。
 *
 * 第四版要点：
 * - 只有一层全屏批注画布；`open` 控制挂载，`board` 只是同一块画布的不透明纸面；
 * - 笔宽三档（2/4/6px）落在每一笔上：改笔宽只影响下一笔，旧笔迹保持原样；
 * - 橡皮两种模式：整笔擦（按命中删整条）与局部擦（kind=erase 的像素轨迹），
 *   两者都进撤销栈，也都能跟着切题/缩放重绘；
 * - 曲线是「点锚点」工具：`curvePoints` 存未完成曲线，回车 / 双击完成，Esc 取消；
 * - 题图平移缩放另存（`useQuizImageShifts`），按题隔离，刷新即回原样。
 */

/** 画板上的一个点：归一化到 [0, 1]，窗口尺寸变化时按比例重绘即可保住笔画。 */
export interface DraftPoint {
  x: number;
  y: number;
}

/** 笔画类型：自由笔/曲线是整条轨迹，几何图形只存起止两点，erase 是局部擦除轨迹。 */
export type DraftKind = 'free' | 'line' | 'rect' | 'circle' | 'curve' | 'erase';

/** 墨迹颜色：墨黑 / 红 / 蓝 / 绿，实际色值走 tokens.css 的 --mc-ink-*。 */
export type DraftInk = 'black' | 'red' | 'blue' | 'green';

/** 工具：自由笔 + 三种几何图形 + 曲线 + 橡皮 + 移动题图。 */
export type DraftTool = 'pen' | 'line' | 'rect' | 'circle' | 'curve' | 'eraser' | 'move';

/** 笔宽档位：细 2px / 中 4px / 粗 6px */
export type DraftWidth = 'thin' | 'medium' | 'thick';

/** 橡皮模式：整笔擦除 / 局部像素擦除 */
export type EraseMode = 'stroke' | 'pixel';

/** 一条笔画 = 一次 pointerdown → pointerup（曲线是一串点击 + 结束指令）。 */
export interface DraftStroke {
  points: DraftPoint[];
  /** 缺省按自由笔迹渲染，兼容第一版只存 points 的数据 */
  kind?: DraftKind;
  /** 缺省用墨黑 */
  ink?: DraftInk;
  /** 这一笔画下去时的笔宽（CSS px）；缺省按中号，兼容旧数据 */
  width?: number;
}

/** 每题最多保留的撤销/重做步数。 */
export const DRAFT_HISTORY_LIMIT = 20;

type StrokeMap = Map<number, DraftStroke[]>;
/** 撤销/重做栈：题目 id → 若干个「笔画数组」快照（每格是一整步） */
type SnapshotMap = Map<number, DraftStroke[][]>;

export function useQuizDraft() {
  const open = ref(false);
  /** 白板：同一块全屏画布换成不透明纸面，退出后回到透明批注层 */
  const board = ref(false);
  const tool = ref<DraftTool>('pen');
  const ink = ref<DraftInk>('black');
  /** 默认中号：用户反馈「墨迹太细」，第一版 2px 只作为细档保留 */
  const width = ref<DraftWidth>('medium');
  const eraseMode = ref<EraseMode>('stroke');
  const currentId = ref<number | null>(null);
  /** 题目 id → 笔画；换题只切 currentId，数据仍留在 Map 里。 */
  const byQuestion = ref<StrokeMap>(new Map());
  /** 题目 id → 撤销快照栈（只存内存）。 */
  const past = ref<SnapshotMap>(new Map());
  /** 题目 id → 重做快照栈。 */
  const future = ref<SnapshotMap>(new Map());
  /** 还没结束的曲线锚点（一次只能有一条；切题 / 关层 / 换工具都会收口）。 */
  const curvePoints = ref<DraftPoint[]>([]);
  const imageShifts = useQuizImageShifts();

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
  /** 当前笔宽对应的 CSS px：新笔画写进 stroke.width，旧笔画不受影响 */
  const inkWidth = computed(() => INK_WIDTH_PX[width.value]);
  const curvePending = computed(() => curvePoints.value.length > 0);

  function select(id: number | null): void {
    if (id !== currentId.value) curvePoints.value = [];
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
   * 弹出一格快照，同时返回「弹完之后的栈」。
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
    // 落了新笔，原来的「未来」就不成立了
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

  function setTool(next: DraftTool): void {
    tool.value = next;
    // 移动题图要在题目上看图，白板纸面会把题盖住，顺手退回透明层
    if (next === 'move') board.value = false;
  }

  function setInk(next: DraftInk): void {
    ink.value = next;
  }

  function setWidth(next: DraftWidth): void {
    width.value = next;
  }

  function setEraseMode(next: EraseMode): void {
    eraseMode.value = next;
  }

  /** 曲线：每点一下加一个锚点（完成前不进撤销栈） */
  function addCurvePoint(point: DraftPoint): void {
    curvePoints.value = [...curvePoints.value, point];
  }

  /** 结束当前曲线：至少两个锚点才落笔，一步进撤销栈；不足两点视为取消 */
  function finishCurve(): void {
    const points = curvePoints.value;
    curvePoints.value = [];
    if (points.length < 2 || currentId.value === null) return;
    replace(currentId.value, [
      ...strokes.value,
      { points: points.slice(), kind: 'curve', ink: ink.value, width: inkWidth.value },
    ]);
  }

  function cancelCurve(): void {
    curvePoints.value = [];
  }

  function toggleBoard(): void {
    board.value = !board.value;
  }

  function toggle(): void {
    open.value = !open.value;
    if (!open.value) {
      board.value = false;
      curvePoints.value = [];
    }
  }

  function close(): void {
    open.value = false;
    board.value = false;
    curvePoints.value = [];
  }

  return {
    open,
    board,
    tool,
    ink,
    width,
    eraseMode,
    currentId,
    strokes,
    canUndo,
    canRedo,
    hasInk,
    inkWidth,
    curvePoints,
    curvePending,
    imageShifts: imageShifts.imageShifts,
    imageShiftOf: imageShifts.imageShiftOf,
    setImageShift: imageShifts.setImageShift,
    zoomImage: imageShifts.zoomImage,
    select,
    replace,
    undo,
    redo,
    clear,
    setTool,
    setInk,
    setWidth,
    setEraseMode,
    addCurvePoint,
    finishCurve,
    cancelCurve,
    toggleBoard,
    toggle,
    close,
  };
}
