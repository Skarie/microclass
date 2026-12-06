import { textBoundsPx, type DraftBox } from './draft-geometry';
import { drawAnchors, drawStroke, inkColor, type InkPalette } from './draft-render';
import type { DraftInk, DraftPoint, DraftStroke } from './use-quiz-draft';
import type { DraftView } from './draft-view';
import { drawMathBoard } from '../views/quiz/draft-math/math-render';
import type { MathScene } from '../views/quiz/draft-math/types';

/**
 * 一帧画面的合成：网格纸面 → 已落笔画 → 正在拖的预览 → 未完成曲线 → 选中框。
 *
 * 只做「按当前视图变换画一遍」，被屏幕渲染和导出各调一次：
 *   - 屏幕：传入 view（缩放/平移），画网格；
 *   - 导出：view 固定 1×、不画网格、不画选中框，背景由导出层决定（透明或白纸）。
 */

/** 白板方格：24px 一格（CSS px，未缩放），墨色 8% */
export const GRID_STEP_PX = 24;
export const GRID_ALPHA = 0.08;

export interface DraftScene {
  size: DraftBox;
  view: DraftView;
  palette: InkPalette;
  strokes: DraftStroke[];
  board: boolean;
  grid: boolean;
  gridColor: string;
  selectedColor: string;
  /** 整笔擦除时暂时隐藏的笔画（还没提交） */
  erased?: Set<DraftStroke>;
  /** 正在拖的这一笔 */
  preview?: DraftStroke | null;
  /** 局部擦除的临时轨迹 */
  erasePreview?: DraftStroke | null;
  /** 未完成曲线 */
  curveAnchors?: DraftPoint[];
  curveHover?: DraftPoint | null;
  curveInk?: DraftInk;
  curveWidth?: number;
  /** 文字选中框 */
  selected?: DraftStroke | null;
  /** 数学画板层：坐标系 / 函数 / 几何，画在普通笔画下面 */
  math?: MathScene | null;
}

/** 24px 方格纸：画在笔画下面；导出不调用它，所以网格永远不会进 PNG */
export function drawGrid(ctx: CanvasRenderingContext2D, box: DraftBox, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = GRID_ALPHA;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= box.width; x += GRID_STEP_PX) {
    const at = Math.round(x) + 0.5;
    ctx.moveTo(at, 0);
    ctx.lineTo(at, box.height);
  }
  for (let y = 0; y <= box.height; y += GRID_STEP_PX) {
    const at = Math.round(y) + 0.5;
    ctx.moveTo(0, at);
    ctx.lineTo(box.width, at);
  }
  ctx.stroke();
  ctx.restore();
}

/** 文字选中框：虚线外扩 3px，不填充，避免盖住文字本身 */
function drawSelection(ctx: CanvasRenderingContext2D, stroke: DraftStroke, box: DraftBox, color: string): void {
  const rect = textBoundsPx(stroke, box);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6);
  ctx.restore();
}

export function renderScene(ctx: CanvasRenderingContext2D, scene: DraftScene): void {
  const { size, view, palette } = scene;
  ctx.clearRect(0, 0, size.width, size.height);
  // 数学层按屏幕坐标绘制（自己处理缩放/平移），必须在 save/scale 之前画
  if (scene.math) drawMathBoard(ctx, size, view, scene.math);
  ctx.save();
  ctx.translate(view.panX, view.panY);
  ctx.scale(view.zoom, view.zoom);

  if (scene.board && scene.grid && !scene.math?.axes.enabled) drawGrid(ctx, size, scene.gridColor);

  for (const stroke of scene.strokes) {
    if (scene.erased?.has(stroke)) continue;
    drawStroke(ctx, stroke, size, inkColor(palette, stroke.ink));
  }
  if (scene.preview && !scene.erased?.has(scene.preview)) {
    drawStroke(ctx, scene.preview, size, inkColor(palette, scene.preview.ink));
  }
  if (scene.erasePreview) drawStroke(ctx, scene.erasePreview, size, inkColor(palette));

  const anchors = scene.curveAnchors ?? [];
  if (anchors.length > 0) {
    const points = scene.curveHover ? [...anchors, scene.curveHover] : anchors;
    const ink = inkColor(palette, scene.curveInk);
    drawStroke(
      ctx,
      { points, kind: points.length > 1 ? 'curve' : 'free', ink: scene.curveInk, width: scene.curveWidth },
      size,
      ink,
    );
    drawAnchors(ctx, anchors, size, ink);
  }
  if (scene.selected) drawSelection(ctx, scene.selected, size, scene.selectedColor);
  ctx.restore();
}
