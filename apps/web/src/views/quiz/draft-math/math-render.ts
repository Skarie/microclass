/**
 * 数学画板一帧的合成：坐标网格 → 函数曲线 → 几何构造 → 选中高亮 → 拖拽预览。
 *
 * 屏幕渲染与 PNG 导出共用这一份场景：导出时把 view 固定成 1× 即可，
 * 于是「屏幕上看到的坐标系」与「导出图里的坐标系」永远一致。
 */

import type { DraftBox } from '../../../composables/draft-geometry';
import type { DraftView } from '../../../composables/draft-view';
import { drawAxes, drawGrid } from './math-axes';
import { drawCircle, drawPolygon, drawPreview } from './math-shapes';
import { createViewport, mathToScreen, pixelPerUnit, sampleFunction, type MathViewport } from './plotter';
import type { MathColors, MathScene } from './types';

/** 从 tokens.css 读颜色：传画布元素，深浅主题下一次重绘自动跟随 */
export function readMathColors(scope: Element | null): MathColors {
  const style = getComputedStyle(scope ?? document.documentElement);
  const read = (name: string): string => style.getPropertyValue(name).trim();
  return {
    grid: read('--mc-border-strong') || read('--mc-ink-black'),
    axis: read('--mc-ink-black'),
    label: read('--mc-ink-black'),
    halo: read('--mc-bg-elevated') || read('--mc-paper-bg'),
    shape: read('--mc-ink-blue'),
    select: read('--mc-primary'),
    functions: [
      read('--mc-chart-1'),
      read('--mc-chart-2'),
      read('--mc-chart-3'),
      read('--mc-chart-4'),
      read('--mc-chart-5'),
    ],
  };
}

function drawFunctions(ctx: CanvasRenderingContext2D, scene: MathScene, viewport: MathViewport): void {
  ctx.save();
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const fn of scene.functions) {
    if (!fn.visible || !fn.node) continue;
    ctx.strokeStyle = scene.colors.functions[fn.color] ?? scene.colors.axis;
    for (const segment of sampleFunction(fn.node, scene.params, viewport)) {
      ctx.beginPath();
      segment.forEach((point, i) => (i === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)));
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * 画一帧数学层。
 * `box` / `view` 与 v5 的缩放平移完全一致：屏幕坐标 = pan + zoom × (原点 + 单位 × 数学坐标)。
 */
export function drawMathBoard(ctx: CanvasRenderingContext2D, box: DraftBox, view: DraftView, scene: MathScene): void {
  const viewport = createViewport(box, view, scene.axes.scale);
  if (scene.axes.enabled) {
    drawGrid(ctx, viewport, scene.colors);
    drawAxes(ctx, viewport, scene.colors);
  }
  drawFunctions(ctx, scene, viewport);

  for (const stroke of scene.shapes) {
    const shape = stroke.math;
    if (!shape) continue;
    if (shape.kind === 'circle') drawCircle(ctx, shape, viewport, scene.colors);
    else drawPolygon(ctx, shape, viewport, scene.colors);
  }

  const selected = scene.selected?.math;
  if (selected) {
    ctx.save();
    ctx.strokeStyle = scene.colors.select;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    if (selected.kind === 'circle') {
      const center = mathToScreen(selected.center, viewport);
      ctx.arc(center.x, center.y, selected.radius * pixelPerUnit(viewport), 0, Math.PI * 2);
    } else {
      selected.vertices.forEach((point, i) => {
        const screen = mathToScreen(point, viewport);
        if (i === 0) ctx.moveTo(screen.x, screen.y);
        else ctx.lineTo(screen.x, screen.y);
      });
      ctx.closePath();
    }
    ctx.stroke();
    ctx.restore();
  }

  if (scene.preview) drawPreview(ctx, scene.preview, viewport, scene.colors.select, scene.colors.halo);
}
