import fs from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { loginViaUi, seedViaApi } from './helpers';

/**
 * 草稿 v6：数学画板（坐标系 / 函数图像 / 几何构造 / 导出含坐标系 / 390 抽屉）。
 * 基础批注行为在 draft.spec/v3/v4/v5，这里只压 v6 新增能力。
 */
async function enterMath(page: Page, lessonId: number): Promise<{ bar: Locator; canvas: Locator; panel: Locator }> {
  await page.goto(`/lessons/${lessonId}/quiz`);
  await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();
  await page.getByRole('button', { name: '打开草稿' }).click();
  const bar = page.locator('[data-draft-toolbar]');
  const canvas = page.locator('[data-draft-canvas]');
  await expect(canvas).toBeVisible();
  await bar.getByRole('button', { name: '数学画板' }).click();
  const panel = page.locator('[data-math-panel]');
  await expect(panel).toBeVisible();
  return { bar, canvas, panel };
}

async function clickAt(page: Page, target: Locator, xRatio: number, yRatio: number): Promise<void> {
  const box = await target.boundingBox();
  if (!box) throw new Error('画布不可见');
  await page.mouse.click(box.x + box.width * xRatio, box.y + box.height * yRatio);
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

async function countNonWhite(page: Page, file: string): Promise<number> {
  const base64 = fs.readFileSync(file).toString('base64');
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return -1;
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let nonWhite = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] < 250 || pixels[i + 1] < 250 || pixels[i + 2] < 250) nonWhite += 1;
    }
    return nonWhite;
  }, base64);
}

test.describe('草稿 v6：坐标系与函数', () => {
  test('开启坐标系出现网格/刻度；关掉后画布恢复透明', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 坐标 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    const { panel, canvas } = await enterMath(page, seeded.lessonId);

    await expect(canvas).toHaveAttribute('data-math-axes', 'false');
    await expect(canvas).toHaveAttribute('data-math-mode', 'math');
    expect(await inkPixels(canvas)).toBe(0);

    await panel.getByRole('button', { name: '坐标系', exact: true }).click();
    await expect(panel.getByRole('button', { name: '坐标系', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas).toHaveAttribute('data-math-axes', 'true');
    expect(await inkPixels(canvas)).toBeGreaterThan(1000);

    // 2× 网格密度：刻度数字间距随之变大
    await panel.getByRole('button', { name: '网格 2 倍' }).click();
    await expect(panel.getByRole('button', { name: '网格 2 倍' })).toHaveAttribute('aria-pressed', 'true');
    await expect(panel.getByRole('button', { name: '网格 1 倍' })).toHaveAttribute('aria-pressed', 'false');

    await panel.getByRole('button', { name: '坐标系', exact: true }).click();
    await expect(canvas).toHaveAttribute('data-math-axes', 'false');
    expect(await inkPixels(canvas)).toBe(0);
  });

  test('输入 y=x^2 出现曲线，隐藏/删除后消失；切回批注曲线仍在', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 曲线 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    const { bar, panel, canvas } = await enterMath(page, seeded.lessonId);
    await panel.getByRole('button', { name: '坐标系', exact: true }).click();
    const before = await inkPixels(canvas);

    await panel.getByRole('button', { name: '添加函数' }).click();
    const input = page.getByLabel('函数 1 表达式');
    await input.fill('x^2');
    await expect(canvas).toHaveAttribute('data-math-plotted', '1');
    const after = await inkPixels(canvas);
    // 曲线（2px 宽，横跨几百像素）明显增加墨迹，而不只是网格
    expect(after - before).toBeGreaterThan(300);

    // 切回自由批注：数学层仍要留在画布上，用户才能在图上演算
    await bar.getByRole('button', { name: '自由批注' }).click();
    await expect(canvas).toHaveAttribute('data-math-mode', 'annotate');
    await expect(canvas).toHaveAttribute('data-math-plotted', '1');
    expect(await inkPixels(canvas)).toBeGreaterThan(before);
    await bar.getByRole('button', { name: '数学画板' }).click();
    await expect(panel).toBeVisible();

    await panel.getByRole('button', { name: '隐藏函数 1' }).click();
    await expect(canvas).toHaveAttribute('data-math-plotted', '0');
    await panel.getByRole('button', { name: '显示函数 1' }).click();
    await expect(canvas).toHaveAttribute('data-math-plotted', '1');

    await panel.getByRole('button', { name: '删除函数 1' }).click();
    await expect(canvas).toHaveAttribute('data-math-plotted', '0');
    await expect(page.getByLabel('函数 1 表达式')).toHaveCount(0);
  });

  test('非法表达式给行内错误（aria-live），改对后错误消失', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 报错 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    const { panel, canvas } = await enterMath(page, seeded.lessonId);
    await panel.getByRole('button', { name: '添加函数' }).click();

    const input = page.getByLabel('函数 1 表达式');
    await input.fill('x^2+');
    const alert = page.getByRole('alert').filter({ hasText: '表达式不完整' });
    await expect(alert).toBeVisible();
    await expect(alert).toHaveAttribute('aria-live', 'polite');
    await expect(canvas).toHaveAttribute('data-math-plotted', '0');

    await input.fill('x^2+1');
    await expect(alert).toHaveCount(0);
    await expect(canvas).toHaveAttribute('data-math-plotted', '1');

    // 隐式乘法提示能照做修改
    await input.fill('2x');
    await expect(page.getByRole('alert').filter({ hasText: '缺少运算符' })).toBeVisible();
    await input.fill('2*x');
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
});

test.describe('草稿 v6：几何构造', () => {
  test('SSS 三角形：3/4/5 绘制并标注，撤销/重做走同一条栈；非法三边拒绝', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` SSS ${Date.now().toString(36)}` });
    await loginViaUi(page);
    const { panel, canvas } = await enterMath(page, seeded.lessonId);

    await panel.getByRole('button', { name: '三角形 SSS' }).click();
    await page.getByLabel('边 a').fill('1');
    await page.getByLabel('边 b').fill('1');
    await page.getByLabel('边 c').fill('3');
    await panel.getByRole('button', { name: '绘制三角形' }).click();
    await expect(page.getByRole('alert').filter({ hasText: '三角形不等式' })).toBeVisible();
    await expect(canvas).toHaveAttribute('data-math-shapes', '0');

    await page.getByLabel('边 a').fill('3');
    await page.getByLabel('边 b').fill('4');
    await page.getByLabel('边 c').fill('5');
    await panel.getByRole('button', { name: '绘制三角形' }).click();
    await expect(canvas).toHaveAttribute('data-math-shapes', '1');
    await expect(panel.getByText('三角形 · 3 / 4 / 5')).toBeVisible();
    await expect(canvas).toHaveAttribute('data-math-axes', 'true');

    await page.keyboard.press('Control+z');
    await expect(canvas).toHaveAttribute('data-math-shapes', '0');
    await page.keyboard.press('Control+Shift+z');
    await expect(canvas).toHaveAttribute('data-math-shapes', '1');

    // 选中后 Delete 删除，再撤销回来
    await clickAt(page, canvas, 0.5, 0.5);
    await page.keyboard.press('Delete');
    await expect(canvas).toHaveAttribute('data-math-shapes', '0');
    await page.keyboard.press('Control+z');
    await expect(canvas).toHaveAttribute('data-math-shapes', '1');
  });

  test('SAS 三角形：两边与夹角 → 第三边与内角标注', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` SAS ${Date.now().toString(36)}` });
    await loginViaUi(page);
    const { panel, canvas } = await enterMath(page, seeded.lessonId);

    await panel.getByRole('button', { name: '三角形 SAS' }).click();
    await page.getByLabel('边 b').fill('5');
    await page.getByLabel('边 c').fill('4');
    await page.getByLabel('夹角').fill('60');
    await panel.getByRole('button', { name: '绘制三角形' }).click();
    await expect(canvas).toHaveAttribute('data-math-shapes', '1');
    // a = √(25+16-40·cos60°) = √21 ≈ 4.58
    await expect(panel.getByText('三角形 · 4.58 / 5 / 4')).toBeVisible();

    await page.getByLabel('夹角').fill('180');
    await panel.getByRole('button', { name: '绘制三角形' }).click();
    await expect(page.getByRole('alert').filter({ hasText: '夹角必须在' })).toBeVisible();
    await expect(canvas).toHaveAttribute('data-math-shapes', '1');
  });

  test('圆：点圆心 → 输入半径，标注 r；像素单位按当前缩放换算', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 圆 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    const { panel, canvas } = await enterMath(page, seeded.lessonId);

    await panel.getByRole('button', { name: '圆', exact: true }).click();
    await expect(panel.getByRole('button', { name: '绘制圆' })).toBeDisabled();
    await clickAt(page, canvas, 0.3, 0.55);
    const radius = page.getByLabel('半径', { exact: true });
    await expect(radius).toBeFocused();
    await radius.fill('3');
    await panel.getByRole('button', { name: '绘制圆' }).click();
    await expect(canvas).toHaveAttribute('data-math-shapes', '1');
    await expect(panel.getByText('圆 · r = 3')).toBeVisible();

    // 再画一个像素单位的圆：120px ÷ 24px/单位 = 5
    await clickAt(page, canvas, 0.65, 0.55);
    await panel.getByRole('button', { name: '半径单位：像素' }).click();
    await radius.fill('120');
    await panel.getByRole('button', { name: '绘制圆' }).click();
    await expect(canvas).toHaveAttribute('data-math-shapes', '2');
    await expect(panel.getByText('圆 · r = 120px')).toBeVisible();
  });

  test('正多边形：边数 3–12 与外接圆半径，非法输入行内提示', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 多边形 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    const { panel, canvas } = await enterMath(page, seeded.lessonId);

    await panel.getByRole('button', { name: '正多边形' }).click();
    await page.getByLabel('边数').fill('13');
    await page.getByLabel('外接圆半径').fill('2');
    await panel.getByRole('button', { name: '绘制正多边形' }).click();
    await expect(page.getByRole('alert').filter({ hasText: '3 到 12' })).toBeVisible();
    await expect(canvas).toHaveAttribute('data-math-shapes', '0');

    await page.getByLabel('边数').fill('6');
    await panel.getByRole('button', { name: '绘制正多边形' }).click();
    await expect(canvas).toHaveAttribute('data-math-shapes', '1');
    await expect(panel.getByText('正6边形 · R = 2')).toBeVisible();
  });
});

test.describe('草稿 v6：导出与移动端', () => {
  test('导出可选是否包含坐标系：开启时网格/函数进 PNG，关闭只剩笔迹', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 导出 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    const { bar, panel, canvas } = await enterMath(page, seeded.lessonId);

    // 白底便于统计非白像素
    await bar.getByRole('button', { name: '全屏白板' }).click();
    await panel.getByRole('button', { name: '坐标系', exact: true }).click();
    await panel.getByRole('button', { name: '添加函数' }).click();
    await page.getByLabel('函数 1 表达式').fill('x^2');
    await expect(canvas).toHaveAttribute('data-math-plotted', '1');

    const include = panel.getByRole('button', { name: '导出含坐标系' });
    await expect(include).toHaveAttribute('aria-pressed', 'true');
    const withAxes = page.waitForEvent('download');
    await bar.getByRole('button', { name: '导出 PNG' }).click();
    const axesPng = await withAxes;
    const axesFile = await axesPng.path();
    expect(axesFile).toBeTruthy();
    const axesPixels = await countNonWhite(page, axesFile);
    expect(axesPixels).toBeGreaterThan(3000);

    await include.click();
    await expect(include).toHaveAttribute('aria-pressed', 'false');
    const withoutAxes = page.waitForEvent('download');
    await bar.getByRole('button', { name: '导出 PNG' }).click();
    const plainPng = await withoutAxes;
    const plainFile = await plainPng.path();
    expect(plainFile).toBeTruthy();
    const plainPixels = await countNonWhite(page, plainFile);
    expect(plainPixels).toBeLessThan(axesPixels / 10);
  });

  test('390 移动端：面板为底部抽屉、输入 ≥44px、不横向溢出', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 移动数学 ${Date.now().toString(36)}` });
    await page.setViewportSize({ width: 390, height: 844 });
    await loginViaUi(page);
    const { bar, panel, canvas } = await enterMath(page, seeded.lessonId);

    const panelBox = await panel.boundingBox();
    expect(panelBox?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect((panelBox?.x ?? 0) + (panelBox?.width ?? 0)).toBeLessThanOrEqual(390);
    expect(panelBox?.y ?? 0).toBeGreaterThan(300); // 底部抽屉，不和顶部工具条叠在一起
    expect((panelBox?.y ?? 0) + (panelBox?.height ?? 0)).toBeLessThanOrEqual(844);

    await panel.getByRole('button', { name: '添加函数' }).click();
    const fnInput = page.getByLabel('函数 1 表达式');
    expect((await fnInput.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    await fnInput.fill('x^2');
    await expect(canvas).toHaveAttribute('data-math-plotted', '1');

    await panel.getByRole('button', { name: '圆', exact: true }).click();
    const radius = page.getByLabel('半径', { exact: true });
    expect((await radius.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    const panelHeight = panelBox?.height ?? 0;
    expect(panelHeight).toBeLessThanOrEqual(844 * 0.59);

    await page.getByRole('button', { name: '收起数学面板' }).click();
    await expect(panel).toHaveCount(0);
    await expect(page.getByRole('button', { name: '展开数学面板' })).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
    const barBox = await bar.boundingBox();
    expect(barBox?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect((barBox?.x ?? 0) + (barBox?.width ?? 0)).toBeLessThanOrEqual(390);
  });
});
