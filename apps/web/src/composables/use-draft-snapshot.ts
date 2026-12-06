/**
 * 交卷时采集草稿并保存：刷题（use-quiz-session 的页面）与考试（use-exam-take）共用。
 *
 * 约定：
 * - 只采集**有笔画**的题；没有草稿就完全不发请求；
 * - 保存失败不阻断交卷，调用方 toast「草稿未能保存」（草稿是增强，不是交卷前置条件）；
 * - 不写 localStorage / sessionStorage / IndexedDB：提交前仍只活在内存里。
 */
import type { DraftSnapshotItem, DraftSnapshotKind, DraftSnapshotSize } from '../api/draft';
import { postDraftSnapshots } from '../api/draft';
import { buildDraftSnapshotItems, serializeDraftMath } from './draft-snapshot-collect';
import type { DraftMathStore } from './use-draft-math-context';
import type { DraftStore } from './use-draft-context';

/**
 * 采集时的画布尺寸：透明批注层从顶栏下方铺到底部，白板铺满整屏。
 * 回看时按这个宽高比缩放，圆不会被拉成椭圆。
 */
export function draftCanvasSize(board: boolean): DraftSnapshotSize {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { width: 1440, height: 844 };
  }
  const width = document.documentElement.clientWidth || window.innerWidth || 1440;
  const topbarRaw = getComputedStyle(document.documentElement).getPropertyValue('--mc-topbar-height').trim();
  const topbar = Number.parseFloat(topbarRaw) || 56;
  const height = board ? window.innerHeight : Math.max(320, window.innerHeight - topbar);
  return { width: Math.round(width), height: Math.round(height) };
}

/** 把 store 里的草稿组装成提交项（不请求） */
export function collectDraftItems(
  draft: DraftStore | null | undefined,
  math?: DraftMathStore | null,
): DraftSnapshotItem[] {
  if (!draft) return [];
  const entries = draft.snapshotEntries();
  if (entries.length === 0) return [];
  const mathView =
    math && math.hasMathContent.value
      ? serializeDraftMath({ axes: math.axes.value, functions: math.functions.value, params: math.params.value })
      : undefined;
  return buildDraftSnapshotItems(entries, {
    board: draft.board.value,
    ...(mathView ? { math: mathView } : {}),
    size: draftCanvasSize(draft.board.value),
  });
}

/**
 * 交卷后保存草稿；返回实际提交的项（结果页直接用它渲染「查看草稿」，不再回读一次）。
 * 没有草稿时返回空数组且不发请求；请求失败向上抛，由调用方降级为 toast 警告。
 */
export async function saveDraftSnapshotsForAttempt(
  kind: DraftSnapshotKind,
  attemptId: number,
  draft: DraftStore | null | undefined,
  math?: DraftMathStore | null,
): Promise<DraftSnapshotItem[]> {
  const items = collectDraftItems(draft, math);
  if (items.length === 0) return [];
  await postDraftSnapshots(kind, attemptId, items);
  return items;
}
