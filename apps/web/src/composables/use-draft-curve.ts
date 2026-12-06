import { ref, watch } from 'vue';
import type { DraftPoint } from './use-quiz-draft';
import type { DraftStore } from './use-draft-context';

/**
 * 曲线工具：点一下加一个锚点，双击 / Enter 收口。
 *
 * 从 `use-draft-canvas` 拆出来，是因为曲线是「点按 + 悬停预览」的独立交互，
 * 与拖拽类笔画不共享状态；主画布只负责转发指针事件并调用 `render`。
 */

/** 双击判定窗口（毫秒）与两次点击的距离阈值（归一化） */
const DOUBLE_TAP_MS = 320;
const DOUBLE_TAP_GAP = 0.02;

interface Options {
  store: DraftStore;
  render: () => void;
}

export function useDraftCurve({ store, render }: Options) {
  /** 曲线未完成时的指针位置：只做实时预览，不落笔 */
  const hover = ref<DraftPoint | null>(null);
  let lastTapAt = 0;
  let lastTapPoint: DraftPoint | null = null;

  function tap(event: PointerEvent, point: DraftPoint): void {
    const now = performance.now();
    const last = lastTapPoint;
    const near = last ? Math.hypot(point.x - last.x, point.y - last.y) < DOUBLE_TAP_GAP : false;
    const isDouble = event.detail >= 2 || (near && now - lastTapAt < DOUBLE_TAP_MS);
    lastTapAt = now;
    lastTapPoint = point;
    if (isDouble && store.curvePoints.value.length >= 2) {
      hover.value = null;
      store.finishCurve();
      render();
      return;
    }
    const anchors = store.curvePoints.value;
    const tail = anchors[anchors.length - 1];
    if (tail && Math.hypot(point.x - tail.x, point.y - tail.y) < 0.0005) return;
    store.addCurvePoint(point);
    hover.value = point;
    render();
  }

  /** 没按住指针时也跟随：指针移到哪，最后一段就预览到哪 */
  function hoverAt(point: DraftPoint): void {
    hover.value = point;
    render();
  }

  function clear(): void {
    hover.value = null;
  }

  function reset(): void {
    hover.value = null;
    lastTapPoint = null;
    lastTapAt = 0;
  }

  // 从曲线切走：已经点过两个点就落笔（别让用户白点），不足两点视为放弃
  watch(
    () => store.tool.value,
    (next, previous) => {
      if (previous === 'curve' && next !== 'curve' && store.curvePoints.value.length > 0) {
        if (store.curvePoints.value.length >= 2) store.finishCurve();
        else store.cancelCurve();
      }
      hover.value = null;
      render();
    },
  );

  watch(
    () => store.curvePoints.value,
    () => {
      if (store.curvePoints.value.length === 0) hover.value = null;
      render();
    },
  );

  return { hover, tap, hoverAt, clear, reset };
}
