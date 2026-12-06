/**
 * 交卷草稿快照路由：POST 保存（本人）、GET 回看（本人 / 教师 / 管理员）。
 *
 * 仓储用进程级 `getAsyncDb`（PG 模式走连接池；SQLite 模式包同步 Db），
 * 与 app.ts 的装配方式一致，不额外往 Deps 里塞一个只有两个接口的仓储。
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from '@microclass/shared';
import type { Deps } from '../app.js';
import { requireUser } from '../http/guards.js';
import { getAsyncDb } from '../db/driver.js';
import { DraftSnapshotRepository } from '../db/repositories/draftSnapshotRepository.js';
import { DraftSnapshotService, type SaveDraftSnapshotsBody } from '../services/draftSnapshotService.js';

function queryInt(raw: unknown, message: string): number {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!/^\d+$/.test(text)) throw AppError.badRequest(message);
  const value = Number(text);
  if (!Number.isSafeInteger(value) || value <= 0) throw AppError.badRequest(message);
  return value;
}

export async function registerDraftSnapshotRoutes(app: FastifyInstance, deps: Deps): Promise<void> {
  const service = new DraftSnapshotService(new DraftSnapshotRepository(getAsyncDb(deps.config, deps.db)), deps.audit);

  /** 交卷时保存本人草稿（重复提交覆盖） */
  app.post('/draft-snapshots', async (req: FastifyRequest, reply: FastifyReply) => {
    const user = requireUser(req, reply);
    return { ok: true, ...(await service.save(user, req.body as SaveDraftSnapshotsBody)) };
  });

  /** 结果页回看：?kind=quiz&attemptId=123 */
  app.get('/draft-snapshots', async (req: FastifyRequest, reply: FastifyReply) => {
    const user = requireUser(req, reply);
    const query = req.query as { kind?: string; attemptId?: string };
    const kind = (query.kind ?? '').trim();
    const attemptId = queryInt(query.attemptId, 'attemptId 必须是正整数');
    return service.list(user, kind, attemptId);
  });
}
