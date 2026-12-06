import type { DraftBox } from './draft-geometry';
import type { DraftPoint } from './use-quiz-draft';

/**
 * 草稿画布的「视图变换」：缩放 + 平移，只影响看得见的那一层，不改任何笔画坐标。
 *
 * 坐标约定：
 *   - 笔画/文字存的仍是归一化坐标（0~1，相对**未缩放**的画布）；
 *   - 屏幕位置 = pan + zoom × 归一化坐标 × 画布尺寸；
 *   - 落笔时按同一公式的逆变换映射回归一化坐标，所以缩放后画在指针下、复位后位置不跑。
 *
 * 纯函数，不碰 DOM：鼠标/触屏/滚轮的交互在 `use-draft-gesture` 里组合这些函数。
 */

export interface DraftView {
  /** 1× ~ 4× */
  zoom: number;
  /** 视图平移（CSS px，相对未缩放画布左上角） */
  panX: number;
  panY: number;
}

/** 只取 getBoundingClientRect 里用到的四个值，便于单测传假矩形 */
export interface DraftRectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const DRAFT_ZOOM_MIN = 1;
export const DRAFT_ZOOM_MAX = 4;
/** 工具条「放大 / 缩小」每次 50%，两下正好到 200% */
export const DRAFT_ZOOM_STEP = 0.5;

export const IDENTITY_VIEW: DraftView = { zoom: 1, panX: 0, panY: 0 };

export function clampZoom(value: number): number {
  if (!Number.isFinite(value)) return DRAFT_ZOOM_MIN;
  return Math.min(DRAFT_ZOOM_MAX, Math.max(DRAFT_ZOOM_MIN, value));
}

/** 平移上限 ±(画布 × 当前倍率)：再远就把纸拖出屏幕，只能靠「复位」回来 */
export function clampPan(view: DraftView, box: DraftBox): DraftView {
  const limitX = Math.max(1, box.width) * view.zoom;
  const limitY = Math.max(1, box.height) * view.zoom;
  return {
    zoom: view.zoom,
    panX: Math.min(limitX, Math.max(-limitX, view.panX)),
    panY: Math.min(limitY, Math.max(-limitY, view.panY)),
  };
}

export function isIdentityView(view: DraftView): boolean {
  return view.zoom === 1 && view.panX === 0 && view.panY === 0;
}

/** 屏幕坐标 → 归一化坐标（逆变换）。画布没尺寸时退回左上角，调用方应先判空 */
export function screenToDraft(clientX: number, clientY: number, rect: DraftRectLike, view: DraftView): DraftPoint {
  if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
  return {
    x: (clientX - rect.left - view.panX) / (view.zoom * rect.width),
    y: (clientY - rect.top - view.panY) / (view.zoom * rect.height),
  };
}

/** 归一化坐标 → 屏幕坐标（相对画布左上角），文字输入框定位与命中转发共用 */
export function draftToScreen(point: DraftPoint, rect: DraftRectLike, view: DraftView): { x: number; y: number } {
  return {
    x: view.panX + view.zoom * point.x * rect.width,
    y: view.panY + view.zoom * point.y * rect.height,
  };
}

/**
 * 以某个屏幕焦点（相对画布左上角）为中心缩放：
 * 先算出焦点下的归一化点，再反解新的 pan，让这个点在屏幕上原地不动。
 */
export function zoomAround(
  view: DraftView,
  nextZoom: number,
  focal: { x: number; y: number },
  box: DraftBox,
): DraftView {
  const zoom = clampZoom(nextZoom);
  if (zoom === view.zoom || box.width <= 0 || box.height <= 0) return view;
  const draftX = (focal.x - view.panX) / (view.zoom * box.width);
  const draftY = (focal.y - view.panY) / (view.zoom * box.height);
  return clampPan(
    {
      zoom,
      panX: focal.x - zoom * draftX * box.width,
      panY: focal.y - zoom * draftY * box.height,
    },
    box,
  );
}

/** 工具条 +/- 按钮：以画布中心缩放，不追踪光标 */
export function zoomStep(view: DraftView, delta: number, box: DraftBox): DraftView {
  return zoomAround(view, view.zoom + delta, { x: box.width / 2, y: box.height / 2 }, box);
}

export function panBy(view: DraftView, dx: number, dy: number, box: DraftBox): DraftView {
  return clampPan({ zoom: view.zoom, panX: view.panX + dx, panY: view.panY + dy }, box);
}
