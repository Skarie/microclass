import { kindOf, normalizedRect, radiusPx, type DraftBox } from './draft-geometry';
import type { DraftInk, DraftStroke } from './use-quiz-draft';

/**
 * 草稿笔迹的 canvas 绘制：只负责"把一条笔画画出来"。
 * 颜色从 tokens.css 的 --mc-ink-* 读，深浅色主题切换后下一次重绘就跟着变；
 * 几何图形与自由笔迹共用同一套绘制/撤销逻辑（都是一条 stroke）。
 */

/** 墨迹粗细（CSS px） */
export const INK_WIDTH = 2;
/** 橡皮命中半径（CSS px） */
export const ERASE_RADIUS = 12;

const INK_VARS: Record<DraftInk, string> = {
  black: '--mc-ink-black',
  red: '--mc-ink-red',
  blue: '--mc-ink-blue',
  green: '--mc-ink-green',
};

export type InkPalette = Record<DraftInk, string>;

/**
 * 读出四色墨迹；每次重绘读一次，避免逐笔触发样式计算。
 *
 * `scope` 用来支持"白板纸面"：白板的 canvas 带 `data-draft-paper`，
 * 在它身上读会拿到 tokens.css 里的深墨覆盖值；不传就按当前主题读。
 */
export function readInkPalette(scope: Element | null = document.documentElement): InkPalette {
  const style = getComputedStyle(scope ?? document.documentElement);
  const read = (name: string): string => style.getPropertyValue(name).trim();
  return {
    black: read(INK_VARS.black),
    red: read(INK_VARS.red),
    blue: read(INK_VARS.blue),
    green: read(INK_VARS.green),
  };
}

export function inkColor(palette: InkPalette, ink?: DraftInk): string {
  return ink ? palette[ink] : palette.black;
}

/** 画一条笔画（自由笔迹或几何图形） */
export function drawStroke(
  ctx: CanvasRenderingContext2D,
  stroke: DraftStroke,
  box: DraftBox,
  color: string,
  lineWidth = INK_WIDTH,
): void {
  const start = stroke.points[0];
  if (!start) return;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const kind = kindOf(stroke);
  if (kind === 'free') {
    if (stroke.points.length === 1) {
      ctx.beginPath();
      ctx.arc(start.x * box.width, start.y * box.height, lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(start.x * box.width, start.y * box.height);
    for (let i = 1; i < stroke.points.length; i += 1) {
      const point = stroke.points[i];
      if (point) ctx.lineTo(point.x * box.width, point.y * box.height);
    }
    ctx.stroke();
    return;
  }

  const end = stroke.points[stroke.points.length - 1] ?? start;
  if (kind === 'line') {
    ctx.beginPath();
    ctx.moveTo(start.x * box.width, start.y * box.height);
    ctx.lineTo(end.x * box.width, end.y * box.height);
    ctx.stroke();
    return;
  }
  if (kind === 'rect') {
    const rect = normalizedRect(start, end);
    ctx.beginPath();
    ctx.rect(rect.x * box.width, rect.y * box.height, rect.w * box.width, rect.h * box.height);
    ctx.stroke();
    return;
  }
  ctx.beginPath();
  ctx.arc(start.x * box.width, start.y * box.height, radiusPx(start, end, box), 0, Math.PI * 2);
  ctx.stroke();
}
