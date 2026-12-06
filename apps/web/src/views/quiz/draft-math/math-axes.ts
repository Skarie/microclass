/**
 * 数学画板的坐标网格与坐标轴：网格线、x/y 轴、刻度、数字、原点标记。
 * 坐标全部走 plotter 的视口换算，缩放/平移/换档位后自动跟随。
 */

import { DRAFT_FONT_FAMILY } from '../../../composables/draft-render';
import type { MathColors } from './types';
import {
  chooseLabelStep,
  formatAxisNumber,
  pixelPerUnit,
  toScreenX,
  toScreenY,
  visibleRange,
  type MathViewport,
} from './plotter';

const FONT_SIZE = 12;
const HALO_WIDTH = 3;

/** 带描边的文字：先在底色上描一圈再填字，透明层铺在题目上也读得清 */
export function drawLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  halo: string,
  align: CanvasTextAlign = 'left',
  baseline: CanvasTextBaseline = 'middle',
): void {
  ctx.save();
  ctx.font = `${FONT_SIZE}px ${DRAFT_FONT_FAMILY}`;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.lineWidth = HALO_WIDTH;
  ctx.strokeStyle = halo;
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function drawGrid(ctx: CanvasRenderingContext2D, viewport: MathViewport, colors: MathColors): void {
  const range = visibleRange(viewport);
  const startX = Math.ceil(range.xMin);
  const endX = Math.floor(range.xMax);
  const startY = Math.ceil(range.yMin);
  const endY = Math.floor(range.yMax);
  if (endX - startX > 4000 || endY - startY > 4000) return;
  ctx.save();
  ctx.strokeStyle = colors.grid;
  ctx.globalAlpha = 0.2;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = startX; x <= endX; x += 1) {
    const at = Math.round(toScreenX(x, viewport)) + 0.5;
    ctx.moveTo(at, 0);
    ctx.lineTo(at, viewport.height);
  }
  for (let y = startY; y <= endY; y += 1) {
    const at = Math.round(toScreenY(y, viewport)) + 0.5;
    ctx.moveTo(0, at);
    ctx.lineTo(viewport.width, at);
  }
  ctx.stroke();
  ctx.restore();
}

function drawArrow(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number): void {
  const size = 6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - dx * size - dy * size * 0.55, y - dy * size + dx * size * 0.55);
  ctx.lineTo(x - dx * size + dy * size * 0.55, y - dy * size - dx * size * 0.55);
  ctx.closePath();
  ctx.fill();
}

/** 轴线、箭头、刻度与数字；轴不在画布内时把标签夹到边缘，平移到远处仍能读数 */
export function drawAxes(ctx: CanvasRenderingContext2D, viewport: MathViewport, colors: MathColors): void {
  const range = visibleRange(viewport);
  const step = chooseLabelStep(pixelPerUnit(viewport));
  const axisX = Math.max(0, Math.min(viewport.width, toScreenX(0, viewport)));
  const axisY = Math.max(0, Math.min(viewport.height, toScreenY(0, viewport)));
  const tick = 4;
  ctx.save();
  ctx.strokeStyle = colors.axis;
  ctx.fillStyle = colors.axis;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, axisY);
  ctx.lineTo(viewport.width, axisY);
  ctx.moveTo(axisX, 0);
  ctx.lineTo(axisX, viewport.height);
  ctx.stroke();
  drawArrow(ctx, viewport.width - 1, axisY, 1, 0);
  drawArrow(ctx, axisX, 1, 0, -1);

  const startX = Math.ceil(range.xMin / step) * step;
  for (let value = startX; value <= range.xMax; value += step) {
    if (Math.abs(value) < step / 1000) continue;
    const x = toScreenX(value, viewport);
    ctx.beginPath();
    ctx.moveTo(x, axisY - tick);
    ctx.lineTo(x, axisY + tick);
    ctx.stroke();
    drawLabel(ctx, formatAxisNumber(value, step), x, axisY + 14, colors.label, colors.halo, 'center');
  }
  const startY = Math.ceil(range.yMin / step) * step;
  for (let value = startY; value <= range.yMax; value += step) {
    if (Math.abs(value) < step / 1000) continue;
    const y = toScreenY(value, viewport);
    ctx.beginPath();
    ctx.moveTo(axisX - tick, y);
    ctx.lineTo(axisX + tick, y);
    ctx.stroke();
    drawLabel(ctx, formatAxisNumber(value, step), axisX - 8, y, colors.label, colors.halo, 'right');
  }
  ctx.beginPath();
  ctx.arc(axisX, axisY, 2.5, 0, Math.PI * 2);
  ctx.fill();
  drawLabel(ctx, 'O', axisX - 6, axisY + 14, colors.label, colors.halo, 'right');
  drawLabel(ctx, 'x', viewport.width - 10, axisY - 12, colors.label, colors.halo, 'right');
  drawLabel(ctx, 'y', axisX + 10, 12, colors.label, colors.halo, 'left');
  ctx.restore();
}
