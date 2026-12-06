import { ref, watch, type Ref } from 'vue';
import { clamp01, hitText, type DraftBox } from './draft-geometry';
import type { DraftPoint, DraftStroke } from './use-quiz-draft';
import type { DraftStore } from './use-draft-context';

/**
 * 文字标注交互：就地输入、选中、拖动、方向键微调、Delete 删除。
 *
 * 文字是一种 `kind:'text'` 的笔画，因此落字 / 拖动 / 删除都进同一条撤销栈。
 * 拖动采用「中间帧不进历史」：按下时记住原数组，移动只调 `replaceTransient`，
 * 松手才用 `replaceFrom` 补一步历史 —— 否则拖一次会塞满 20 步撤销。
 */

interface Options {
  canvas: Ref<HTMLCanvasElement | null>;
  store: DraftStore;
}

interface TextDrag {
  /** 拖动开始时的完整数组：松手时作为这一步撤销快照 */
  before: DraftStroke[];
  /** 当前最新的文字对象（每帧替换） */
  current: DraftStroke;
  start: DraftPoint;
  base: DraftPoint;
  moved: boolean;
}

export function useDraftText({ canvas, store }: Options) {
  /** 正在输入的新文字锚点（null 表示没有打开输入框） */
  const editing = ref<DraftPoint | null>(null);
  /** 选中的已有文字对象 */
  const selected = ref<DraftStroke | null>(null);
  const dragging = ref(false);
  let drag: TextDrag | null = null;

  function box(): DraftBox | null {
    const rect = canvas.value?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    return { width: rect.width, height: rect.height };
  }

  /** 从后往前找命中的文字：后画的盖在上面，优先选中 */
  function textAt(point: DraftPoint): DraftStroke | null {
    const size = box();
    if (!size) return null;
    const px = point.x * size.width;
    const py = point.y * size.height;
    const list = store.strokes.value;
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const stroke = list[i];
      if (stroke && (stroke.kind ?? 'free') === 'text' && hitText(stroke, px, py, size)) return stroke;
    }
    return null;
  }

  function beginDrag(event: PointerEvent, stroke: DraftStroke): void {
    const base = stroke.points[0];
    if (!base) return;
    drag = { before: store.strokes.value, current: stroke, start: base, base, moved: false };
    dragging.value = true;
    canvas.value?.setPointerCapture(event.pointerId);
  }

  /** 返回 true = 事件已被文字工具消费，主画布不要再落笔 */
  function down(event: PointerEvent, point: DraftPoint): boolean {
    if (store.tool.value !== 'text') return false;
    if (event.pointerType === 'mouse' && event.button !== 0) return false;
    // 输入框开着：等 blur 确认，不在画布上再开一个
    if (editing.value) return true;
    const hit = textAt(point);
    if (!hit) {
      selected.value = null;
      editing.value = { x: clamp01(point.x), y: clamp01(point.y) };
      return true;
    }
    selected.value = hit;
    beginDrag(event, hit);
    return true;
  }

  function move(_event: PointerEvent, point: DraftPoint): boolean {
    const state = drag;
    if (!state) return false;
    const tail = state.current.points[0];
    if (!tail) return true;
    const next = {
      x: clamp01(state.base.x + (point.x - state.start.x)),
      y: clamp01(state.base.y + (point.y - state.start.y)),
    };
    if (Math.hypot(next.x - tail.x, next.y - tail.y) < 0.0002) return true;
    const moved: DraftStroke = { ...state.current, points: [next] };
    const current = state.current;
    store.replaceTransient(
      store.currentId.value,
      store.strokes.value.map((stroke) => (stroke === current ? moved : stroke)),
    );
    state.current = moved;
    state.moved = true;
    selected.value = moved;
    return true;
  }

  /** 松手：有位移才补一步历史，整段拖动只占一格撤销 */
  function up(): boolean {
    const state = drag;
    if (!state) return false;
    drag = null;
    dragging.value = false;
    if (state.moved) store.replaceFrom(store.currentId.value, state.before, store.strokes.value);
    return true;
  }

  function confirm(text: string): void {
    const point = editing.value;
    editing.value = null;
    if (!point) return;
    selected.value = store.addText(point, text, store.fontSize.value, store.ink.value);
  }

  function cancelEdit(): void {
    editing.value = null;
  }

  /** 方向键微调：一步一次历史，和拖动松手同样可撤销 */
  function nudge(dxPx: number, dyPx: number): void {
    const stroke = selected.value;
    const base = stroke?.points[0];
    const size = box();
    if (!stroke || !base || !size) return;
    const moved: DraftStroke = {
      ...stroke,
      points: [{ x: clamp01(base.x + dxPx / size.width), y: clamp01(base.y + dyPx / size.height) }],
    };
    store.replace(
      store.currentId.value,
      store.strokes.value.map((s) => (s === stroke ? moved : s)),
    );
    selected.value = moved;
  }

  function removeSelected(): void {
    const stroke = selected.value;
    if (!stroke) return;
    selected.value = null;
    store.replace(
      store.currentId.value,
      store.strokes.value.filter((s) => s !== stroke),
    );
  }

  function clearSelection(): void {
    selected.value = null;
  }

  function reset(): void {
    editing.value = null;
    selected.value = null;
    dragging.value = false;
    drag = null;
  }

  // 撤销/换题/切工具后，选中的对象可能已经不在数组里：及时清掉，避免 Delete 删错
  watch(
    () => store.strokes.value,
    (list) => {
      if (selected.value && !list.includes(selected.value)) selected.value = null;
    },
  );
  watch(
    () => store.tool.value,
    (next) => {
      if (next !== 'text') reset();
    },
  );
  watch(
    () => store.currentId.value,
    () => reset(),
  );

  return {
    editing,
    selected,
    dragging,
    down,
    move,
    up,
    confirm,
    cancelEdit,
    nudge,
    removeSelected,
    clearSelection,
    reset,
  };
}
