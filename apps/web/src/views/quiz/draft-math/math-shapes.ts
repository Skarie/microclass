/**
 * 几何构造的 canvas 绘制：圆（含半径标注）、三角形（边长/角度标注）、正多边形。
 * 标注文字统一走 drawLabel 的描边样式，压在网格线上也能读。
 */

import type { DraftStroke } from '../../../composables/use-quiz-draft';
import { formatAngle, formatLength, type MathPoint, type MathShape } from './geometry';
import { drawLabel } from './math-axes';
import { circleAnchor, edgeLabelPoint, mathToScreen, pixelPerUnit, type MathViewport } from './plotter';
import type { CirclePreview, MathColors } from './types';

function shapeOf(stroke: DraftStroke): MathShape | null {
  return stroke.math ?? null;
}

export function drawCircle(
  ctx: CanvasRenderingContext2D,
  shape: MathShape,
  viewport: MathViewport,
  colors: MathColors,
): void {
  const center = mathToScreen(shape.center, viewport);
  const radius = Math.max(0.5, shape.radius * pixelPerUnit(viewport));
  const anchor = mathToScreen(circleAnchor(shape), viewport);
  ctx.save();
  ctx.strokeStyle = colors.shape;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(center.x, center.y);
  ctx.lineTo(anchor.x, anchor.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(center.x, center.y, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = colors.shape;
  ctx.fill();
  const value = shape.radiusValue ?? shape.radius;
  const unit = shape.radiusUnit === 'px' ? 'px' : '';
  drawLabel(ctx, `r = ${formatLength(value)}${unit}`, anchor.x + 6, anchor.y - 8, colors.shape, colors.halo);
  ctx.restore();
}

/** 三角形/正多边形：描边 + 顶点 + 边长/角度/名称标注 */
export function drawPolygon(
  ctx: CanvasRenderingContext2D,
  shape: MathShape,
  viewport: MathViewport,
  colors: MathColors,
): void {
  if (shape.vertices.length < 2) return;
  ctx.save();
  ctx.strokeStyle = colors.shape;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  shape.vertices.forEach((point, i) => {
    const screen = mathToScreen(point, viewport);
    if (i === 0) ctx.moveTo(screen.x, screen.y);
    else ctx.lineTo(screen.x, screen.y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = colors.shape;
  for (const point of shape.vertices) {
    const screen = mathToScreen(point, viewport);
    ctx.fillRect(screen.x - 2, screen.y - 2, 4, 4);
  }
  const center = mathToScreen(shape.center, viewport);
  const offset = 14 / pixelPerUnit(viewport);
  if (shape.kind === 'triangle' && shape.sides) {
    const [a, b, c] = shape.vertices;
    if (a && b && c) {
      const named: [string, MathPoint, MathPoint][] = [
        [`a = ${formatLength(shape.sides.a)}`, b, c],
        [`b = ${formatLength(shape.sides.b)}`, c, a],
        [`c = ${formatLength(shape.sides.c)}`, a, b],
      ];
      for (const [text, from, to] of named) {
        const at = mathToScreen(edgeLabelPoint(from, to, shape.center, offset), viewport);
        drawLabel(ctx, text, at.x, at.y, colors.shape, colors.halo, 'center');
      }
    }
    if (shape.showAngles && shape.angles) {
      const angles: [string, MathPoint][] = [
        [formatAngle(shape.angles.A), shape.vertices[0] ?? shape.center],
        [formatAngle(shape.angles.B), shape.vertices[1] ?? shape.center],
        [formatAngle(shape.angles.C), shape.vertices[2] ?? shape.center],
      ];
      for (const [text, vertex] of angles) {
        const at = mathToScreen(vertex, viewport);
        drawLabel(ctx, text, at.x + 10, at.y + 10, colors.shape, colors.halo);
      }
    }
  } else if (shape.kind === 'polygon' && shape.sidesCount) {
    drawLabel(
      ctx,
      `正${shape.sidesCount}边形 · R = ${formatLength(shape.radius)}`,
      center.x,
      center.y + 20,
      colors.shape,
      colors.halo,
      'center',
    );
  }
  ctx.restore();
}

/** 拖拽定半径时的预览圆：虚线 + 实时半径，松手才真正入库 */
export function drawPreview(
  ctx: CanvasRenderingContext2D,
  preview: CirclePreview,
  viewport: MathViewport,
  color: string,
  halo: string,
): void {
  const center = mathToScreen(preview.center, viewport);
  const radius = Math.max(0.5, preview.radius * pixelPerUnit(viewport));
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(center.x, center.y, 3, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  drawLabel(ctx, `r = ${formatLength(radius / pixelPerUnit(viewport))}`, center.x + 10, center.y - 10, color, halo);
  ctx.restore();
}

/** 遍历已入库笔画里的几何对象：渲染层与面板计数共用这一个过滤 */
export function mathShapesOf(strokes: DraftStroke[]): DraftStroke[] {
  return strokes.filter((stroke) => shapeOf(stroke) !== null);
}
