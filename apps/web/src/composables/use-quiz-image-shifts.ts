import { ref } from 'vue';

/**
 * 移动题图：每道题独立记住图片的平移与缩放。
 *
 * 为什么按题存：一套卷子里常有几道带图的题，用户把 A 题的图拖到空白处只是为了看，
 * 翻到 B 题时不该继承 A 的位移；切回 A 再恢复。
 *
 * 只存内存：和草稿笔画同一个口径，刷新即回原样；退出批注**不重置**（用户可能希望
 * 保留调整后的图继续答题），页面刷新才清空。
 */

export interface DraftImageShift {
  /** 相对原始位置的平移（CSS px） */
  dx: number;
  dy: number;
  /** 相对原始尺寸的缩放，0.5 ~ 3.0 */
  scale: number;
}

/** 缩放范围：小于 50% 看不清，大于 300% 会把整块题卡顶出屏幕 */
export const IMAGE_SCALE_MIN = 0.5;
export const IMAGE_SCALE_MAX = 3;
/** 每次点「放大 / 缩小」的倍率：±20% */
export const IMAGE_SCALE_STEP = 1.2;

const IDENTITY: DraftImageShift = { dx: 0, dy: 0, scale: 1 };

type QuestionImageMap = Map<number, DraftImageShift>;
type ImageShiftMap = Map<number, QuestionImageMap>;

function clampScale(scale: number): number {
  if (!Number.isFinite(scale)) return 1;
  return Math.min(IMAGE_SCALE_MAX, Math.max(IMAGE_SCALE_MIN, scale));
}

function clampOffset(value: number): number {
  if (!Number.isFinite(value)) return 0;
  // 平移上限 ±4000px：再大就把图片拖丢了，恢复只能刷新
  return Math.min(4000, Math.max(-4000, value));
}

export function useQuizImageShifts() {
  /** 题目 id → (图片序号 → 变换)；图片序号按题卡内 img 的 DOM 顺序 */
  const imageShifts = ref<ImageShiftMap>(new Map());

  function imageShiftOf(questionId: number | null, key: number): DraftImageShift {
    if (questionId === null) return IDENTITY;
    return imageShifts.value.get(questionId)?.get(key) ?? IDENTITY;
  }

  function setImageShift(questionId: number | null, key: number, next: Partial<DraftImageShift>): void {
    if (questionId === null) return;
    const current = imageShiftOf(questionId, key);
    const map = new Map(imageShifts.value);
    const inner = new Map(map.get(questionId) ?? []);
    inner.set(key, {
      dx: clampOffset(next.dx ?? current.dx),
      dy: clampOffset(next.dy ?? current.dy),
      scale: clampScale(next.scale ?? current.scale),
    });
    map.set(questionId, inner);
    imageShifts.value = map;
  }

  /** 放大 / 缩小：在当前位置上乘一个倍率，边界由 clamp 收住；返回缩放后的新值 */
  function zoomImage(questionId: number | null, key: number, factor: number): DraftImageShift {
    const current = imageShiftOf(questionId, key);
    setImageShift(questionId, key, { scale: current.scale * factor });
    return imageShiftOf(questionId, key);
  }

  return { imageShifts, imageShiftOf, setImageShift, zoomImage };
}
