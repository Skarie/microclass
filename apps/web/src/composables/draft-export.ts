import type { DraftBox } from './draft-geometry';
import { drawStroke, inkColor, type InkPalette } from './draft-render';
import type { DraftStroke } from './use-quiz-draft';
import { IDENTITY_VIEW } from './draft-view';
import { drawMathBoard } from '../views/quiz/draft-math/math-render';
import type { MathScene } from '../views/quiz/draft-math/types';

/**
 * 草稿导出 PNG：把当前题的笔画与文字合成到一张离屏画布。
 *
 * 三条约束：
 *   - 透明批注层导出**透明背景**，白板模式导出**白底**；
 *   - **网格不导出**：这里从不调用 drawGrid，网格只活在屏幕渲染那一层；
 *   - 缩放/平移不导出：按 1× 逻辑坐标铺满整块画布，所见即所存的"整页草稿"。
 *
 * 文件名固定 `draft-<题目 id>.png`，由调用方拿到当前题号。
 */

export const EXPORT_PIXEL_RATIO = 2;

export function draftFileName(questionId: number | null): string {
  return `draft-${questionId ?? 'unknown'}.png`;
}

/** 导出位图尺寸：2 倍像素保证文字清晰，同时限制单边不超过 8192（浏览器纹理上限） */
export function exportSize(box: DraftBox, ratio = EXPORT_PIXEL_RATIO): { width: number; height: number } {
  const scale = Math.min(ratio, 8192 / Math.max(1, box.width), 8192 / Math.max(1, box.height));
  return {
    width: Math.max(1, Math.round(box.width * scale)),
    height: Math.max(1, Math.round(box.height * scale)),
  };
}

/**
 * 合成导出画布。
 *
 * 先在透明画布上按顺序重放所有笔画（局部擦除用 destination-out 扣洞），
 * 需要白底时再把这张透明内容铺到白纸上 —— 顺序反过来会把擦掉的洞也填白。
 */
export function composeDraftCanvas(
  strokes: DraftStroke[],
  box: DraftBox,
  options: { palette: InkPalette; board: boolean; paper: string; ratio?: number; math?: MathScene | null },
): HTMLCanvasElement {
  const size = exportSize(box, options.ratio ?? EXPORT_PIXEL_RATIO);
  const content = document.createElement('canvas');
  content.width = size.width;
  content.height = size.height;
  const ctx = content.getContext('2d');
  if (!ctx) throw new Error('浏览器不支持 2D 画布，无法导出');
  const scale = size.width / Math.max(1, box.width);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  // 坐标系/函数/几何在普通笔画下面；导出固定 1×，所见即所得的是「整页数学画板」
  if (options.math) drawMathBoard(ctx, box, IDENTITY_VIEW, options.math);
  for (const stroke of strokes) drawStroke(ctx, stroke, box, inkColor(options.palette, stroke.ink));

  const output = document.createElement('canvas');
  output.width = size.width;
  output.height = size.height;
  const out = output.getContext('2d');
  if (!out) throw new Error('浏览器不支持 2D 画布，无法导出');
  if (options.board) {
    out.fillStyle = options.paper;
    out.fillRect(0, 0, size.width, size.height);
  }
  out.drawImage(content, 0, 0);
  return output;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG 编码失败'))), 'image/png');
  });
}

/** 触发浏览器下载；移动端同样走下载，提示语由调用方补「可长按保存」 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // 给浏览器一点时间取走 blob，再释放 URL
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
