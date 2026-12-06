/**
 * 交卷草稿快照（draft_snapshots）仓储：迁移 0032。
 *
 * 口径：
 * - 一份快照 = (kind, attemptId, questionId) 一行，重复提交覆盖（幂等 upsert）；
 * - 只存快照 JSON 文本与字节数，不解析内容（渲染格式由前端决定，服务端只做限流校验）；
 * - kind 在应用层限定 quiz / exam：SQLite 与 PG 生成器对 CHECK 的表达不完全一致，
 *   用服务层单一来源校验，避免两库行为分叉；
 * - 时间列是 TEXT（UTC 文本），插入时用 `nowText(driver)` 由服务层赋值，
 *   不依赖两库的默认值表达式（PG 侧 `datetime('now')` 不可用）。
 */
import type { AsyncDb } from '../async.js';
import { nowText } from '../sql.js';

export type DraftSnapshotKind = 'quiz' | 'exam';

/** 某道题的快照写入参数（payload / sizeBytes 由服务层算好） */
export interface DraftSnapshotWrite {
  questionId: number;
  payload: string;
  sizeBytes: number;
}

export interface DraftSnapshotRow {
  question_id: number;
  payload: string;
  created_at: string;
}

export const DRAFT_SNAPSHOT_KINDS: readonly DraftSnapshotKind[] = ['quiz', 'exam'];

export function isDraftSnapshotKind(value: unknown): value is DraftSnapshotKind {
  return value === 'quiz' || value === 'exam';
}

export class DraftSnapshotRepository {
  constructor(private readonly adb: AsyncDb) {}

  /**
   * 快照归属的作答记录：quiz 查 attempts、exam 查 exam_attempts。
   * 返回 undefined 表示作答记录不存在；user_id 可能为 null（V1 匿名刷题遗留）。
   */
  async ownerOf(kind: DraftSnapshotKind, attemptId: number): Promise<{ userId: number | null } | undefined> {
    const sql =
      kind === 'quiz' ? 'SELECT user_id FROM attempts WHERE id = ?' : 'SELECT user_id FROM exam_attempts WHERE id = ?';
    const row = await this.adb.get<{ user_id: number | string | null }>(sql, [attemptId]);
    if (!row) return undefined;
    return { userId: row.user_id === null ? null : Number(row.user_id) };
  }

  /** 批量 upsert（调用方负责事务外校验；本方法自己包事务，保证整批要么都写、要么都不写） */
  async save(kind: DraftSnapshotKind, attemptId: number, items: DraftSnapshotWrite[]): Promise<number> {
    if (items.length === 0) return 0;
    const now = nowText(this.adb.driver);
    await this.adb.transaction(async (tx) => {
      for (const item of items) {
        await tx.run(
          `INSERT INTO draft_snapshots (kind, attempt_id, question_id, payload, size_bytes, created_at)
           VALUES (?,?,?,?,?,${now})
           ON CONFLICT(kind, attempt_id, question_id)
           DO UPDATE SET payload = excluded.payload, size_bytes = excluded.size_bytes, created_at = ${now}`,
          [kind, attemptId, item.questionId, item.payload, item.sizeBytes],
        );
      }
    });
    return items.length;
  }

  /** 某次作答的全部快照（题号升序，渲染时按题号对位） */
  async list(kind: DraftSnapshotKind, attemptId: number): Promise<DraftSnapshotRow[]> {
    return this.adb.all<DraftSnapshotRow>(
      `SELECT question_id, payload, created_at
       FROM draft_snapshots
       WHERE kind = ? AND attempt_id = ?
       ORDER BY question_id`,
      [kind, attemptId],
    );
  }

  /** 删除某次作答的全部快照（作答记录被删除时调用） */
  async deleteByAttempt(kind: DraftSnapshotKind, attemptId: number): Promise<number> {
    const res = await this.adb.run('DELETE FROM draft_snapshots WHERE kind = ? AND attempt_id = ?', [kind, attemptId]);
    return res.changes;
  }
}

/**
 * 课时被删除时清理它名下刷题作答的快照：
 * attempts 有 `ON DELETE CASCADE`，快照没有外键（一份快照表同时挂 quiz/exam），
 * 所以必须在删课时**先**按 attempts 子查询清掉，否则会留下孤儿快照。
 */
export async function purgeDraftSnapshotsForLesson(tx: AsyncDb, lessonId: number): Promise<void> {
  await tx.run(
    `DELETE FROM draft_snapshots
     WHERE kind = 'quiz' AND attempt_id IN (SELECT id FROM attempts WHERE lesson_id = ?)`,
    [lessonId],
  );
}

/** 批量删除课时前的清理（deleteMany 用） */
export async function purgeDraftSnapshotsForLessons(tx: AsyncDb, lessonIds: number[]): Promise<void> {
  if (lessonIds.length === 0) return;
  const placeholders = lessonIds.map(() => '?').join(',');
  await tx.run(
    `DELETE FROM draft_snapshots
     WHERE kind = 'quiz' AND attempt_id IN (SELECT id FROM attempts WHERE lesson_id IN (${placeholders}))`,
    lessonIds,
  );
}

/** 考试被删除时清理它名下考试成绩的快照（exam_attempts 的 cascade 同理） */
export async function purgeDraftSnapshotsForExam(tx: AsyncDb, examId: number): Promise<void> {
  await tx.run(
    `DELETE FROM draft_snapshots
     WHERE kind = 'exam' AND attempt_id IN (SELECT id FROM exam_attempts WHERE exam_id = ?)`,
    [examId],
  );
}
