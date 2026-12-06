import { expect, test, type Locator, type Page } from '@playwright/test';
import { loginViaUi, seedViaApi } from './helpers';

/**
 * 题目旁草稿：每题独立、刷新即清空、笔/橡皮/撤销/清空可用。
 * 画布用鼠标真实落笔（Pointer Events），不做 data 层造假。
 */
async function draw(page: Page, canvas: Locator, points: [number, number][]): Promise<void> {
  const box = await canvas.boundingBox();
  if (!box) throw new Error('草稿画板不可见');
  const at = (point: [number, number]): { x: number; y: number } => ({
    x: box.x + box.width * point[0],
    y: box.y + box.height * point[1],
  });
  const first = points[0];
  if (!first) return;
  const start = at(first);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  for (const point of points.slice(1)) {
    const next = at(point);
    await page.mouse.move(next.x, next.y, { steps: 6 });
  }
  await page.mouse.up();
}

test.describe('题目旁草稿', () => {
  test('练习页：每题独立 → 撤销/橡皮/清空 → 刷新清空', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 草稿 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    await page.goto(`/lessons/${seeded.lessonId}/quiz`);
    await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();

    const toggle = page.getByRole('button', { name: /^(打开|收起)草稿$/ });
    await toggle.click();
    const panel = page.getByRole('dialog', { name: '草稿' });
    const pad = page.locator('[data-strokes]');
    await expect(panel).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(320); // 等面板滑入结束再取画板坐标

    const canvas = panel.locator('canvas');
    await draw(page, canvas, [
      [0.3, 0.3],
      [0.55, 0.55],
    ]);
    await expect(pad).toHaveAttribute('data-strokes', '1');
    await draw(page, canvas, [
      [0.7, 0.3],
      [0.85, 0.7],
    ]);
    await expect(pad).toHaveAttribute('data-strokes', '2');

    // 窗口尺寸变化后按新尺寸重绘，笔画不丢
    const inkPixels = (): Promise<number> =>
      canvas.evaluate((el) => {
        const element = el as HTMLCanvasElement;
        const ctx = element.getContext('2d');
        if (!ctx) return 0;
        const data = ctx.getImageData(0, 0, element.width, element.height).data;
        let lit = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i] > 0) lit += 1;
        return lit;
      });
    expect(await inkPixels()).toBeGreaterThan(100);
    await page.setViewportSize({ width: 1100, height: 800 });
    await page.waitForTimeout(350);
    expect(await inkPixels()).toBeGreaterThan(100);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(350);
    await expect(pad).toHaveAttribute('data-strokes', '2');

    // 下一题是空画板；切回来两笔仍在
    await page.getByRole('button', { name: '下一题' }).click();
    await expect(pad).toHaveAttribute('data-strokes', '0');
    await page.getByRole('button', { name: '上一题' }).click();
    await expect(pad).toHaveAttribute('data-strokes', '2');

    // 撤销：最近 20 步
    await panel.getByRole('button', { name: '撤销上一步' }).click();
    await expect(pad).toHaveAttribute('data-strokes', '1');
    await panel.getByRole('button', { name: '撤销上一步' }).click();
    await expect(pad).toHaveAttribute('data-strokes', '0');
    await expect(panel.getByRole('button', { name: '撤销上一步' })).toBeDisabled();

    // 重新画两笔，用橡皮整条擦除（横穿第一笔）
    await draw(page, canvas, [
      [0.3, 0.3],
      [0.55, 0.55],
    ]);
    await draw(page, canvas, [
      [0.7, 0.3],
      [0.85, 0.7],
    ]);
    await expect(pad).toHaveAttribute('data-strokes', '2');
    await panel.getByRole('button', { name: '橡皮（整条擦除）' }).click();
    await draw(page, canvas, [
      [0.3, 0.5],
      [0.5, 0.3],
    ]);
    await expect(pad).toHaveAttribute('data-strokes', '1');
    await panel.getByRole('button', { name: '画笔' }).click();

    // 清空要二次确认；清空后仍能撤销回来
    await panel.getByRole('button', { name: '清空草稿' }).click();
    await expect(panel.getByRole('button', { name: '确认清空草稿' })).toBeVisible();
    await panel.getByRole('button', { name: '确认清空草稿' }).click();
    await expect(pad).toHaveAttribute('data-strokes', '0');
    await panel.getByRole('button', { name: '撤销上一步' }).click();
    await expect(pad).toHaveAttribute('data-strokes', '1');

    // 刷新即清空：不落地到 localStorage / 服务端
    await draw(page, canvas, [
      [0.2, 0.7],
      [0.4, 0.8],
    ]);
    await expect(pad).toHaveAttribute('data-strokes', '2');
    await page.reload();
    await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();
    await page.getByRole('button', { name: /^(打开|收起)草稿$/ }).click();
    await expect(page.locator('[data-strokes]')).toHaveAttribute('data-strokes', '0');
  });

  test('考试页：同一套画板；Esc 关闭后重新打开内容还在，刷新清空', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 草稿考试 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    await page.goto(`/exams/${seeded.examId}/take`);
    await expect(page.getByText(/在线考试/).first()).toBeVisible();

    const toggle = page.getByRole('button', { name: /^(打开|收起)草稿$/ });
    await toggle.click();
    const panel = page.getByRole('dialog', { name: '草稿' });
    const pad = page.locator('[data-strokes]');
    await expect(panel).toBeVisible();
    await page.waitForTimeout(320);
    await draw(page, panel.locator('canvas'), [
      [0.35, 0.35],
      [0.6, 0.6],
    ]);
    await expect(pad).toHaveAttribute('data-strokes', '1');

    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await toggle.click();
    await expect(pad).toHaveAttribute('data-strokes', '1');

    await page.reload();
    await expect(page.getByText(/在线考试/).first()).toBeVisible();
    await page.getByRole('button', { name: /^(打开|收起)草稿$/ }).click();
    await expect(page.locator('[data-strokes]')).toHaveAttribute('data-strokes', '0');
  });

  test('移动端 390：悬浮入口 ≥44px、抽屉约 55vh、无横向溢出', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 草稿移动 ${Date.now().toString(36)}` });
    await page.setViewportSize({ width: 390, height: 844 });
    await loginViaUi(page);
    await page.goto(`/lessons/${seeded.lessonId}/quiz`);
    await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();

    const toggle = page.getByRole('button', { name: '打开草稿' });
    await expect(toggle).toBeVisible();
    const toggleBox = await toggle.boundingBox();
    const barBox = await page.getByRole('navigation', { name: '答题操作' }).boundingBox();
    expect(toggleBox?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(toggleBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    // 悬浮按钮在底部操作条上方，不压住「下一题」
    expect((toggleBox?.y ?? 0) + (toggleBox?.height ?? 0)).toBeLessThanOrEqual((barBox?.y ?? 0) + 1);

    await toggle.click();
    const panel = page.getByRole('dialog', { name: '草稿' });
    await expect(panel).toBeVisible();
    const panelBox = await panel.boundingBox();
    expect(panelBox?.height ?? 0).toBeGreaterThan(420);
    expect(panelBox?.height ?? 0).toBeLessThan(500);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
  });
});
