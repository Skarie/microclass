/**
 * 成绩查询：个人成绩复盘、我的全部考试成绩、管理端成绩单与 CSV。
 *
 * 渲染与汇总在 `exam-report`（纯渲染，不读库）；本模块负责取考试、作答行与（缓存的）卷面。
 *
 * P0 阶段 2（批次 1）：成绩查询全部是只读，考试/作答/卷面读取走 AsyncDb，方法均为 async。
 */
import { AppError, type User } from '@microclass/shared';
import type { ExamRepository } from '../db/repositories/examRepository.js';
import { buildMyResult, buildScoreSheet, buildScoreSheetCsv, type MyResult, type ScoreSheet } from './exam-report.js';
import type { ExamLifecycleService } from './exam-lifecycle-service.js';
import type { ExamPaperCache } from './exam-paper-cache.js';

/** 未知值取字符串（只用于展示，非字符串一律当空） */
function textOf(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export class ExamResultService {
  constructor(
    private readonly exams: ExamRepository,
    private readonly paperCache: ExamPaperCache,
    private readonly lifecycle: ExamLifecycleService,
  ) {}

  /**
   * 我的成绩（含逐题结果，便于复盘）。
   *
   * `options.userId` 是教师/管理员查看学员答卷的入口（成绩单行 → 查看答卷）；
   * 学员只能看自己的，传别人的 id 直接 403（不泄露「有没有这个人」）。
   */
  async myResult(viewer: User, examId: number, options?: { userId?: number }): Promise<MyResult> {
    const exam = await this.lifecycle.findById(examId);
    const targetId = options?.userId ?? viewer.id;
    const isManager = viewer.role === 'admin' || viewer.role === 'teacher';
    if (targetId !== viewer.id && !isManager) throw AppError.forbidden('无权查看其他学员的成绩');
    const viewingOther = targetId !== viewer.id;
    const attempt = viewingOther
      ? await this.exams.findAttemptWithStudent(examId, targetId)
      : await this.exams.findAttempt(examId, targetId);
    if (!attempt) throw AppError.notFound(viewingOther ? '该学员暂无成绩' : '暂无成绩');
    const student =
      viewingOther && 'username' in attempt
        ? {
            id: attempt.user_id,
            username: textOf((attempt as { username?: unknown }).username),
            display_name: textOf((attempt as { display_name?: unknown }).display_name),
          }
        : undefined;
    return buildMyResult(exam, attempt, await this.paperCache.paperOf(examId), viewer, student);
  }

  /** 成绩单：全部学生作答 + 统计（管理端） */
  async scoreSheet(examId: number): Promise<ScoreSheet> {
    const exam = await this.lifecycle.findById(examId);
    return buildScoreSheet(exam, await this.exams.attemptsOf(examId));
  }

  /** 成绩单 CSV */
  async scoreSheetCsv(examId: number): Promise<{ filename: string; rows: unknown[][] }> {
    return buildScoreSheetCsv(await this.scoreSheet(examId));
  }

  /** 我的全部考试成绩 */
  async myExams(viewer: User): Promise<
    {
      exam_id: number;
      exam_title: string;
      course_id: number;
      course_name: string;
      score: number;
      total: number;
      passed: 0 | 1;
      used_seconds: number;
      created_at: number;
    }[]
  > {
    const rows = await this.exams.attemptsByUser(viewer.id);
    return rows.map((a) => ({
      exam_id: a.exam_id,
      exam_title: a.exam_title,
      course_id: a.course_id,
      course_name: a.course_name,
      score: a.score,
      total: a.total,
      passed: a.passed,
      used_seconds: a.used_seconds,
      created_at: a.created_at,
    }));
  }
}
