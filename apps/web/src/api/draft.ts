/**
 * 交卷草稿快照 API（迁移 0032）。
 *
 * 一份快照按 (kind, attemptId, questionId) 存；重复提交覆盖，所以保存是幂等的。
 * 服务端只做大小/题数校验与权限判断，payload 结构由前端约定：
 * `{ strokes, board?, math?, size? }`，读取时再解出。
 */
import { api } from './client';

export type DraftSnapshotKind = 'quiz' | 'exam';

/** 数学画板的视图状态（几何对象本身在 strokes 里，用 kind=math-* 标记） */
export interface DraftSnapshotMath {
  axes: { enabled: boolean; scale: number };
  /** 只存可重建的原始信息：函数表达式 + 颜色 + 是否可见（不存 AST） */
  functions: { id: number; source: string; color: number; visible: boolean }[];
  params: { a: number; b: number; c: number };
}

export interface DraftSnapshotSize {
  width: number;
  height: number;
}

export interface DraftSnapshotItemInput {
  questionId: number;
  strokes: unknown[];
  /** 快照是否来自白板（白底）；透明批注层为 false/缺省 */
  board?: boolean;
  math?: DraftSnapshotMath;
  /** 采集时的画布尺寸（CSS px），回看时按比例适配弹窗、不拉变形 */
  size?: DraftSnapshotSize;
}

export interface DraftSnapshotItem extends DraftSnapshotItemInput {
  createdAt?: string;
}

interface DraftSnapshotListResponse {
  items: DraftSnapshotItem[];
}

/** 读取某次作答的全部草稿（本人 / 教师 / 管理员） */
export async function fetchDraftSnapshots(kind: DraftSnapshotKind, attemptId: number): Promise<DraftSnapshotItem[]> {
  const res = await api.get<DraftSnapshotListResponse>('/draft-snapshots', { kind, attemptId });
  return (res.items ?? []).map((item) => ({
    questionId: Number(item.questionId),
    strokes: Array.isArray(item.strokes) ? item.strokes : [],
    ...(item.board === true ? { board: true } : {}),
    ...(item.math ? { math: item.math } : {}),
    ...(item.size ? { size: item.size } : {}),
    ...(item.createdAt ? { createdAt: item.createdAt } : {}),
  }));
}

/** 交卷后保存本人草稿（服务端 upsert；失败由调用方 toast 警告，不影响交卷结果） */
export async function postDraftSnapshots(
  kind: DraftSnapshotKind,
  attemptId: number,
  items: DraftSnapshotItemInput[],
): Promise<number> {
  const res = await api.post<{ ok: boolean; saved: number }>('/draft-snapshots', { kind, attemptId, items });
  return Number(res.saved ?? 0);
}
