import { expect, test, type Locator, type Page } from '@playwright/test';
import { loginViaUi, seedViaApi } from './helpers';

/**
 * 草稿第三版补充：几何工具 / 白板 / 无障碍。
 * 全屏层的基础行为在 draft.spec.ts，这里只压工具、白板纸面与键盘/ARIA。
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

test.describe('草稿 v3：工具与白板', () => {
  test('几何工具：圆/直线/矩形真实落笔 → 撤销/重做 → 橡皮整条擦除 → 清空二次确认', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 工具 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    await page.goto(`/lessons/${seeded.lessonId}/quiz`);
    await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();

    await page.getByRole('button', { name: '打开草稿' }).click();
    const bar = page.locator('[data-draft-toolbar]');
    const canvas = page.locator('[data-draft-canvas]');
    await expect(canvas).toBeVisible();

    await bar.getByRole('button', { name: '圆' }).click();
    await drag(page, canvas, [
      [0.45, 0.45],
      [0.5, 0.45],
    ]);
    await expect(canvas).toHaveAttribute('data-strokes', '1');

    await bar.getByRole('button', { name: '直线' }).click();
    await drag(page, canvas, [
      [0.2, 0.25],
      [0.8, 0.25],
    ]);
    await expect(canvas).toHaveAttribute('data-strokes', '2');

    await bar.getByRole('button', { name: '矩形' }).click();
    await drag(page, canvas, [
      [0.3, 0.55],
      [0.7, 0.75],
    ]);
    await expect(canvas).toHaveAttribute('data-strokes', '3');

    // 撤销 / 重做共用同一条历史
    await bar.getByRole('button', { name: '撤销上一步' }).click();
    await expect(canvas).toHaveAttribute('data-strokes', '2');
    await bar.getByRole('button', { name: '重做上一步' }).click();
    await expect(canvas).toHaveAttribute('data-strokes', '3');
    await expect(bar.getByRole('button', { name: '重做上一步' })).toBeDisabled();

    // 橡皮整条擦除：沿直线横穿一遍，只删那条线
    await bar.getByRole('button', { name: '橡皮（整条擦除）' }).click();
    await drag(page, canvas, [
      [0.4, 0.25],
      [0.6, 0.25],
    ]);
    await expect(canvas).toHaveAttribute('data-strokes', '2');
    await bar.getByRole('button', { name: '画笔' }).click();

    // 清空要二次确认；清空后仍能撤销回来
    await bar.getByRole('button', { name: '清空草稿' }).click();
    await expect(bar.getByRole('button', { name: '确认清空草稿' })).toBeVisible();
    await bar.getByRole('button', { name: '确认清空草稿' }).click();
    await expect(canvas).toHaveAttribute('data-strokes', '0');
    await bar.getByRole('button', { name: '撤销上一步' }).click();
    // 撤销清空回到清空前：圆 + 矩形两条
    await expect(canvas).toHaveAttribute('data-strokes', '2');
  });

  test('白板：不透明白底仍全屏 → 画完切回透明层笔画不丢 → Esc 退出', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 白板 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    await page.goto(`/lessons/${seeded.lessonId}/quiz`);
    await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();

    await page.getByRole('button', { name: '打开草稿' }).click();
    const overlay = page.locator('[data-draft-overlay]');
    const canvas = page.locator('[data-draft-canvas]');
    await drag(page, canvas, [
      [0.3, 0.3],
      [0.45, 0.5],
    ]);
    await expect(canvas).toHaveAttribute('data-strokes', '1');
    expect(await overlay.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgba(0, 0, 0, 0)');

    const viewport = page.viewportSize();
    if (!viewport) throw new Error('拿不到视口尺寸');
    await page.locator('[data-draft-toolbar]').getByRole('button', { name: '全屏白板' }).click();
    await expect(overlay).toHaveAttribute('data-board', 'true');
    // 白板盖住顶栏，仍是整屏，且是不透明白纸
    const boardBox = await canvas.boundingBox();
    expect(boardBox?.y ?? 99).toBeLessThan(1);
    expect(boardBox?.height ?? 0).toBeGreaterThan(viewport.height - 2);
    expect(await overlay.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(255, 255, 255)');

    await drag(page, canvas, [
      [0.6, 0.4],
      [0.8, 0.6],
    ]);
    await expect(canvas).toHaveAttribute('data-strokes', '2');

    // 切回透明批注层：笔画一条不少，纸张消失
    await page.locator('[data-draft-toolbar]').getByRole('button', { name: '退出全屏白板' }).click();
    await expect(overlay).toHaveAttribute('data-board', 'false');
    expect(await overlay.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
    await expect(canvas).toHaveAttribute('data-strokes', '2');

    await page.keyboard.press('Escape');
    await expect(overlay).toHaveCount(0);
    await expect(page.getByRole('button', { name: '打开草稿' })).toBeFocused();
    await page.getByRole('button', { name: '打开草稿' }).click();
    await expect(page.locator('[data-draft-canvas]')).toHaveAttribute('data-strokes', '2');
  });

  test('无障碍：Esc 退出、焦点回收入口、工具 aria-pressed、画布 role=application', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 无障碍 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    await page.goto(`/lessons/${seeded.lessonId}/quiz`);
    await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();

    await page.getByRole('button', { name: '打开草稿' }).click();
    const bar = page.locator('[data-draft-toolbar]');
    await expect(page.getByRole('application', { name: /第 1 题全屏批注层/ })).toBeVisible();
    await expect(page.getByRole('img', { name: /第 1 题批注画布，共 0 笔/ })).toBeVisible();
    await expect(page.getByText('批注中 · 退出后继续答题')).toBeVisible();

    // 工具选中态靠 aria-pressed，不只靠颜色
    await expect(bar.getByRole('button', { name: '画笔' })).toHaveAttribute('aria-pressed', 'true');
    await expect(bar.getByRole('button', { name: '直线' })).toHaveAttribute('aria-pressed', 'false');
    await bar.getByRole('button', { name: '直线' }).click();
    await expect(bar.getByRole('button', { name: '画笔' })).toHaveAttribute('aria-pressed', 'false');
    await expect(bar.getByRole('button', { name: '直线' })).toHaveAttribute('aria-pressed', 'true');
    await bar.getByRole('button', { name: '红色墨迹' }).click();
    await expect(bar.getByRole('button', { name: '红色墨迹' })).toHaveAttribute('aria-pressed', 'true');

    // 顶栏不被画布覆盖：主题按钮仍可点，批注层不受影响
    const themeButton = page.getByRole('button', { name: /切换到(浅色|深色)主题/ });
    await themeButton.click();
    await expect(page.locator('[data-draft-overlay]')).toBeVisible();
    await expect(page.getByText('批注中 · 退出后继续答题')).toBeVisible();

    // Esc 退出，焦点回到入口胶囊
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-draft-overlay]')).toHaveCount(0);
    const toggle = page.getByRole('button', { name: '打开草稿' });
    await expect(toggle).toBeVisible();
    await expect(toggle).toBeFocused();
    await expect(page.locator('#quiz-question input[type="radio"]').first()).toBeEnabled();
  });
});
