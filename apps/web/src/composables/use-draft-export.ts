import { computed, ref } from 'vue';
import { canvasToBlob, composeDraftCanvas, downloadBlob, draftFileName } from './draft-export';
import { readInkPalette } from './draft-render';
import { readMathColors } from '../views/quiz/draft-math/math-render';
import type { MathScene } from '../views/quiz/draft-math/types';
import { useDraft } from './use-draft-context';
import { useDraftMathStore } from './use-draft-math-context';

/**
 * 「导出 PNG」动作：从屏幕画布读取墨色/纸色，按当前题的 strokes 重新合成，
 * 不直接 toDataURL 屏幕位图 —— 这样网格、选中框、缩放/平移都不会被带进导出。
 *
 * 数学画板：`includeAxes` 打开时，坐标系/函数/几何一并画进 PNG（导出固定 1×，
 * 保证「整页」而不是当前缩放视口）；关闭时只导出普通笔迹，和 v5 行为一致。
 */
export function useDraftExport() {
  const { currentId, strokes, board, hasInk, notify } = useDraft();
  const math = useDraftMathStore();
  const exporting = ref(false);
  const canExport = computed(() => hasInk.value || math.hasMathContent.value);

  function mathSceneOf(el: HTMLCanvasElement): MathScene | null {
    if (!math.includeAxes.value || !math.hasMathContent.value) return null;
    return {
      axes: math.axes.value,
      functions: math.functions.value,
      params: math.params.value,
      shapes: math.shapes.value,
      selected: null,
      preview: null,
      colors: readMathColors(el),
    };
  }

  async function exportPng(): Promise<void> {
    const el = document.querySelector<HTMLCanvasElement>('[data-draft-canvas]');
    if (!el || !canExport.value || exporting.value) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const style = getComputedStyle(el);
    const palette = readInkPalette(el);
    const paper = style.getPropertyValue('--mc-paper-bg').trim() || '#ffffff';
    exporting.value = true;
    try {
      const canvas = composeDraftCanvas(
        strokes.value,
        { width: rect.width, height: rect.height },
        { palette, board: board.value, paper, math: mathSceneOf(el) },
      );
      const blob = await canvasToBlob(canvas);
      const name = draftFileName(currentId.value);
      downloadBlob(blob, name);
      notify(`已导出 ${name} · 移动端可长按图片保存`);
    } catch (error) {
      console.error('草稿导出失败', error);
      notify('导出失败，请重试');
    } finally {
      exporting.value = false;
    }
  }

  return { exporting, canExport, exportPng };
}
