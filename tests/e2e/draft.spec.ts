import { expect, test, type Locator, type Page } from '@playwright/test';
import { loginViaUi, seedViaApi } from './helpers';

/**
 * 草稿第三版：全屏批注层（无侧边抽屉、无模式切换）。
 *
 * 画布铺满可视区（顶栏下方 → 屏幕底部），题干、选项、答题卡都在墨迹下面；
 * 题干外的空白处也能写。用真实指针落笔，并从 canvas 像素判断"是否真的画上去了"。
 */
async function drag(page: Page, target: Locator, points: [number, number][]): Promise<void> {
  const box = await target.boundingBox();
  if (!box) throw new Error('画布不可见');
  const at = ([x, y]: [number, number]): { x: number; y: number } => ({
    x: box.x + box.width * x,
    y: box.y + box.height * y,
  });
  const first = points[0];
  if (!first) return;
  const start = at(first);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  for (const point of points.slice(1)) {
    const next = at(point);
    await page.mouse.move(next.x, next.y, { steps: 8 });
  }
  await page.mouse.up();
}

/** 画布上非透明像素数：用来确认"真的落笔了"，不是只改了 data 属性 */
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

test.describe('草稿 v3：全屏批注层', () => {
  test('练习页：题干外空白处落笔 → 选项与交卷禁用 → 退出恢复 → 刷新清空', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 批注 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    await page.goto(`/lessons/${seeded.lessonId}/quiz`);
    await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();

    // 入口仍贴着题号：同一行、水平距离不超过一个徽标宽度
    const toggle = page.getByRole('button', { name: '打开草稿' });
    const indexBox = await page.locator('#quiz-question .question__index').boundingBox();
    const toggleBox = await toggle.boundingBox();
    expect(toggleBox?.y ?? 0).toBeLessThan((indexBox?.y ?? 0) + 8);
    expect((toggleBox?.x ?? 0) - (indexBox?.x ?? 0)).toBeLessThan(120);

    await toggle.click();
    const overlay = page.locator('[data-draft-overlay]');
    const canvas = page.locator('[data-draft-canvas]');
    await expect(overlay).toBeVisible();
    await expect(page.getByText('批注中 · 退出后继续答题')).toBeVisible();
    // 入口胶囊变成「退出草稿」，但 locator 按旧文案会失效，用 class 断言状态
    await expect(page.locator('.draft-toggle')).toHaveAttribute('aria-label', '退出草稿');

    // 画布从顶栏下方铺到屏幕底部，整屏宽度
    const viewport = page.viewportSize();
    if (!viewport) throw new Error('拿不到视口尺寸');
    const box = await canvas.boundingBox();
    expect(box?.x ?? -1).toBeLessThan(1);
    expect(box?.y ?? 0).toBeGreaterThan(50);
    expect(box?.y ?? 0).toBeLessThan(60);
    expect(box?.width ?? 0).toBeGreaterThan(viewport.width - 2);
    expect(box?.height ?? 0).toBeGreaterThan(viewport.height - 60);
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeGreaterThan(viewport.height - 2);

    // 选项和交卷都禁用：批注期间不能答题
    await expect(page.locator('#quiz-question input[type="radio"]').first()).toBeDisabled();
    await expect(page.getByRole('button', { name: '交卷' })).toBeDisabled();

    // 题干外的空白处（题卡左缘之外）落笔
    const cardBox = await page.locator('#quiz-question').boundingBox();
    if (!cardBox) throw new Error('题卡不可见');
    const blankX = Math.max(24, cardBox.x / 2);
    expect(blankX).toBeLessThan(cardBox.x);
    const blankY = viewport.height * 0.55;
    await page.mouse.move(blankX - 24, blankY - 32);
    await page.mouse.down();
    await page.mouse.move(blankX, blankY, { steps: 6 });
    await page.mouse.move(blankX + 24, blankY + 32, { steps: 6 });
    await page.mouse.up();
    await expect(canvas).toHaveAttribute('data-strokes', '1');
    expect(await inkPixels(canvas)).toBeGreaterThan(20);

    // 题干上也能直接圈画
    await drag(page, canvas, [
      [0.44, 0.3],
      [0.58, 0.3],
    ]);
    await expect(canvas).toHaveAttribute('data-strokes', '2');

    // 退出：提示消失、选项和交卷恢复
    await page.getByRole('button', { name: '退出批注' }).click();
    await expect(overlay).toHaveCount(0);
    await expect(page.getByText('批注中 · 退出后继续答题')).toHaveCount(0);
    await expect(page.locator('#quiz-question input[type="radio"]').first()).toBeEnabled();
    await expect(page.getByRole('button', { name: '交卷' })).toBeEnabled();

    // 重新打开：同一题的笔画还在（每题独立，但本次会话内保留）
    await page.getByRole('button', { name: '打开草稿' }).click();
    await expect(page.locator('[data-draft-canvas]')).toHaveAttribute('data-strokes', '2');

    // 刷新即清空：不落地
    await page.reload();
    await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();
    await page.getByRole('button', { name: '打开草稿' }).click();
    await expect(page.locator('[data-draft-canvas]')).toHaveAttribute('data-strokes', '0');
  });

  test('考试页：批注 → Esc 退出 → 重开笔迹还在 → 刷新清空', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 批注考试 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    await page.goto(`/exams/${seeded.examId}/take`);
    await expect(page.getByText(/在线考试/).first()).toBeVisible();

    await page.getByRole('button', { name: '打开草稿' }).click();
    const overlay = page.locator('[data-draft-overlay]');
    const canvas = page.locator('[data-draft-canvas]');
    await expect(overlay).toBeVisible();
    await drag(page, canvas, [
      [0.5, 0.4],
      [0.6, 0.5],
    ]);
    await expect(canvas).toHaveAttribute('data-strokes', '1');

    await page.keyboard.press('Escape');
    await expect(overlay).toHaveCount(0);
    await expect(page.getByRole('button', { name: '打开草稿' })).toHaveAttribute('aria-pressed', 'false');

    await page.getByRole('button', { name: '打开草稿' }).click();
    await expect(page.locator('[data-draft-canvas]')).toHaveAttribute('data-strokes', '1');

    await page.reload();
    await expect(page.getByText(/在线考试/).first()).toBeVisible();
    await page.getByRole('button', { name: '打开草稿' }).click();
    await expect(page.locator('[data-draft-canvas]')).toHaveAttribute('data-strokes', '0');
  });

  test('移动端 390：入口与退出 ≥44px、工具条不溢出、空白处可落笔', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 批注移动 ${Date.now().toString(36)}` });
    await page.setViewportSize({ width: 390, height: 844 });
    await loginViaUi(page);
    await page.goto(`/lessons/${seeded.lessonId}/quiz`);
    await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();

    const toggle = page.getByRole('button', { name: '打开草稿' });
    const toggleBox = await toggle.boundingBox();
    expect(toggleBox?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(toggleBox?.height ?? 0).toBeGreaterThanOrEqual(44);

    await toggle.click();
    const overlay = page.locator('[data-draft-overlay]');
    const canvas = page.locator('[data-draft-canvas]');
    await expect(overlay).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(388);

    // 悬浮工具条：不能把 390 撑出横向滚动
    const bar = page.locator('[data-draft-toolbar]');
    await expect(bar).toBeVisible();
    const barBox = await bar.boundingBox();
    expect(barBox?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect((barBox?.x ?? 0) + (barBox?.width ?? 0)).toBeLessThanOrEqual(390);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);

    // 移动端没有 Esc：退出必须在手边且 ≥44px；绘图工具同样得够大
    const exit = bar.getByRole('button', { name: '退出批注' });
    const exitBox = await exit.boundingBox();
    expect(exitBox?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(exitBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    const penBox = await bar.getByRole('button', { name: '画笔' }).boundingBox();
    expect(penBox?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(penBox?.height ?? 0).toBeGreaterThanOrEqual(44);

    // 题干外空白处（题卡右缘之外）落笔
    const cardBox = await page.locator('#quiz-question').boundingBox();
    if (!cardBox) throw new Error('题卡不可见');
    const blankX = Math.min(386, cardBox.x + cardBox.width + 8);
    expect(blankX).toBeGreaterThan(cardBox.x + cardBox.width);
    const blankY = 844 * 0.5;
    await page.mouse.move(blankX, blankY - 30);
    await page.mouse.down();
    await page.mouse.move(blankX, blankY + 30, { steps: 6 });
    await page.mouse.up();
    await expect(canvas).toHaveAttribute('data-strokes', '1');

    // 退出后恢复答题
    await exit.click();
    await expect(overlay).toHaveCount(0);
    await expect(page.locator('#quiz-question input[type="radio"]').first()).toBeEnabled();
  });
});
