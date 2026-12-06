import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp, type BuiltApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { Db } from '../src/db/client.js';

/**
 * 交卷草稿快照（迁移 0032）：
 * 本人写读、他人写/读 403、老师读 200、大小与题数上限、upsert 覆盖、attempt 不存在 404、kind 非法 400，
 * 以及删除课时/考试时快照随作答记录一起清理。
 */
let app: FastifyInstance;
let built: BuiltApp;
let dataDir: string;
let adminCookie = '';
let teacherCookie = '';
let studentCookie = '';
let otherCookie = '';
let studentId = 0;
let otherId = 0;
let courseId = 0;
let lessonId = 0;
let examId = 0;
let quizAttemptId = 0;
let examAttemptId = 0;

function json<T>(res: { json: () => unknown }): T {
  return res.json() as T;
}

function cookieOf(res: { cookies: { name: string; value: string }[] }): string {
  const c = res.cookies.find((x) => x.name === 'microclass_sid');
  return c ? `microclass_sid=${c.value}` : '';
}

async function login(username: string, password: string): Promise<string> {
  const res = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { username, password } });
  return cookieOf(res);
}

async function register(username: string, displayName: string): Promise<{ id: number; cookie: string }> {
  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    payload: { username, password: 'pass1234', displayName },
  });
  expect(res.statusCode).toBe(200);
  return { id: json<{ user: { id: number } }>(res).user.id, cookie: cookieOf(res) };
}

async function postDrafts(cookie: string, payload: unknown) {
  return app.inject({
    method: 'POST',
    url: '/api/v1/draft-snapshots',
    headers: { cookie },
    payload: payload as Record<string, unknown>,
  });
}

function stroke(x: number, y: number): { points: { x: number; y: number }[]; kind: string; ink: string } {
  return { points: [{ x, y }], kind: 'free', ink: 'black' };
}

async function getDrafts(cookie: string, kind: string, attemptId: number) {
  return app.inject({
    method: 'GET',
    url: `/api/v1/draft-snapshots?kind=${encodeURIComponent(kind)}&attemptId=${attemptId}`,
    headers: { cookie },
  });
}

beforeAll(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mc-draft-'));
  const config = loadConfig({
    ...process.env,
    MC_ENV: 'test',
    MC_DATA_DIR: dataDir,
    MC_LOG_LEVEL: 'silent',
    MC_ADMIN_USER: 'admin',
    MC_ADMIN_PASS: 'admin123',
  });
  built = await buildApp(config, { db: new Db(':memory:') });
  app = built.app;
  await app.ready();
  adminCookie = await login('admin', 'admin123');

  const course = await app.inject({
    method: 'POST',
    url: '/api/v1/courses',
    headers: { cookie: adminCookie },
    payload: { name: '草稿课程', published: true },
  });
  courseId = json<{ id: number }>(course).id;

  const lesson = await app.inject({
    method: 'POST',
    url: '/api/v1/lessons',
    headers: { cookie: adminCookie },
    payload: { title: '草稿课时', courseId, videoKind: 'url', videoPath: 'https://example.com/d.mp4' },
  });
  lessonId = json<{ id: number }>(lesson).id;

  const exam = await app.inject({
    method: 'POST',
    url: '/api/v1/exams',
    headers: { cookie: adminCookie },
    payload: { courseId, title: '草稿考试', status: 'published' },
  });
  examId = json<{ id: number }>(exam).id;

  const teacher = await app.inject({
    method: 'POST',
    url: '/api/v1/users',
    headers: { cookie: adminCookie },
    payload: { username: 'draft_teacher', password: 'pass1234', role: 'teacher', displayName: '草稿老师' },
  });
  expect(teacher.statusCode).toBe(200);
  teacherCookie = await login('draft_teacher', 'pass1234');

  const student = await register('draft_student', '草稿学生');
  studentId = student.id;
  studentCookie = student.cookie;
  const other = await register('draft_other', '另一个学生');
  otherId = other.id;
  otherCookie = other.cookie;

  quizAttemptId = await built.deps.attempts.create({
    userId: studentId,
    clientId: 'test',
    lessonId,
    answers: [],
    score: 0,
    total: 0,
  });
  examAttemptId = await built.deps.exams.recordAttempt({
    examId,
    userId: studentId,
    answers: [],
    score: 0,
    total: 0,
    passed: false,
    usedSeconds: 0,
  });
  expect(otherId).toBeGreaterThan(0);
});

afterAll(async () => {
  await app.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

describe('草稿快照：读写权限', () => {
  it('本人可写可读（quiz）：返回题号、笔画与创建时间', async () => {
    const saved = await postDrafts(studentCookie, {
      kind: 'quiz',
      attemptId: quizAttemptId,
      items: [
        { questionId: 101, strokes: [stroke(0.1, 0.2)] },
        { questionId: 102, strokes: [stroke(0.3, 0.4)] },
      ],
    });
    expect(saved.statusCode).toBe(200);
    expect(json(saved)).toMatchObject({ ok: true, saved: 2 });

    const read = await getDrafts(studentCookie, 'quiz', quizAttemptId);
    expect(read.statusCode).toBe(200);
    const items = json<{ items: { questionId: number; strokes: unknown[]; createdAt: string }[] }>(read).items;
    expect(items.map((i) => i.questionId)).toEqual([101, 102]);
    expect(items[0]?.strokes).toHaveLength(1);
    expect(items[0]?.createdAt).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  });

  it('本人可写可读（exam）', async () => {
    const saved = await postDrafts(studentCookie, {
      kind: 'exam',
      attemptId: examAttemptId,
      items: [{ questionId: 201, strokes: [stroke(0.5, 0.5)], board: true, size: { width: 1440, height: 844 } }],
    });
    expect(saved.statusCode).toBe(200);
    const read = await getDrafts(studentCookie, 'exam', examAttemptId);
    expect(read.statusCode).toBe(200);
    expect(json<{ items: { questionId: number; board?: boolean }[] }>(read).items[0]).toMatchObject({
      questionId: 201,
      board: true,
    });
  });

  it('同一题重复提交覆盖（幂等 upsert，不新增行）', async () => {
    const before = await getDrafts(studentCookie, 'quiz', quizAttemptId);
    expect(json<{ items: unknown[] }>(before).items).toHaveLength(2);
    const again = await postDrafts(studentCookie, {
      kind: 'quiz',
      attemptId: quizAttemptId,
      items: [{ questionId: 101, strokes: [stroke(0.9, 0.9), stroke(0.8, 0.8)] }],
    });
    expect(again.statusCode).toBe(200);
    expect(json(again)).toMatchObject({ saved: 1 });
    const after = await getDrafts(studentCookie, 'quiz', quizAttemptId);
    const items = json<{ items: { questionId: number; strokes: { points: { x: number }[] }[] }[] }>(after).items;
    expect(items).toHaveLength(2);
    expect(items.find((i) => i.questionId === 101)?.strokes).toHaveLength(2);
    expect(items.find((i) => i.questionId === 101)?.strokes[0]?.points[0]?.x).toBe(0.9);
  });

  it('他人写 403（包括老师也不能替学生写）', async () => {
    const byOther = await postDrafts(otherCookie, {
      kind: 'quiz',
      attemptId: quizAttemptId,
      items: [{ questionId: 101, strokes: [stroke(0, 0)] }],
    });
    expect(byOther.statusCode).toBe(403);
    const byTeacher = await postDrafts(teacherCookie, {
      kind: 'quiz',
      attemptId: quizAttemptId,
      items: [{ questionId: 101, strokes: [stroke(0, 0)] }],
    });
    expect(byTeacher.statusCode).toBe(403);
  });

  it('学员读他人 403；老师/管理员读任意 200', async () => {
    expect((await getDrafts(otherCookie, 'quiz', quizAttemptId)).statusCode).toBe(403);
    expect((await getDrafts(teacherCookie, 'quiz', quizAttemptId)).statusCode).toBe(200);
    expect((await getDrafts(teacherCookie, 'exam', examAttemptId)).statusCode).toBe(200);
    expect((await getDrafts(adminCookie, 'quiz', quizAttemptId)).statusCode).toBe(200);
  });

  it('老师可按 ?userId 查看学员答卷（含学生信息），学员看他人 403', async () => {
    const teacherView = await app.inject({
      method: 'GET',
      url: `/api/v1/exams/${examId}/result?userId=${studentId}`,
      headers: { cookie: teacherCookie },
    });
    expect(teacherView.statusCode).toBe(200);
    expect(json<{ student?: { username: string } }>(teacherView).student?.username).toBe('draft_student');

    const self = await app.inject({
      method: 'GET',
      url: `/api/v1/exams/${examId}/result`,
      headers: { cookie: studentCookie },
    });
    expect(self.statusCode).toBe(200);
    expect(json<{ student?: unknown }>(self).student).toBeUndefined();

    const peek = await app.inject({
      method: 'GET',
      url: `/api/v1/exams/${examId}/result?userId=${studentId}`,
      headers: { cookie: otherCookie },
    });
    expect(peek.statusCode).toBe(403);
  });

  it('attempt 不存在 404（写与读）', async () => {
    expect((await postDrafts(studentCookie, { kind: 'quiz', attemptId: 999999, items: [] })).statusCode).toBe(404);
    expect((await getDrafts(studentCookie, 'quiz', 999999)).statusCode).toBe(404);
    expect((await getDrafts(studentCookie, 'exam', 999999)).statusCode).toBe(404);
  });

  it('kind 非法 400（写与读）', async () => {
    const bad = await postDrafts(studentCookie, {
      kind: 'homework',
      attemptId: quizAttemptId,
      items: [{ questionId: 1, strokes: [] }],
    });
    expect(bad.statusCode).toBe(400);
    expect((await getDrafts(studentCookie, 'homework', quizAttemptId)).statusCode).toBe(400);
  });

  it('questionId / attemptId 非法 400', async () => {
    expect(
      (
        await postDrafts(studentCookie, {
          kind: 'quiz',
          attemptId: quizAttemptId,
          items: [{ questionId: 0, strokes: [] }],
        })
      ).statusCode,
    ).toBe(400);
    expect((await postDrafts(studentCookie, { kind: 'quiz', attemptId: -1, items: [] })).statusCode).toBe(400);
  });
});

describe('草稿快照：限额', () => {
  it('items 上限 200 题', async () => {
    const items = Array.from({ length: 201 }, (_, i) => ({ questionId: i + 1, strokes: [] }));
    const res = await postDrafts(studentCookie, { kind: 'quiz', attemptId: quizAttemptId, items });
    expect(res.statusCode).toBe(400);
  });

  it('单题 payload 上限 256KB', async () => {
    const huge = [{ kind: 'text', text: 'x'.repeat(262144), points: [{ x: 0, y: 0 }] }];
    const res = await postDrafts(studentCookie, {
      kind: 'quiz',
      attemptId: quizAttemptId,
      items: [{ questionId: 301, strokes: huge }],
    });
    expect(res.statusCode).toBe(400);
  });

  it('整批总量上限 2MB（9 × 250KB）', async () => {
    const chunk = 'x'.repeat(250000);
    const items = Array.from({ length: 9 }, (_, i) => ({
      questionId: 400 + i,
      strokes: [{ kind: 'text', text: chunk, points: [{ x: 0, y: 0 }] }],
    }));
    const res = await postDrafts(studentCookie, { kind: 'quiz', attemptId: quizAttemptId, items });
    expect(res.statusCode).toBe(400);
  });
});

describe('草稿快照：随作答记录清理', () => {
  it('删除考试后，考试作答与草稿快照一起消失', async () => {
    const tempExam = json<{ id: number }>(
      await app.inject({
        method: 'POST',
        url: '/api/v1/exams',
        headers: { cookie: adminCookie },
        payload: { courseId, title: '临时考试', status: 'published' },
      }),
    ).id;
    const tempAttempt = await built.deps.exams.recordAttempt({
      examId: tempExam,
      userId: studentId,
      answers: [],
      score: 0,
      total: 0,
      passed: false,
      usedSeconds: 0,
    });
    expect(
      (
        await postDrafts(studentCookie, {
          kind: 'exam',
          attemptId: tempAttempt,
          items: [{ questionId: 1, strokes: [stroke(0, 0)] }],
        })
      ).statusCode,
    ).toBe(200);
    expect((await getDrafts(studentCookie, 'exam', tempAttempt)).statusCode).toBe(200);

    const del = await app.inject({
      method: 'DELETE',
      url: `/api/v1/exams/${tempExam}`,
      headers: { cookie: adminCookie },
    });
    expect(del.statusCode).toBe(200);
    expect((await getDrafts(studentCookie, 'exam', tempAttempt)).statusCode).toBe(404);
    const rows = built.deps.db.get<{ c: number }>(
      'SELECT COUNT(*) AS c FROM draft_snapshots WHERE kind = ? AND attempt_id = ?',
      ['exam', tempAttempt],
    );
    expect(Number(rows?.c ?? 0)).toBe(0);
  });

  it('删除课时后，刷题作答与草稿快照一起消失', async () => {
    const tempCourse = json<{ id: number }>(
      await app.inject({
        method: 'POST',
        url: '/api/v1/courses',
        headers: { cookie: adminCookie },
        payload: { name: '临时课程', published: true },
      }),
    ).id;
    const tempLesson = json<{ id: number }>(
      await app.inject({
        method: 'POST',
        url: '/api/v1/lessons',
        headers: { cookie: adminCookie },
        payload: { title: '临时课时', courseId: tempCourse, videoKind: 'url', videoPath: 'https://example.com/t.mp4' },
      }),
    ).id;
    const tempAttempt = await built.deps.attempts.create({
      userId: studentId,
      clientId: 'test',
      lessonId: tempLesson,
      answers: [],
      score: 0,
      total: 0,
    });
    expect(
      (
        await postDrafts(studentCookie, {
          kind: 'quiz',
          attemptId: tempAttempt,
          items: [{ questionId: 1, strokes: [stroke(0, 0)] }],
        })
      ).statusCode,
    ).toBe(200);

    const del = await app.inject({
      method: 'DELETE',
      url: `/api/v1/lessons/${tempLesson}`,
      headers: { cookie: adminCookie },
    });
    expect(del.statusCode).toBe(200);
    const rows = built.deps.db.get<{ c: number }>(
      'SELECT COUNT(*) AS c FROM draft_snapshots WHERE kind = ? AND attempt_id = ?',
      ['quiz', tempAttempt],
    );
    expect(Number(rows?.c ?? 0)).toBe(0);
  });
});
