import fs from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { loginViaUi, seedImageLesson, seedRichImageQuestion, seedViaApi } from './helpers';

/**
 * 草稿 v5：文字标注 / 导出 PNG / 缩放平移 / 工具记忆 / 白板网格，
 * 外加「题干嵌图拖出题卡」的裁切修复。
 *
 * 全屏层基础行为在 draft.spec/v3/v4，这里只压 v5 新增能力与回归点。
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

async function clickAt(page: Page, target: Locator, point: [number, number]): Promise<void> {
  const box = await target.boundingBox();
  if (!box) throw new Error('画布不可见');
  await page.mouse.click(box.x + box.width * point[0], box.y + box.height * point[1]);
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

/** 在画布某个归一化位置取 5×5 邻域的最大 alpha：确认落笔真的落在该位置 */
function alphaAt(canvas: Locator, xRatio: number, yRatio: number): Promise<number> {
  return canvas.evaluate(
    (el, point) => {
      const element = el as HTMLCanvasElement;
      const ctx = element.getContext('2d');
      if (!ctx) return 0;
      const cx = Math.round(element.width * point.x);
      const cy = Math.round(element.height * point.y);
      const size = 5;
      const data = ctx.getImageData(Math.max(0, cx - 2), Math.max(0, cy - 2), size, size).data;
      let max = 0;
      for (let i = 3; i < data.length; i += 4) max = Math.max(max, data[i]);
      return max;
    },
    { x: xRatio, y: yRatio },
  );
}

async function enterQuiz(page: Page, lessonId: number): Promise<{ bar: Locator; canvas: Locator; overlay: Locator }> {
  await page.goto(`/lessons/${lessonId}/quiz`);
  await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();
  await page.getByRole('button', { name: '打开草稿' }).click();
  const bar = page.locator('[data-draft-toolbar]');
  const canvas = page.locator('[data-draft-canvas]');
  const overlay = page.locator('[data-draft-overlay]');
  await expect(canvas).toBeVisible();
  return { bar, canvas, overlay };
}

/** 把下载的 PNG 读回浏览器解码，统计非白像素（用于确认网格没被导出） */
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

test.describe('草稿 v5：文字标注', () => {
  test('点画布就地输入 → Enter 落字 → 撤销/重做 → 选中/删除 → Esc 逐层退出', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 文字 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    const { bar, canvas, overlay } = await enterQuiz(page, seeded.lessonId);

    await bar.getByRole('button', { name: '文字' }).click();
    await expect(bar.getByRole('button', { name: '文字' })).toHaveAttribute('aria-pressed', 'true');
    await expect(bar.getByRole('button', { name: '大字号（24 像素）' })).toBeVisible();
    await bar.getByRole('button', { name: '大字号（24 像素）' }).click();
    await expect(overlay).toHaveAttribute('data-font-size', '24');

    await clickAt(page, canvas, [0.32, 0.55]);
    const input = page.getByLabel('文字标注输入');
    await expect(input).toBeVisible();
    await expect(input).toHaveAttribute('aria-label', '文字标注输入');
    await input.fill('面积=24');
    await page.keyboard.press('Enter');

    await expect(canvas).toHaveAttribute('data-strokes', '1');
    await expect(canvas).toHaveAttribute('data-selected-text', 'true');
    expect(await inkPixels(canvas)).toBeGreaterThan(30);

    // 文字与笔画同一条撤销栈
    await page.keyboard.press('Control+z');
    await expect(canvas).toHaveAttribute('data-strokes', '0');
    await page.keyboard.press('Control+Shift+z');
    await expect(canvas).toHaveAttribute('data-strokes', '1');

    // 点中已有文字 → Delete 删除 → 撤销回来
    await clickAt(page, canvas, [0.32, 0.55]);
    await expect(canvas).toHaveAttribute('data-selected-text', 'true');
    await page.keyboard.press('Delete');
    await expect(canvas).toHaveAttribute('data-strokes', '0');
    await page.keyboard.press('Control+z');
    await expect(canvas).toHaveAttribute('data-strokes', '1');

    // Esc 优先级：先取消文字选中，再退出批注（画布还在）
    await clickAt(page, canvas, [0.32, 0.55]);
    await expect(canvas).toHaveAttribute('data-selected-text', 'true');
    await page.keyboard.press('Escape');
    await expect(overlay).toBeVisible();
    await expect(canvas).toHaveAttribute('data-selected-text', 'false');
    await page.keyboard.press('Escape');
    await expect(overlay).toHaveCount(0);
  });
});

test.describe('草稿 v5：导出 PNG', () => {
  test('导出触发下载：文件名 draft-<题号>.png、内容非空；白板 + 网格导出仍是白底无网格', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 导出 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    const { bar, canvas } = await enterQuiz(page, seeded.lessonId);

    // 没有墨迹时导出按钮禁用
    await expect(bar.getByRole('button', { name: '导出 PNG' })).toBeDisabled();
    await drag(page, canvas, [
      [0.3, 0.4],
      [0.5, 0.5],
    ]);
    await expect(canvas).toHaveAttribute('data-strokes', '1');

    const first = page.waitForEvent('download');
    await bar.getByRole('button', { name: '导出 PNG' }).click();
    const download = await first;
    expect(download.suggestedFilename()).toBe(`draft-${seeded.questionIds[0]}.png`);
    const file = await download.path();
    expect(file).toBeTruthy();
    expect(fs.statSync(file).size).toBeGreaterThan(1000);
    await expect(page.getByText(/移动端可长按图片保存/)).toBeVisible();

    // 白板 + 24px 网格：网格只画屏幕，不参与导出（导出图里非白像素应只剩这一笔）
    await bar.getByRole('button', { name: '全屏白板' }).click();
    await bar.getByRole('button', { name: '白板网格' }).click();
    await expect(canvas).toHaveAttribute('data-grid', 'true');
    const second = page.waitForEvent('download');
    await bar.getByRole('button', { name: '导出 PNG' }).click();
    const boardPng = await second;
    const boardFile = await boardPng.path();
    expect(boardFile).toBeTruthy();
    const nonWhite = await countNonWhite(page, boardFile);
    expect(nonWhite).toBeGreaterThan(0); // 笔画在
    const pixels = await page.evaluate(() => {
      const canvasEl = document.querySelector<HTMLCanvasElement>('[data-draft-canvas]');
      return canvasEl ? canvasEl.width * canvasEl.height : 0;
    });
    expect(nonWhite).toBeLessThan(pixels * 0.01); // 没有网格线（否则约 8%~12%）
  });
});

test.describe('草稿 v5：缩放与复位', () => {
  test('放大到 200% → 在指针处落笔 → 复位后笔迹落在逆变换位置', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 缩放 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    const { bar, canvas } = await enterQuiz(page, seeded.lessonId);

    await bar.getByRole('button', { name: '放大画布' }).click();
    await bar.getByRole('button', { name: '放大画布' }).click();
    await expect(canvas).toHaveAttribute('data-zoom', '200');
    await expect(bar.getByLabel('当前缩放 200%')).toBeVisible();

    // 200% 以画布中心为焦点：屏幕 25% 处的点对应归一化 37.5%
    await clickAt(page, canvas, [0.25, 0.5]);
    await expect(canvas).toHaveAttribute('data-strokes', '1');
    await bar.getByRole('button', { name: '复位缩放' }).click();
    await expect(canvas).toHaveAttribute('data-zoom', '100');
    await expect(bar.getByLabel('当前缩放 100%')).toBeVisible();

    expect(await alphaAt(canvas, 0.375, 0.5)).toBeGreaterThan(0);
    expect(await alphaAt(canvas, 0.25, 0.5)).toBe(0);
  });
});

test.describe('草稿 v5：白板网格', () => {
  test('白板下才有网格开关；开启出现 24px 方格，关闭恢复纯白', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 网格 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    const { bar, canvas } = await enterQuiz(page, seeded.lessonId);

    await expect(bar.getByRole('button', { name: '白板网格' })).toHaveCount(0);
    await bar.getByRole('button', { name: '全屏白板' }).click();
    const grid = bar.getByRole('button', { name: '白板网格' });
    await expect(grid).toBeVisible();
    await expect(grid).toHaveAttribute('aria-pressed', 'false');
    expect(await inkPixels(canvas)).toBe(0);

    await grid.click();
    await expect(canvas).toHaveAttribute('data-grid', 'true');
    await expect(grid).toHaveAttribute('aria-pressed', 'true');
    // 24px 处应出现网格线（取 22~26px 邻域，避开笔画区域）
    const lineAlpha = await canvas.evaluate((el) => {
      const element = el as HTMLCanvasElement;
      const ctx = element.getContext('2d');
      if (!ctx) return 0;
      const ratio = element.width / element.getBoundingClientRect().width;
      const data = ctx.getImageData(Math.round(22 * ratio), Math.round(100 * ratio), 5, 5).data;
      let max = 0;
      for (let i = 3; i < data.length; i += 4) max = Math.max(max, data[i]);
      return max;
    });
    expect(lineAlpha).toBeGreaterThan(0);

    await grid.click();
    await expect(canvas).toHaveAttribute('data-grid', 'false');
    await expect(grid).toHaveAttribute('aria-pressed', 'false');
    expect(await inkPixels(canvas)).toBe(0);
  });
});

test.describe('草稿 v5：工具记忆', () => {
  test('切题保留工具 / 笔宽 / 颜色 / 橡皮模式 / 字号；刷新回默认', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 记忆 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    const { bar, canvas, overlay } = await enterQuiz(page, seeded.lessonId);

    await bar.getByRole('button', { name: '画笔' }).click();
    await bar.getByRole('button', { name: '粗笔迹（6 像素）' }).click();
    await bar.getByRole('button', { name: '红色墨迹' }).click();
    await bar.getByRole('button', { name: '文字' }).click();
    await bar.getByRole('button', { name: '大字号（24 像素）' }).click();
    await bar.getByRole('button', { name: '橡皮' }).click();
    await bar.getByRole('button', { name: '局部擦' }).click();
    await expect(overlay).toHaveAttribute('data-width', 'thick');
    await expect(overlay).toHaveAttribute('data-ink', 'red');
    await expect(overlay).toHaveAttribute('data-font-size', '24');

    // 切到下一题：工具状态不重置
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: '下一题' }).click();
    await page.getByRole('button', { name: '打开草稿' }).click();
    const nextBar = page.locator('[data-draft-toolbar]');
    const nextOverlay = page.locator('[data-draft-overlay]');
    await expect(nextBar.getByRole('button', { name: '橡皮' })).toHaveAttribute('aria-pressed', 'true');
    await expect(nextBar.getByRole('button', { name: '局部擦' })).toHaveAttribute('aria-pressed', 'true');
    await expect(nextBar.getByRole('button', { name: '红色墨迹' })).toHaveAttribute('aria-pressed', 'true');
    await expect(nextOverlay).toHaveAttribute('data-width', 'thick');
    await nextBar.getByRole('button', { name: '画笔' }).click();
    await expect(nextBar.getByRole('button', { name: '粗笔迹（6 像素）' })).toHaveAttribute('aria-pressed', 'true');

    // 刷新即回默认：画笔 / 黑墨 / 中号 / 整笔擦
    await page.reload();
    await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();
    await page.getByRole('button', { name: '打开草稿' }).click();
    const freshBar = page.locator('[data-draft-toolbar]');
    await expect(freshBar.getByRole('button', { name: '画笔' })).toHaveAttribute('aria-pressed', 'true');
    await expect(freshBar.getByRole('button', { name: '中笔迹（4 像素）' })).toHaveAttribute('aria-pressed', 'true');
    await expect(freshBar.getByRole('button', { name: '墨黑墨迹' })).toHaveAttribute('aria-pressed', 'true');
    await freshBar.getByRole('button', { name: '橡皮' }).click();
    await expect(freshBar.getByRole('button', { name: '整笔擦' })).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas).toBeVisible();
  });
});

test.describe('草稿 v5：移动端 390', () => {
  test('8 个工具 ≥44、工具条不溢出、文字可录入、白板网格可开', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 移动 ${Date.now().toString(36)}` });
    await page.setViewportSize({ width: 390, height: 844 });
    await loginViaUi(page);
    const { bar, canvas } = await enterQuiz(page, seeded.lessonId);

    for (const label of ['画笔', '文字', '直线', '矩形', '圆', '曲线', '橡皮', '移动题图']) {
      const box = await bar.getByRole('button', { name: label }).boundingBox();
      expect(box?.width ?? 0, `${label}宽度`).toBeGreaterThanOrEqual(44);
      expect(box?.height ?? 0, `${label}高度`).toBeGreaterThanOrEqual(44);
    }
    const barBox = await bar.boundingBox();
    expect(barBox?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect((barBox?.x ?? 0) + (barBox?.width ?? 0)).toBeLessThanOrEqual(390);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);

    // 文字工具：点击画布下方空白处就地输入
    await bar.getByRole('button', { name: '文字' }).click();
    await clickAt(page, canvas, [0.3, 0.62]);
    const input = page.getByLabel('文字标注输入');
    await expect(input).toBeVisible();
    await input.fill('390');
    await page.keyboard.press('Enter');
    await expect(canvas).toHaveAttribute('data-strokes', '1');

    // 白板网格：390 下工具条仍不横向溢出
    await bar.getByRole('button', { name: '全屏白板' }).click();
    await bar.getByRole('button', { name: '白板网格' }).click();
    await expect(canvas).toHaveAttribute('data-grid', 'true');
    const narrow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(narrow).toBe(false);
  });
});

test.describe('草稿 v5：题干嵌图拖出题卡', () => {
  test('拖动时解除 .rich 裁切并提升 z-index；图可超出题卡左侧 100px，切题/刷新行为不变', async ({ page, request }) => {
    const seeded = await seedImageLesson(request, { suffix: ` 嵌图 ${Date.now().toString(36)}` });
    await seedRichImageQuestion(request, seeded.bankId, { suffix: '（嵌图）' });
    await loginViaUi(page);
    await page.goto(`/lessons/${seeded.lessonId}/quiz`);
    await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();
    // 题目可能随机排序：逐题翻到「题干里嵌图」的那一题（.rich-img），不假设固定题号
    for (let i = 0; i < 3; i += 1) {
      if ((await page.locator('#quiz-question .rich-img').count()) > 0) break;
      const next = page.getByRole('button', { name: '下一题' });
      if (await next.isDisabled()) break;
      await next.click();
    }
    const richImage = page.locator('#quiz-question .rich-img').first();
    await expect(richImage).toHaveCount(1);
    await expect(richImage).toBeVisible();
    await richImage.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.getByRole('button', { name: '打开草稿' }).click();
    const bar = page.locator('[data-draft-toolbar]');
    await bar.getByRole('button', { name: '移动题图' }).click();

    const card = await page.locator('#quiz-question').boundingBox();
    const imageBox = await richImage.boundingBox();
    if (!card || !imageBox) throw new Error('题卡或嵌图不可见');
    const start = { x: imageBox.x + imageBox.width / 2, y: imageBox.y + imageBox.height / 2 };
    // 目标：图左缘比题卡左边界再往左 120px（图在 .rich 里居中，先按实际位置算位移）
    const shiftX = -(imageBox.x - card.x + 120);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + shiftX, start.y + 20, { steps: 20 });
    await page.mouse.up();

    await expect(richImage).toHaveCSS('transform', /matrix\(1, 0, 0, 1, -\d{3}, 2\d\)/);
    const after = await richImage.boundingBox();
    expect(after?.x ?? 999).toBeLessThan(card.x - 100);
    expect(await richImage.evaluate((el) => getComputedStyle(el).position)).toBe('relative');
    expect(await richImage.evaluate((el) => getComputedStyle(el).zIndex)).toBe('30');
    expect(
      await page
        .locator('#quiz-question .rich')
        .first()
        .evaluate((el) => getComputedStyle(el).overflowX),
    ).toBe('visible');

    // 退出批注保留位置与层级
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-draft-overlay]')).toHaveCount(0);
    await expect(richImage).toHaveCSS('transform', /matrix\(1, 0, 0, 1, -\d{3}, 2\d\)/);
    expect(
      await page
        .locator('#quiz-question .rich')
        .first()
        .evaluate((el) => getComputedStyle(el).overflowX),
    ).toBe('visible');

    // 切题再切回：位置按题保留（随机题序下可能在第一题或最后一题，选可用的方向往返）
    const prev = page.getByRole('button', { name: '上一题' });
    const next = page.getByRole('button', { name: '下一题' });
    if (await prev.isEnabled()) {
      await prev.click();
      await next.click();
    } else {
      await next.click();
      await prev.click();
    }
    await expect(page.locator('#quiz-question .rich-img').first()).toHaveCSS(
      'transform',
      /matrix\(1, 0, 0, 1, -\d{3}, 2\d\)/,
    );

    // 刷新回原样：不落地（刷新后可能恢复到上次题号，逐题找嵌图题）
    await page.reload();
    await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();
    for (let i = 0; i < 3; i += 1) {
      if ((await page.locator('#quiz-question .rich-img').count()) > 0) break;
      const next = page.getByRole('button', { name: '下一题' });
      if (await next.isDisabled()) break;
      await next.click();
    }
    await expect(page.locator('#quiz-question .rich-img')).toHaveCount(1);
    const reset = page.locator('#quiz-question .rich-img').first();
    await page.waitForFunction(() => {
      const img = document.querySelector<HTMLImageElement>('#quiz-question .rich-img');
      return Boolean(img && img.complete && img.naturalWidth > 0);
    });
    await reset.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await expect(reset).toBeVisible();
    expect(await reset.evaluate((el) => getComputedStyle(el).transform)).toBe('none');
    expect(await reset.evaluate((el) => getComputedStyle(el).position)).toBe('static');
    expect(
      await page
        .locator('#quiz-question .rich')
        .first()
        .evaluate((el) => getComputedStyle(el).overflowX),
    ).toBe('auto');
  });
});
