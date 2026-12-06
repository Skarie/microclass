import { expect, test, type Locator, type Page } from '@playwright/test';
import { loginViaUi, seedViaApi } from './helpers';

/**
 * 草稿第二版：原题批注层、几何工具、撤销/重做、全屏白板。
 *
 * 用真实指针落笔（Pointer Events），不往 data 层塞假数据；
 * 画布尺寸/像素数也从 canvas 里读，这样"画上去了"才算过。
 */
async function drag(page: Page, target: Locator, points: [number, number][]): Promise<void> {
  const box = await target.boundingBox();
  if (!box) throw new Error('画板不可见');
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

/** 画布上非透明像素数：几何图形是描边，笔迹越"有内容"数字越大 */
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

test.describe('草稿 v2：在题目上写', () => {
  test('批注模式可选 → 圈画原题 → Esc 退出后能选选项 → 刷新清空', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 批注 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    await page.goto(`/lessons/${seeded.lessonId}/quiz`);
    await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();

    const toggle = page.getByRole('button', { name: /^(打开|收起)草稿$/ });
    // 入口贴着题号：同一行、且水平距离不超过一个徽标宽度
    const indexBox = await page.locator('#quiz-question .question__index').boundingBox();
    const toggleBox = await toggle.boundingBox();
    expect(toggleBox?.y ?? 0).toBeLessThan((indexBox?.y ?? 0) + 8);
    expect((toggleBox?.x ?? 0) - (indexBox?.x ?? 0)).toBeLessThan(120);

    await toggle.click();
    const pad = page.getByRole('dialog', { name: '草稿' });
    await expect(pad).toBeVisible();
    await page.waitForTimeout(320);

    // 切到「在题目上写」：题卡上出现透明墨迹层，题卡选项被禁用
    await pad.getByRole('button', { name: '在题目上写' }).click();
    const annotate = page.locator('[data-draft-surface="annotate"]');
    await expect(annotate).toBeVisible();
    await expect(page.getByText('批注模式：Esc 退出后答题')).toBeVisible();
    await expect(page.locator('#quiz-question input[type="radio"]').first()).toBeDisabled();

    const bar = page.locator('[data-draft-annotate-bar]');
    const canvas = annotate.locator('canvas');

    // 几何工具：圆 → 直线 → 矩形，每次都真的落在画布上
    await bar.getByRole('button', { name: '圆' }).click();
    await drag(page, canvas, [
      [0.45, 0.45],
      [0.65, 0.45],
    ]);
    await expect(annotate).toHaveAttribute('data-strokes', '1');
    expect(await inkPixels(canvas)).toBeGreaterThan(40);

    await bar.getByRole('button', { name: '直线' }).click();
    await drag(page, canvas, [
      [0.2, 0.2],
      [0.8, 0.2],
    ]);
    await expect(annotate).toHaveAttribute('data-strokes', '2');

    await bar.getByRole('button', { name: '矩形' }).click();
    await drag(page, canvas, [
      [0.3, 0.6],
      [0.7, 0.8],
    ]);
    await expect(annotate).toHaveAttribute('data-strokes', '3');

    // 撤销 / 重做与自由笔迹共用同一条历史
    await bar.getByRole('button', { name: '撤销上一步' }).click();
    await expect(annotate).toHaveAttribute('data-strokes', '2');
    await bar.getByRole('button', { name: '重做上一步' }).click();
    await expect(annotate).toHaveAttribute('data-strokes', '3');
    await expect(bar.getByRole('button', { name: '重做上一步' })).toBeDisabled();

    // 回到侧边草稿：同一份笔画还在（两种模式共享一份 Map）
    await bar.getByRole('button', { name: '侧边草稿' }).click();
    await expect(pad).toBeVisible();
    await expect(page.locator('[data-draft-surface="pad"]')).toHaveAttribute('data-strokes', '3');

    // Esc 退出批注 → 选项恢复可点
    await page.getByRole('button', { name: '在题目上写' }).click();
    await expect(annotate).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(annotate).toHaveCount(0);
    await expect(page.getByText('批注模式：Esc 退出后答题')).toHaveCount(0);
    const firstOption = page.locator('#quiz-question .opt').first();
    await expect(page.locator('#quiz-question input[type="radio"]').first()).toBeEnabled();
    await firstOption.click();
    await expect(page.locator('#quiz-question input[type="radio"]').first()).toBeChecked();

    // 刷新即清空：不落地
    await page.reload();
    await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();
    await page.getByRole('button', { name: /^(打开|收起)草稿$/ }).click();
    await expect(page.locator('[data-draft-surface="pad"]')).toHaveAttribute('data-strokes', '0');
  });

  test('白板：全屏画布 → 画完 Esc 回到原模式，笔画不丢', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 白板 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    await page.goto(`/lessons/${seeded.lessonId}/quiz`);
    await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();

    await page.getByRole('button', { name: /^(打开|收起)草稿$/ }).click();
    const pad = page.getByRole('dialog', { name: '草稿' });
    const padSurface = page.locator('[data-draft-surface="pad"]');
    await expect(padSurface).toBeVisible();
    await page.waitForTimeout(320);

    await drag(page, padSurface.locator('canvas'), [
      [0.25, 0.3],
      [0.4, 0.5],
    ]);
    await expect(padSurface).toHaveAttribute('data-strokes', '1');

    await pad.getByRole('button', { name: '全屏白板' }).click();
    const board = page.locator('[data-draft-board]');
    await expect(board).toBeVisible();
    const boardSurface = page.locator('[data-draft-surface="board"]');
    await expect(boardSurface).toBeVisible();
    // 题干作为参照留在白板顶部
    await expect(board.getByText('题干参照')).toBeVisible();
    await expect(boardSurface).toHaveAttribute('data-strokes', '1');

    // 白板铺满视口，且导航被盖住（画布高度接近整屏）
    const boardBox = await boardSurface.boundingBox();
    const viewport = page.viewportSize();
    expect(boardBox?.width ?? 0).toBeGreaterThan((viewport?.width ?? 0) * 0.9);
    expect(boardBox?.height ?? 0).toBeGreaterThan((viewport?.height ?? 0) * 0.5);

    await drag(page, boardSurface.locator('canvas'), [
      [0.6, 0.4],
      [0.85, 0.7],
    ]);
    await expect(boardSurface).toHaveAttribute('data-strokes', '2');

    await page.keyboard.press('Escape');
    await expect(board).toHaveCount(0);
    await expect(padSurface).toBeVisible();
    await expect(padSurface).toHaveAttribute('data-strokes', '2');
  });

  test('移动端 390：入口 ≥44px、批注条可见、白板不溢出', async ({ page, request }) => {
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
    const pad = page.getByRole('dialog', { name: '草稿' });
    await expect(pad).toBeVisible();
    await page.waitForTimeout(320);

    // 色块：移动端 32px，但热区补到 44（::after 外扩）
    const swatch = pad.getByRole('button', { name: '红色墨迹' });
    const swatchBox = await swatch.boundingBox();
    expect(swatchBox?.width ?? 0).toBe(32);
    expect(swatchBox?.height ?? 0).toBe(32);

    await pad.getByRole('button', { name: '在题目上写' }).click();
    const annotate = page.locator('[data-draft-surface="annotate"]');
    await expect(annotate).toBeVisible();
    const bar = page.locator('[data-draft-annotate-bar]');
    await expect(bar).toBeVisible();
    // 移动端没有 Esc：退出按钮必须在手边且够大
    const exit = bar.getByRole('button', { name: '退出批注并恢复答题' });
    const exitBox = await exit.boundingBox();
    expect(exitBox?.height ?? 0).toBeGreaterThanOrEqual(44);

    await bar.getByRole('button', { name: '全屏白板' }).click();
    const board = page.locator('[data-draft-surface="board"]');
    await expect(board).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);

    await page.keyboard.press('Escape');
    await expect(page.locator('[data-draft-board]')).toHaveCount(0);
    await expect(annotate).toBeVisible();
    await exit.click();
    await expect(annotate).toHaveCount(0);
    await expect(page.locator('#quiz-question input[type="radio"]').first()).toBeEnabled();
  });
});
