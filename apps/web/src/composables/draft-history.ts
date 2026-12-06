import type { DraftStroke } from './use-quiz-draft';

/**
 * 撤销 / 重做快照栈的纯函数。
 *
 * 栈按题目 id 分开：每题一条 past、一条 future；每格是一整份「笔画数组」快照。
 * 快照用不可变数组，所以文字、橡皮轨迹、曲线都能被同一套逻辑撤销。
 */

/** 每题最多保留的撤销/重做步数 */
export const DRAFT_HISTORY_LIMIT = 20;

export type SnapshotMap = Map<number, DraftStroke[][]>;

/** 压栈并裁到上限：栈底最旧的一步被丢掉 */
export function pushSnapshot(stack: SnapshotMap, id: number, snapshot: DraftStroke[]): SnapshotMap {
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
export function takeSnapshot(stack: SnapshotMap, id: number): [SnapshotMap, DraftStroke[] | undefined] {
  const entries = stack.get(id) ?? [];
  const snapshot = entries[entries.length - 1];
  const map = new Map(stack);
  map.set(id, entries.slice(0, -1));
  return [map, snapshot];
}
