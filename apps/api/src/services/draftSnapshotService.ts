/**
 * 交卷草稿快照服务：提交时落库、结果页回看。
 *
 * 权限口径（与产品约定一致）：
 * - 写：只有作答记录本人可以写（quiz 的 attempts.user_id / exam 的 exam_attempts.user_id）；
 * - 读：本人可读；教师 / 管理员可读任意（用于看学生的演算过程），且**教师查看他人草稿写审计**；
 * - 教师没有写他人草稿的入口（写死为本人）。
 *
 * 限额：一次最多 200 题；单题 payload ≤ 256KB；整批 ≤ 2MB。
 * 尺寸按 UTF-8 字节数算（中文题干/文字标注不会被低估）。
 */
import { AppError, type User } from '@microclass/shared';
import type { AuditRepository } from '../db/repositories/auditRepository.js';
import {
  isDraftSnapshotKind,
  type DraftSnapshotKind,
  type DraftSnapshotRepository,
  type DraftSnapshotWrite,
} from '../db/repositories/draftSnapshotRepository.js';

export const MAX_DRAFT_ITEMS = 200;
export const MAX_DRAFT_ITEM_BYTES = 256 * 1024;
export const MAX_DRAFT_TOTAL_BYTES = 2 * 1024 * 1024;

export interface DraftSnapshotItemBody {
  questionId: number;
  strokes: unknown[];
  /** 快照是否来自白板（白底）；透明批注层为 false/缺省 */
  board?: boolean;
  /** 数学画板的视图状态（坐标系 / 函数 / 参数），可选；几何对象本身在 strokes 里 */
  math?: unknown;
  /** 采集时的画布尺寸（CSS px），回看时按比例适配弹窗 */
  size?: { width: number; height: number };
}

export interface SaveDraftSnapshotsBody {
  kind: string;
  attemptId: number;
  items: DraftSnapshotItemBody[];
}

export interface DraftSnapshotView {
  questionId: number;
  strokes: unknown[];
  board?: boolean;
  math?: unknown;
  size?: { width: number; height: number };
  createdAt: string;
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function isManager(user: User): boolean {
  return user.role === 'admin' || user.role === 'teacher';
}

function attemptLabel(kind: DraftSnapshotKind): string {
  return kind === 'quiz' ? '刷题记录' : '考试记录';
}

function sizeOf(value: unknown): { width: number; height: number } | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const size = value as { width?: unknown; height?: unknown };
  if (!Number.isFinite(size.width) || !Number.isFinite(size.height)) return undefined;
  const width = Math.round(Number(size.width));
  const height = Math.round(Number(size.height));
  if (width <= 0 || height <= 0 || width > 20000 || height > 20000) return undefined;
  return { width, height };
}

/** 把一条 body 打成入库 payload，同时返回 UTF-8 字节数 */
export function buildDraftPayload(item: DraftSnapshotItemBody): { payload: string; sizeBytes: number } {
  const size = sizeOf(item.size);
  const payload = JSON.stringify({
    strokes: item.strokes,
    ...(item.board === true ? { board: true } : {}),
    ...(item.math === undefined ? {} : { math: item.math }),
    ...(size ? { size } : {}),
  });
  return { payload, sizeBytes: Buffer.byteLength(payload, 'utf8') };
}

/** 读接口的解码：兼容「只存了 strokes 数组」的早期数据；坏数据不拖垮整个列表 */
export function decodeDraftPayload(raw: string): Omit<DraftSnapshotView, 'questionId' | 'createdAt'> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return { strokes: parsed };
    if (typeof parsed === 'object' && parsed !== null) {
      const row = parsed as {
        strokes?: unknown;
        board?: unknown;
        math?: unknown;
        size?: unknown;
      };
      const size = sizeOf(row.size);
      return {
        strokes: Array.isArray(row.strokes) ? row.strokes : [],
        ...(row.board === true ? { board: true } : {}),
        ...(row.math === undefined ? {} : { math: row.math }),
        ...(size ? { size } : {}),
      };
    }
  } catch {
    /* 坏 JSON：按空快照处理 */
  }
  return { strokes: [] };
}

export class DraftSnapshotService {
  constructor(
    private readonly repo: DraftSnapshotRepository,
    private readonly audit: AuditRepository,
  ) {}

  async save(viewer: User, body: SaveDraftSnapshotsBody): Promise<{ saved: number }> {
    if (!body || typeof body !== 'object') throw AppError.badRequest('请求体格式非法');
    if (!isDraftSnapshotKind(body.kind)) throw AppError.badRequest('kind 参数非法（只支持 quiz / exam）');
    if (!isPositiveInt(body.attemptId)) throw AppError.badRequest('attemptId 必须是正整数');
    if (!Array.isArray(body.items)) throw AppError.badRequest('items 必须是数组');
    if (body.items.length > MAX_DRAFT_ITEMS) {
      throw AppError.badRequest(`一次最多保存 ${MAX_DRAFT_ITEMS} 题的草稿`);
    }

    const seen = new Set<number>();
    const writes: DraftSnapshotWrite[] = [];
    let totalBytes = 0;
    for (const [index, item] of body.items.entries()) {
      if (!item || typeof item !== 'object') throw AppError.badRequest(`第 ${index + 1} 题草稿格式非法`);
      if (!isPositiveInt(item.questionId)) throw AppError.badRequest(`第 ${index + 1} 题的 questionId 非法`);
      if (!Array.isArray(item.strokes)) throw AppError.badRequest(`第 ${index + 1} 题的 strokes 必须是数组`);
      if (seen.has(item.questionId)) throw AppError.badRequest(`第 ${index + 1} 题的 questionId 重复`);
      seen.add(item.questionId);
      const { payload, sizeBytes } = buildDraftPayload(item);
      if (sizeBytes > MAX_DRAFT_ITEM_BYTES) {
        throw AppError.badRequest(`第 ${index + 1} 题草稿超过 256KB 上限`);
      }
      totalBytes += sizeBytes;
      if (totalBytes > MAX_DRAFT_TOTAL_BYTES) throw AppError.badRequest('草稿总大小超过 2MB 上限');
      writes.push({ questionId: item.questionId, payload, sizeBytes });
    }

    const owner = await this.repo.ownerOf(body.kind, body.attemptId);
    if (!owner) throw AppError.notFound(`${attemptLabel(body.kind)}不存在`);
    if (owner.userId !== viewer.id) throw AppError.forbidden('只能保存自己的草稿');

    const saved = await this.repo.save(body.kind, body.attemptId, writes);
    return { saved };
  }

  async list(viewer: User, kind: string, attemptId: number): Promise<{ items: DraftSnapshotView[] }> {
    if (!isDraftSnapshotKind(kind)) throw AppError.badRequest('kind 参数非法（只支持 quiz / exam）');
    if (!isPositiveInt(attemptId)) throw AppError.badRequest('attemptId 必须是正整数');
    const owner = await this.repo.ownerOf(kind, attemptId);
    if (!owner) throw AppError.notFound(`${attemptLabel(kind)}不存在`);

    const manager = isManager(viewer);
    if (owner.userId !== viewer.id && !manager) throw AppError.forbidden('无权查看他人的草稿');
    if (owner.userId !== viewer.id && manager) {
      // 教师/管理员看学生演算过程属于敏感读取：落一条审计（与学生交卷审计同一风格）
      this.audit.writeBuffered({
        actorId: viewer.id,
        actorName: viewer.username,
        action: 'draft_snapshot.read',
        targetType: 'attempt',
        targetId: `${kind}:${attemptId}`,
        detail: { ownerId: owner.userId },
      });
    }

    const rows = await this.repo.list(kind, attemptId);
    return {
      items: rows.map((row) => ({
        questionId: Number(row.question_id),
        ...decodeDraftPayload(row.payload),
        createdAt: String(row.created_at),
      })),
    };
  }
}
