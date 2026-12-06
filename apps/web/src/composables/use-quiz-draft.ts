import { computed, ref } from 'vue';
import { readDraftMemory, patchDraftMemory } from './draft-memory';
import { draftNotice, notifyDraft } from './draft-notice';
import { pushSnapshot, takeSnapshot, type SnapshotMap } from './draft-history';
import { INK_WIDTH_PX } from './draft-geometry';
import { useDraftViewState } from './use-draft-view-state';
import { useQuizImageShifts } from './use-quiz-image-shifts';

/**
 * 题目批注层（纯内存）：每道题一份笔画，刷新即清空。
 *
 * 为什么不做持久化：这是「随手演算」的草稿，不是笔记；用户明确要求刷新后消失。
 * 因此这里**刻意不碰** localStorage / sessionStorage / IndexedDB，也不发给服务端。
 *
 * 第五版要点：
 * - 只有一层全屏批注画布；`open` 控制挂载，`board` 只是同一块画布的不透明纸面；
 * - 文字是一种特殊的"笔画"（`kind:'text'`，单点 + 文本 + 字号），和线条共用同一个
 *   数组与撤销栈，所以文字生成 / 移动 / 删除天然可撤销；
 * - 视图缩放平移（`view`）只影响渲染与指针逆映射，不动笔画坐标；
 * - 白板网格是纸面背景，不进笔画数组，也不参与导出；
 * - 工具 / 笔宽 / 颜色 / 橡皮模式 / 字号走模块级「会话记忆」（`draft-memory`），
 *   切题不重置、刷新才重置；撤销栈仍是每题独立。
 */

/** 画板上的一个点：归一化到 [0, 1]，窗口尺寸变化时按比例重绘即可保住笔画。 */
export interface DraftPoint {
  x: number;
  y: number;
}

/** 笔画类型：自由笔/曲线是整条轨迹，几何图形只存起止两点，erase 是局部擦除轨迹，text 是文字。 */
export type DraftKind = 'free' | 'line' | 'rect' | 'circle' | 'curve' | 'erase' | 'text';

/** 墨迹颜色：墨黑 / 红 / 蓝 / 绿，实际色值走 tokens.css 的 --mc-ink-*。 */
export type DraftInk = 'black' | 'red' | 'blue' | 'green';

/** 工具：自由笔 + 三种几何图形 + 曲线 + 橡皮 + 文字 + 移动题图。 */
export type DraftTool = 'pen' | 'line' | 'rect' | 'circle' | 'curve' | 'eraser' | 'text' | 'move';

/** 笔宽档位：细 2px / 中 4px / 粗 6px */
export type DraftWidth = 'thin' | 'medium' | 'thick';

/** 橡皮模式：整笔擦除 / 局部像素擦除 */
export type EraseMode = 'stroke' | 'pixel';

/** 文字字号三档（CSS px） */
export type DraftFontSize = 14 | 18 | 24;

/** 一条笔画 = 一次 pointerdown → pointerup（曲线是一串点击 + 结束指令）。 */
export interface DraftStroke {
  points: DraftPoint[];
  /** 缺省按自由笔迹渲染，兼容第一版只存 points 的数据 */
  kind?: DraftKind;
  /** 缺省用墨黑 */
  ink?: DraftInk;
  /** 这一笔画下去时的笔宽（CSS px）；缺省按中号，兼容旧数据 */
  width?: number;
  /** kind='text' 时的文本内容 */
  text?: string;
  /** kind='text' 时的字号（CSS px）；缺省 18 */
  fontSize?: DraftFontSize;
}

/** 每题最多保留的撤销/重做步数。 */
export { DRAFT_HISTORY_LIMIT } from './draft-history';

type StrokeMap = Map<number, DraftStroke[]>;

export function useQuizDraft() {
  const open = ref(false);
  /** 白板：同一块全屏画布换成不透明纸面，退出后回到透明批注层 */
  const board = ref(false);
  /** 白板方格纸：24px 方格、墨色 8%，只画在画布背景，不进导出 */
  const grid = ref(false);
  const remembered = readDraftMemory();
  const tool = ref<DraftTool>(remembered.tool);
  const ink = ref<DraftInk>(remembered.ink);
  /** 默认中号：用户反馈「墨迹太细」，第一版 2px 只作为细档保留 */
  const width = ref<DraftWidth>(remembered.width);
  const eraseMode = ref<EraseMode>(remembered.eraseMode);
  const fontSize = ref<DraftFontSize>(remembered.fontSize);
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
  const viewState = useDraftViewState();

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
    if (id !== currentId.value) {
      curvePoints.value = [];
      viewState.resetView();
    }
    currentId.value = id;
  }

  function write(id: number, next: DraftStroke[]): void {
    const map = new Map(byQuestion.value);
    map.set(id, next);
    byQuestion.value = map;
  }

  function replace(id: number | null, next: DraftStroke[]): void {
    if (id === null) return;
    past.value = pushSnapshot(past.value, id, byQuestion.value.get(id) ?? []);
    // 落了新笔，原来的「未来」就不成立了
    future.value = new Map(future.value).set(id, []);
    write(id, next);
  }

  /** 拖动文字的实时中间帧：只改数据不压栈，松手时再一次性补一步历史 */
  function replaceTransient(id: number | null, next: DraftStroke[]): void {
    if (id === null) return;
    write(id, next);
  }

  /** 用调用方给的原快照补一步历史（拖动松手时用，避免每帧都进撤销栈） */
  function replaceFrom(id: number | null, before: DraftStroke[], next: DraftStroke[]): void {
    if (id === null) return;
    past.value = pushSnapshot(past.value, id, before);
    future.value = new Map(future.value).set(id, []);
    write(id, next);
  }

  function undo(id: number | null): void {
    if (id === null) return;
    const [stack, previous] = takeSnapshot(past.value, id);
    if (!previous) return;
    past.value = stack;
    future.value = pushSnapshot(future.value, id, byQuestion.value.get(id) ?? []);
    write(id, previous);
  }

  function redo(id: number | null): void {
    if (id === null) return;
    const [stack, next] = takeSnapshot(future.value, id);
    if (!next) return;
    future.value = stack;
    past.value = pushSnapshot(past.value, id, byQuestion.value.get(id) ?? []);
    write(id, next);
  }

  function clear(id: number | null): void {
    if (id === null || (byQuestion.value.get(id)?.length ?? 0) === 0) return;
    replace(id, []);
  }

  function setTool(next: DraftTool): void {
    tool.value = next;
    patchDraftMemory({ tool: next });
    // 移动题图要在题目上看图，白板纸面会把题盖住，顺手退回透明层
    if (next === 'move') board.value = false;
  }

  function setInk(next: DraftInk): void {
    ink.value = next;
    patchDraftMemory({ ink: next });
  }

  function setWidth(next: DraftWidth): void {
    width.value = next;
    patchDraftMemory({ width: next });
  }

  function setEraseMode(next: EraseMode): void {
    eraseMode.value = next;
    patchDraftMemory({ eraseMode: next });
  }

  function setFontSize(next: DraftFontSize): void {
    fontSize.value = next;
    patchDraftMemory({ fontSize: next });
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

  /** 文字：落一个单点对象进同一条笔画数组，返回新对象供选中/微调 */
  function addText(point: DraftPoint, text: string, size: DraftFontSize, color: DraftInk): DraftStroke | null {
    const value = text.trim();
    if (!value || currentId.value === null) return null;
    const stroke: DraftStroke = { points: [{ ...point }], kind: 'text', text: value, fontSize: size, ink: color };
    replace(currentId.value, [...strokes.value, stroke]);
    return stroke;
  }

  function toggleBoard(): void {
    board.value = !board.value;
  }

  function toggleGrid(): void {
    grid.value = !grid.value;
  }

  function toggle(): void {
    open.value = !open.value;
    if (!open.value) {
      board.value = false;
      curvePoints.value = [];
      viewState.resetView();
    }
  }

  function close(): void {
    open.value = false;
    board.value = false;
    curvePoints.value = [];
    viewState.resetView();
  }

  return {
    open,
    board,
    grid,
    tool,
    ink,
    width,
    eraseMode,
    fontSize,
    currentId,
    strokes,
    canUndo,
    canRedo,
    hasInk,
    inkWidth,
    curvePoints,
    curvePending,
    view: viewState.view,
    zoom: viewState.zoom,
    viewAtIdentity: viewState.atIdentity,
    notice: draftNotice,
    imageShifts: imageShifts.imageShifts,
    imageShiftOf: imageShifts.imageShiftOf,
    setImageShift: imageShifts.setImageShift,
    zoomImage: imageShifts.zoomImage,
    select,
    replace,
    replaceTransient,
    replaceFrom,
    undo,
    redo,
    clear,
    setTool,
    setInk,
    setWidth,
    setEraseMode,
    setFontSize,
    addCurvePoint,
    finishCurve,
    cancelCurve,
    addText,
    setView: viewState.setView,
    resetView: viewState.resetView,
    toggleBoard,
    toggleGrid,
    toggle,
    close,
    notify: notifyDraft,
  };
}
