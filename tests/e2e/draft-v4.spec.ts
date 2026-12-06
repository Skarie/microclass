import { expect, test, type Locator, type Page } from '@playwright/test';
import { loginViaUi, seedImageLesson, seedViaApi } from './helpers';

/**
 * 草稿第四版：更粗的默认笔迹、笔宽三档、整笔/局部两种橡皮、曲线、移动题图、快捷键。
 * 全屏层基础行为在 draft.spec.ts，几何/白板/无障碍在 draft-v3.spec.ts，这里只压 v4 新增能力。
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

/** 画布上非透明像素数：确认笔宽/橡皮真的改变了像素，而不只是 data 属性 */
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

async function enterQuiz(page: Page, lessonId: number): Promise<{ bar: Locator; canvas: Locator }> {
  await page.goto(`/lessons/${lessonId}/quiz`);
  await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();
  await page.getByRole('button', { name: '打开草稿' }).click();
  const bar = page.locator('[data-draft-toolbar]');
  const canvas = page.locator('[data-draft-canvas]');
  await expect(canvas).toBeVisible();
  return { bar, canvas };
}

test.describe('草稿 v4：笔宽与快捷键', () => {
  test('笔宽三档：默认中 4px，细/中/粗像素密度递增；B/E/L/R/C/M 切工具', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 笔宽 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    const { bar, canvas } = await enterQuiz(page, seeded.lessonId);

    // 默认中号：按钮选中态可读，且不是只靠颜色
    const medium = bar.getByRole('button', { name: '中笔迹（4 像素）' });
    await expect(medium).toHaveAttribute('aria-pressed', 'true');

    /** 同一位置画同一笔，量像素后撤销 */
    async function measure(label: string): Promise<number> {
      await bar.getByRole('button', { name: `${label}笔迹` }).click();
      await drag(page, canvas, [
        [0.5, 0.2],
        [0.5, 0.32],
      ]);
      await expect(canvas).toHaveAttribute('data-strokes', '1');
      const pixels = await inkPixels(canvas);
      await page.keyboard.press('Control+z');
      await expect(canvas).toHaveAttribute('data-strokes', '0');
      return pixels;
    }

    const thin = await measure('细');
    const normal = await measure('中');
    const thick = await measure('粗');
    expect(thin).toBeGreaterThan(20);
    expect(normal).toBeGreaterThan(thin * 1.4);
    expect(thick).toBeGreaterThan(normal * 1.2);

    // 快捷键切工具：aria-pressed 同步，不靠颜色单独表达
    const expectTool = async (key: string, label: string): Promise<void> => {
      await page.keyboard.press(key);
      await expect(bar.getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'true');
    };
    await expectTool('b', '画笔');
    await expectTool('e', '橡皮');
    await expect(bar.getByRole('button', { name: '整笔擦' })).toBeVisible();
    await expectTool('m', '移动题图');
    await expectTool('l', '直线');
    await expectTool('r', '矩形');
    await expectTool('c', '圆');

    // Ctrl 快捷键在批注层内生效：撤销 / 重做
    await page.keyboard.press('b');
    await drag(page, canvas, [
      [0.2, 0.6],
      [0.5, 0.6],
    ]);
    await expect(canvas).toHaveAttribute('data-strokes', '1');
    await page.keyboard.press('Control+z');
    await expect(canvas).toHaveAttribute('data-strokes', '0');
    await page.keyboard.press('Control+Shift+z');
    await expect(canvas).toHaveAttribute('data-strokes', '1');
  });
});

test.describe('草稿 v4：曲线工具', () => {
  test('点锚点 → 实时提示 → Enter 落笔 → 双击结束 → Esc 取消当前曲线', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 曲线 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    const { bar, canvas } = await enterQuiz(page, seeded.lessonId);

    await bar.getByRole('button', { name: '曲线' }).click();
    await clickAt(page, canvas, [0.35, 0.3]);
    await clickAt(page, canvas, [0.5, 0.42]);
    await expect(bar.getByRole('button', { name: '完成曲线' })).toBeVisible();
    await expect(bar.getByRole('status')).toContainText('2 个点');
    await clickAt(page, canvas, [0.65, 0.3]);
    await expect(bar.getByRole('status')).toContainText('3 个点');

    await page.keyboard.press('Enter');
    await expect(canvas).toHaveAttribute('data-strokes', '1');
    await expect(bar.getByRole('button', { name: '完成曲线' })).toHaveCount(0);
    expect(await inkPixels(canvas)).toBeGreaterThan(60);

    // 双击结束：三次单击 + 第四次双击（第二下 detail=2 收口）
    await clickAt(page, canvas, [0.3, 0.6]);
    await clickAt(page, canvas, [0.45, 0.72]);
    await clickAt(page, canvas, [0.6, 0.6]);
    const box = await canvas.boundingBox();
    if (!box) throw new Error('画布不可见');
    await page.mouse.dblclick(box.x + box.width * 0.72, box.y + box.height * 0.48);
    await expect(canvas).toHaveAttribute('data-strokes', '2');
    await expect(bar.getByRole('button', { name: '完成曲线' })).toHaveCount(0);

    // Esc 先取消未完成曲线，再按一次才退出批注
    await bar.getByRole('button', { name: '曲线' }).click();
    await clickAt(page, canvas, [0.3, 0.2]);
    await clickAt(page, canvas, [0.4, 0.25]);
    await expect(bar.getByRole('status')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-draft-overlay]')).toBeVisible();
    await expect(bar.getByRole('status')).toHaveCount(0);
    await expect(canvas).toHaveAttribute('data-strokes', '2');
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-draft-overlay]')).toHaveCount(0);
  });
});

test.describe('草稿 v4：橡皮两种模式', () => {
  test('整笔擦删整条；局部擦只扣像素且进撤销/重做', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 橡皮 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    const { bar, canvas } = await enterQuiz(page, seeded.lessonId);

    // 三条横线
    for (const y of [0.2, 0.35, 0.5]) {
      await drag(page, canvas, [
        [0.3, y],
        [0.6, y],
      ]);
    }
    await expect(canvas).toHaveAttribute('data-strokes', '3');

    await bar.getByRole('button', { name: '橡皮' }).click();
    await expect(bar.getByRole('button', { name: '整笔擦' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-draft-overlay]')).toHaveAttribute('data-erase-mode', 'stroke');
    await drag(page, canvas, [
      [0.4, 0.35],
      [0.5, 0.35],
    ]);
    await expect(canvas).toHaveAttribute('data-strokes', '2');

    const beforePixelErase = await inkPixels(canvas);
    await bar.getByRole('button', { name: '局部擦' }).click();
    await expect(bar.getByRole('button', { name: '局部擦' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-draft-overlay]')).toHaveAttribute('data-erase-mode', 'pixel');
    // 横穿第一条线中段：只擦掉一小段像素，不新增/删除普通笔画
    await drag(page, canvas, [
      [0.45, 0.2],
      [0.5, 0.2],
    ]);
    await expect(canvas).toHaveAttribute('data-strokes', '3');
    const afterPixelErase = await inkPixels(canvas);
    expect(afterPixelErase).toBeLessThan(beforePixelErase);
    expect(afterPixelErase).toBeGreaterThan(beforePixelErase * 0.5);

    // 擦除轨迹也进同一条历史
    await page.keyboard.press('Control+z');
    await expect(canvas).toHaveAttribute('data-strokes', '2');
    await page.keyboard.press('Control+Shift+z');
    await expect(canvas).toHaveAttribute('data-strokes', '3');
  });
});

test.describe('草稿 v4：移动题图', () => {
  test('拖动平移、放大缩小 ±20%、切题恢复、退出保留、刷新回原样', async ({ page, request }) => {
    const seeded = await seedImageLesson(request, { suffix: ` 题图 ${Date.now().toString(36)}` });
    await loginViaUi(page);
    const { bar, canvas } = await enterQuiz(page, seeded.lessonId);

    const image = page.locator('#quiz-question img.question__image');
    await expect(image).toBeVisible();
    await image.evaluate((el) => el.scrollIntoView({ block: 'center' }));

    await bar.getByRole('button', { name: '移动题图' }).click();
    await expect(bar.getByRole('button', { name: '移动题图' })).toHaveAttribute('aria-pressed', 'true');
    // 不先点图也能操作：进移动题图自动选中第一张，缩放条直接出现（键盘/触屏替代路径）
    const panel = page.locator('[data-draft-image-panel]');
    await expect(panel).toBeVisible();
    await expect(panel).toContainText('100%');
    // 画布还在（没有整层 pointer-events:none），拖图是命中转发
    await expect(canvas).toBeVisible();

    const box = await image.boundingBox();
    if (!box) throw new Error('题图不可见');
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.mouse.move(center.x, center.y);
    await page.mouse.down();
    await page.mouse.move(center.x + 60, center.y + 40, { steps: 8 });
    await page.mouse.up();

    await expect(panel).toBeVisible();
    await expect(panel).toContainText('100%');
    await expect(image).toHaveCSS('transform', /matrix\(1, 0, 0, 1, 60, 40\)/);
    await panel.getByRole('button', { name: '放大题目配图' }).click();
    await expect(panel).toContainText('120%');
    await expect(image).toHaveCSS('transform', /matrix\(1\.2, 0, 0, 1\.2, 60, 40\)/);
    await panel.getByRole('button', { name: '缩小题目配图' }).click();
    await expect(panel).toContainText('100%');

    // 再拖一次：在当前位移上继续累加
    const moved = await image.boundingBox();
    if (!moved) throw new Error('题图不可见');
    await page.mouse.move(moved.x + moved.width / 2, moved.y + moved.height / 2);
    await page.mouse.down();
    await page.mouse.move(moved.x + moved.width / 2 - 20, moved.y + moved.height / 2 + 10, { steps: 6 });
    await page.mouse.up();
    await expect(image).toHaveCSS('transform', /matrix\(1, 0, 0, 1, 40, 50\)/);

    // 退出批注：图片变换保留（用户可能想保留调整后的图继续答题）
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-draft-overlay]')).toHaveCount(0);
    await expect(panel).toHaveCount(0);
    await expect(image).toHaveCSS('transform', /matrix\(1, 0, 0, 1, 40, 50\)/);

    // 切到第二题：该题的图没有继承第一题的位移（按题隔离）
    await page.getByRole('button', { name: '下一题' }).click();
    const second = page.locator('#quiz-question img.question__image');
    await expect(second).toBeVisible();
    await expect(second).toHaveCSS('transform', 'none');

    // 第二题自己的批注：拖动只记在第二题
    await page.getByRole('button', { name: '打开草稿' }).click();
    await page.locator('[data-draft-toolbar]').getByRole('button', { name: '移动题图' }).click();
    const secondBox = await second.boundingBox();
    if (!secondBox) throw new Error('第二题题图不可见');
    const secondCenter = { x: secondBox.x + secondBox.width / 2, y: secondBox.y + secondBox.height / 2 };
    await page.mouse.move(secondCenter.x, secondCenter.y);
    await page.mouse.down();
    await page.mouse.move(secondCenter.x + 30, secondCenter.y + 20, { steps: 6 });
    await page.mouse.up();
    await expect(second).toHaveCSS('transform', /matrix\(1, 0, 0, 1, 30, 20\)/);
    // 非拖拽路径：方向键微调 8px，Shift+方向键 32px
    await page.keyboard.press('ArrowRight');
    await expect(second).toHaveCSS('transform', /matrix\(1, 0, 0, 1, 38, 20\)/);
    await page.keyboard.press('Shift+ArrowDown');
    await expect(second).toHaveCSS('transform', /matrix\(1, 0, 0, 1, 38, 52\)/);
    await page.keyboard.press('Escape');

    // 切回第一题恢复它自己的位移；再切到第二题仍是第二题的
    await page.getByRole('button', { name: '上一题' }).click();
    await expect(page.locator('#quiz-question img.question__image')).toHaveCSS(
      'transform',
      /matrix\(1, 0, 0, 1, 40, 50\)/,
    );
    await page.getByRole('button', { name: '下一题' }).click();
    await expect(page.locator('#quiz-question img.question__image')).toHaveCSS(
      'transform',
      /matrix\(1, 0, 0, 1, 38, 52\)/,
    );

    // 刷新即回原样（纯内存，不落地）
    await page.reload();
    await expect(page.getByRole('heading', { name: /课后练习/ })).toBeVisible();
    const reloaded = page.locator('#quiz-question img.question__image');
    await expect(reloaded).toBeVisible();
    await expect(reloaded).toHaveCSS('transform', 'none');
  });
});

test.describe('草稿 v4：移动端 390', () => {
  test('7 个工具与笔宽 ≥44、工具条不溢出、曲线用「完成」按钮收口', async ({ page, request }) => {
    const seeded = await seedViaApi(request, { suffix: ` 笔宽移动 ${Date.now().toString(36)}` });
    await page.setViewportSize({ width: 390, height: 844 });
    await loginViaUi(page);
    const { bar, canvas } = await enterQuiz(page, seeded.lessonId);

    for (const label of ['画笔', '直线', '矩形', '圆', '曲线', '橡皮', '移动题图']) {
      const target = bar.getByRole('button', { name: label });
      const box = await target.boundingBox();
      expect(box?.width ?? 0, `${label}宽度`).toBeGreaterThanOrEqual(44);
      expect(box?.height ?? 0, `${label}高度`).toBeGreaterThanOrEqual(44);
    }
    for (const label of ['细笔迹（2 像素）', '中笔迹（4 像素）', '粗笔迹（6 像素）']) {
      const box = await bar.getByRole('button', { name: label }).boundingBox();
      expect(box?.height ?? 0, `${label}高度`).toBeGreaterThanOrEqual(44);
    }

    const barBox = await bar.boundingBox();
    expect(barBox?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect((barBox?.x ?? 0) + (barBox?.width ?? 0)).toBeLessThanOrEqual(390);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);

    // 移动端没有 Enter：点两个锚点后用「完成」按钮落笔
    await bar.getByRole('button', { name: '曲线' }).click();
    await clickAt(page, canvas, [0.3, 0.35]);
    await clickAt(page, canvas, [0.6, 0.5]);
    await bar.getByRole('button', { name: '完成曲线' }).click();
    await expect(canvas).toHaveAttribute('data-strokes', '1');
    await expect(bar.getByRole('button', { name: '完成曲线' })).toHaveCount(0);
  });
});
