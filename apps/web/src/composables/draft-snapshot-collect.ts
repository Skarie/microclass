/**
 * 草稿快照的纯函数：采集时把 draft store 的数据压成可提交结构，
 * 回看时按来源画布比例算一个适配弹窗的绘制尺寸。
 *
 * 这里刻意不碰 DOM / Vue，直接被单测覆盖；canvas 与网络在
 * `use-draft-snapshot.ts` / `api/draft.ts` 里。
 */
import type { DraftSnapshotItem, DraftSnapshotMath, DraftSnapshotSize } from '../api/draft';
import type { DraftStroke } from './draft-types';

export interface DraftSnapshotEntry {
  questionId: number;
  strokes: DraftStroke[];
}

/** 数学 store 里可序列化的那一层（不含 AST / 错误） */
export interface DraftMathViewLike {
  axes: { enabled: boolean; scale: number };
  functions: readonly {
    id: number;
    source: string;
    color: number;
    visible: boolean;
    node: unknown;
  }[];
  params: { a: number; b: number; c: number };
}

/** 只把能重建的字段写进快照：函数保留表达式，回看时重新解析（不传 AST） */
export function serializeDraftMath(view: DraftMathViewLike): DraftSnapshotMath {
  return {
    axes: { enabled: view.axes.enabled === true, scale: Number(view.axes.scale) || 1 },
    functions: view.functions
      .filter((fn) => fn.node !== null && fn.source.trim() !== '')
      .map((fn) => ({ id: fn.id, source: fn.source, color: fn.color, visible: fn.visible !== false })),
    params: { a: Number(view.params.a), b: Number(view.params.b), c: Number(view.params.c) },
  };
}

/**
 * 组装提交项：跳过没有笔画的题；`board` / `math` / `size` 是整块画布的属性，
 * 同一时刻采集的所有题共享（几何对象已经在各自的 strokes 里）。
 */
export function buildDraftSnapshotItems(
  entries: readonly DraftSnapshotEntry[],
  options: { board?: boolean; math?: DraftSnapshotMath; size?: DraftSnapshotSize },
): DraftSnapshotItem[] {
  return entries
    .filter((entry) => entry.strokes.length > 0)
    .map((entry) => ({
      questionId: entry.questionId,
      strokes: entry.strokes,
      ...(options.board === true ? { board: true } : {}),
      ...(options.math ? { math: options.math } : {}),
      ...(options.size ? { size: options.size } : {}),
    }));
}

/** 回看尺寸：等比缩放到弹窗可用区内（不变形），至少 1px 防止 0 尺寸画布 */
export function fitDraftSnapshotBox(
  source: DraftSnapshotSize | undefined,
  maxWidth: number,
  maxHeight: number,
): DraftSnapshotSize {
  const width = source && source.width > 0 ? source.width : 1440;
  const height = source && source.height > 0 ? source.height : 844;
  const scale = Math.max(0.05, Math.min(maxWidth / width, maxHeight / height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
