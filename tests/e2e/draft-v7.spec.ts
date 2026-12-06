import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { loginViaUi, seedViaApi } from './helpers';

/**
 * 草稿 v7：交卷后把草稿存到服务端，结果页逐题「查看草稿」只读回看。
 *
 * 覆盖两条真实链路：
 * - 学生刷题：画草稿 → 交卷 → 服务端能读到快照 → 结果页弹窗里重绘出笔画；
 * - 学生考试 → 老师从成绩单打开学员答卷（?userId）→ 同样能看到「查看草稿」。
 */
async function registerStudent(page: Page, suffix: string): Promise<{ id: number; username: string }> {
  const username = `draft7_${suffix}`;
  const res = await page.request.post('/api/v1/auth/register', {
    data: { username, password: 'pass1234', displayName: '草稿学生' },
  });
  expect(res.ok(), `注册学员失败：${await res.text()}`).toBeTruthy();
  const body = (await res.json()) as { user: { id: number; username: string } };
  return { id: body.user.id, username: body.user.username };
}

async function drawStroke(page: Page, canvas: Locator): Promise<void> {
  const box = await canvas.boundingBox();
  if (!box) throw new Error('画布不可见');
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.35);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.42, box.y + box.height * 0.42, { steps: 8 });
  await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.48, { steps: 8 });
  await page.mouse.up();
}

function inkPixels(canvas: Locator): Promise<number> {
  return canvas.evaluate((el) => {
    const element = el as HTMLCanvasElement;
    const ctx = element.getContext('2d');
    if (!ctx) return 0;
    const data = ctx.getImageData(0, 0, element.width, element.height).data;
    let lit = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) lit += 1;
    return lit;
  });
}

async function unlockQuiz(page: Page, lessonId: number): Promise<void> {
  const progress = await page.request.post('/api/v1/progress', {
    data: { lessonId, position: 600, duration: 600, finished: true },
  });
  expect(progress.ok(), `上报观看进度失败：${await progress.text()}`).toBeTruthy();
}

async function snapshotItems(request: APIRequestContext, kind: string, attemptId: number): Promise<unknown[]> {
  const res = await request.get(`/api/v1/draft-snapshots?kind=${kind}&attemptId=${attemptId}`);
  expect(res.ok(), `读取草稿快照失败：${await res.text()}`).toBeTruthy();
  return ((await res.json()) as { items: unknown[] }).items;
}

test.describe('草稿 v7：交卷后草稿回看', () => {
  test('刷题：画草稿 → 交卷 → 服务端存快照 → 结果页查看草稿（笔画可见，Esc 关闭）', async ({ page, request }) => {
    const suffix = `刷题 ${Date.now().toString(36)}`;
    const seeded = await seedViaApi(request, { suffix });
    await registerStudent(page, `quiz_${Date.now().toString(36)}`);
    await unlockQuiz(page, seeded.lessonId);

    await page.goto(`/lessons/${seeded.lessonId}/quiz`);
    await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();
    await page.getByRole('button', { name: '打开草稿' }).click();
    const canvas = page.locator('[data-draft-canvas]');
    await expect(canvas).toBeVisible();
    await drawStroke(page, canvas);
    await expect(canvas).toHaveAttribute('data-strokes', '1');
    await page.getByRole('button', { name: '退出批注' }).click();
    await expect(page.locator('[data-draft-overlay]')).toHaveCount(0);

    // 至少答一题才能交卷；其余题未答会弹确认（点整张选项卡，原生 input 被字母标盖住）
    await page.locator('#quiz-question .opt').first().click();
    const submitted = page.waitForResponse(
      (res) => res.url().includes('/quiz/submit') && res.request().method() === 'POST',
    );
    await page.locator('.qhead__submit').click();
    await page.getByRole('dialog').getByRole('button', { name: '交卷', exact: true }).click();
    const attemptId = ((await (await submitted).json()) as { attemptId: number }).attemptId;

    // 服务端确实存了一份（不只是前端内存）
    const items = await snapshotItems(page.request, 'quiz', attemptId);
    expect(items.length).toBeGreaterThan(0);

    // 结果页：当前题下方出现「查看草稿」，弹窗画布真的重绘出笔画
    await expect(page.locator('.rhead__score-num')).toBeVisible();
    const open = page.getByRole('button', { name: /查看草稿/ });
    await expect(open).toBeVisible();
    await open.click();
    const dialog = page.getByRole('dialog', { name: /第 1 题草稿/ });
    await expect(dialog).toBeVisible();
    const preview = page.locator('.snapshot__canvas');
    await expect(preview).toBeVisible();
    expect(await inkPixels(preview)).toBeGreaterThan(30);

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });

  test('考试 + 老师视角：学生交卷后老师从学员答卷页也能查看草稿', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 考试 ${Date.now().toString(36)}` });
    const student = await registerStudent(page, `exam_${Date.now().toString(36)}`);

    await page.goto(`/exams/${seeded.examId}/take`);
    await expect(page.getByText(/在线考试/).first()).toBeVisible();
    await page.getByRole('button', { name: '打开草稿' }).click();
    const canvas = page.locator('[data-draft-canvas]');
    await expect(canvas).toBeVisible();
    await drawStroke(page, canvas);
    await expect(canvas).toHaveAttribute('data-strokes', '1');
    await page.getByRole('button', { name: '退出批注' }).click();

    await page.locator('#quiz-question .opt').first().click();
    const submitted = page.waitForResponse(
      (res) => /\/exams\/\d+\/submit/.test(res.url()) && res.request().method() === 'POST',
    );
    await page.locator('.qhead__submit').click();
    await page.getByRole('dialog').getByRole('button', { name: '交卷', exact: true }).click();
    const attemptId = ((await (await submitted).json()) as { attemptId: number }).attemptId;
    await expect(page).toHaveURL(new RegExp(`/exams/${seeded.examId}/result`));

    // 学生自己的结果页：每题下方有「查看草稿」
    const mine = page.getByRole('button', { name: /查看草稿/ }).first();
    await expect(mine).toBeVisible();
    await mine.click();
    expect(await inkPixels(page.locator('.snapshot__canvas'))).toBeGreaterThan(30);
    await page.keyboard.press('Escape');
    expect(await snapshotItems(page.request, 'exam', attemptId)).not.toHaveLength(0);

    // 换成老师/管理员：从成绩单进入学员答卷，草稿入口仍在且可回看
    await page.context().clearCookies();
    await loginViaUi(page);
    await page.goto(`/exams/${seeded.examId}/result?userId=${student.id}`);
    await expect(page.getByText(/正在查看/)).toBeVisible();
    const teacherOpen = page.getByRole('button', { name: /查看草稿/ }).first();
    await expect(teacherOpen).toBeVisible();
    await teacherOpen.click();
    const dialog = page.getByRole('dialog', { name: /草稿/ });
    await expect(dialog).toBeVisible();
    expect(await inkPixels(page.locator('.snapshot__canvas'))).toBeGreaterThan(30);
  });
});
