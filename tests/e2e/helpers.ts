import { expect, type APIRequestContext, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * 共享工具：登录、通过 API 造数据（比 UI 点击稳定，UI 只负责验证关键路径）。
 */
export const ADMIN = { username: 'admin', password: 'admin123' };

export async function loginViaUi(page: Page, username = ADMIN.username, password = ADMIN.password): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('账号', { exact: true }).fill(username);
  await page.getByLabel('密码', { exact: true }).fill(password);
  // 登录页有"我已了解"协议勾选（对标学习通：不勾不能登录），测试也要勾
  const agree = page.locator('.login__agree input[type="checkbox"]');
  if ((await agree.count()) > 0) await agree.check();
  await page.getByRole('button', { name: /^登录$/ }).click();
  // 登录成功后离开登录页，并等主内容区渲染（顶栏与页面标题可能同名，不用 heading 断言）
  await expect(page).not.toHaveURL(/\/login/);
  await expect(page.locator('#mc-main')).toBeVisible();
}

/**
 * 用 API 直接造数据：返回创建结果，供 UI 断言使用。
 *
 * `options.suffix`：给课程/课时/题库/考试名加唯一后缀。
 * **为什么要它**：E2E 共用同一个库，多个 spec 都造名为「E2E 课程」的课程后，
 * 课程大厅里会出现多张同名卡片，主流程里 `locator('.course-card', { hasText: 'E2E 课程' })`
 * 会命中多个元素直接报 strict mode violation（这不是界面 bug，是测试互相污染）。
 * 需要多次造数据的 spec 应传唯一后缀（exam-compose 早就这么做了）。
 */
export async function seedViaApi(
  request: APIRequestContext,
  options?: { suffix?: string },
): Promise<{
  courseId: number;
  lessonId: number;
  bankId: number;
  questionIds: number[];
  examId: number;
  /** 实际使用的名字（带后缀）：断言请用它们，别用子串匹配 */
  courseName: string;
  lessonTitle: string;
  bankName: string;
  examTitle: string;
}> {
  const suffix = options?.suffix ?? '';
  const login = await request.post('/api/v1/auth/login', { data: ADMIN });
  expect(login.ok(), '管理员登录应成功').toBeTruthy();

  const course = await request.post('/api/v1/courses', {
    data: { name: `E2E 课程${suffix}`, description: '端到端测试课程', published: true },
  });
  expect(course.ok()).toBeTruthy();
  const courseId = ((await course.json()) as { id: number }).id;

  const lesson = await request.post('/api/v1/lessons', {
    data: {
      title: `E2E 课时${suffix}`,
      description: '用于端到端测试',
      videoKind: 'url',
      videoPath: 'https://example.com/e2e.mp4',
      courseId,
      groupName: '第一章',
    },
  });
  expect(lesson.ok()).toBeTruthy();
  const lessonId = ((await lesson.json()) as { id: number }).id;

  const bank = await request.post('/api/v1/banks', { data: { name: `E2E 题库${suffix}`, lessonId } });
  expect(bank.ok()).toBeTruthy();
  const bankId = ((await bank.json()) as { id: number }).id;

  const specs = [
    { type: 'single', stem: 'Java 中定义常量的关键字是？', options: ['const', 'final', 'static'], answer: 'B' },
    { type: 'multiple', stem: '属于基本类型的有？', options: ['int', 'String', 'boolean'], answer: 'AC' },
    { type: 'judge', stem: 'Java 是编译型语言。', answer: '对' },
    { type: 'fill', stem: '程序入口方法是 ___ 。', answer: 'main|Main' },
  ] as const;
  const questionIds: number[] = [];
  for (const spec of specs) {
    const res = await request.post(`/api/v1/banks/${bankId}/questions`, {
      data: { bankId, ...spec },
    });
    expect(res.ok(), `创建题目失败：${await res.text()}`).toBeTruthy();
    questionIds.push(((await res.json()) as { id: number }).id);
  }

  const exam = await request.post('/api/v1/exams', {
    data: {
      courseId,
      title: `E2E 考试${suffix}`,
      description: '限时 10 分钟',
      durationMinutes: 10,
      passScore: 60,
      status: 'published',
    },
  });
  expect(exam.ok()).toBeTruthy();
  const examId = ((await exam.json()) as { id: number }).id;
  const addQuestions = await request.post(`/api/v1/exams/${examId}/questions`, {
    data: { questionIds: questionIds.slice(0, 3) },
  });
  expect(addQuestions.ok()).toBeTruthy();

  return {
    courseId,
    lessonId,
    bankId,
    questionIds,
    examId,
    courseName: `E2E 课程${suffix}`,
    lessonTitle: `E2E 课时${suffix}`,
    bankName: `E2E 题库${suffix}`,
    examTitle: `E2E 考试${suffix}`,
  };
}

/**
 * 只造一道带配图的题：移动题图 E2E 用。
 * 图从仓库里的 logo.png 上传（真实走 /questions/:id/image → image_path → question__image），
 * 和老师后台上传配图的链路一致，不写假 DOM。
 */
export async function seedImageLesson(
  request: APIRequestContext,
  options?: { suffix?: string },
): Promise<{ lessonId: number; questionIds: number[]; bankId: number }> {
  const suffix = options?.suffix ?? '';
  const login = await request.post('/api/v1/auth/login', { data: ADMIN });
  expect(login.ok(), '管理员登录应成功').toBeTruthy();

  const course = await request.post('/api/v1/courses', {
    data: { name: `E2E 题图课程${suffix}`, description: '端到端测试配图题', published: true },
  });
  expect(course.ok()).toBeTruthy();
  const courseId = ((await course.json()) as { id: number }).id;

  const lesson = await request.post('/api/v1/lessons', {
    data: {
      title: `E2E 题图课时${suffix}`,
      description: '用于移动题图测试',
      videoKind: 'url',
      videoPath: 'https://example.com/e2e.mp4',
      courseId,
      groupName: '第一章',
    },
  });
  expect(lesson.ok()).toBeTruthy();
  const lessonId = ((await lesson.json()) as { id: number }).id;

  const bank = await request.post('/api/v1/banks', { data: { name: `E2E 题图题库${suffix}`, lessonId } });
  expect(bank.ok()).toBeTruthy();
  const bankId = ((await bank.json()) as { id: number }).id;

  const imageBuffer = fs.readFileSync(path.resolve(import.meta.dirname, '../../apps/web/public/logo.png'));
  const questionIds: number[] = [];
  for (const stem of ['如图，阴影部分的面积是？', '第二题：这块图形的周长是？']) {
    const question = await request.post(`/api/v1/banks/${bankId}/questions`, {
      data: { bankId, type: 'single', stem, options: ['12', '16', '20'], answer: 'B' },
    });
    expect(question.ok(), `创建配图题失败：${await question.text()}`).toBeTruthy();
    const questionId = ((await question.json()) as { id: number }).id;
    const image = await request.post(`/api/v1/questions/${questionId}/image`, {
      multipart: { file: { name: 'figure.png', mimeType: 'image/png', buffer: imageBuffer } },
    });
    expect(image.ok(), `上传配图失败：${await image.text()}`).toBeTruthy();
    questionIds.push(questionId);
  }

  return { lessonId, questionIds, bankId };
}

/**
 * 追加一道「题干里嵌图」的题：正文走 `![](...)`，渲染成 `.rich` 里的 `.rich-img`。
 * 移动题图的老 bug 就出在这类图上：`.rich { overflow-x: auto }` 会把 translate 出去的图裁掉。
 */
export async function seedRichImageQuestion(
  request: APIRequestContext,
  bankId: number,
  options?: { suffix?: string },
): Promise<{ questionId: number; mediaUrl: string }> {
  const suffix = options?.suffix ?? '';
  const imageBuffer = fs.readFileSync(path.resolve(import.meta.dirname, '../../apps/web/public/logo.png'));
  const media = await request.post('/api/v1/question-media', {
    multipart: { file: { name: 'stem.png', mimeType: 'image/png', buffer: imageBuffer } },
  });
  expect(media.ok(), `上传题干图失败：${await media.text()}`).toBeTruthy();
  const mediaUrl = ((await media.json()) as { url: string }).url;
  const question = await request.post(`/api/v1/banks/${bankId}/questions`, {
    data: {
      bankId,
      type: 'single',
      stem: `如图，阴影部分的面积是？${suffix}\n\n![](${mediaUrl})`,
      options: ['12', '16', '20'],
      answer: 'B',
    },
  });
  expect(question.ok(), `创建题干嵌图题失败：${await question.text()}`).toBeTruthy();
  const questionId = ((await question.json()) as { id: number }).id;
  return { questionId, mediaUrl };
}
