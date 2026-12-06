import { ref } from 'vue';
import { canvasToBlob, composeDraftCanvas, downloadBlob, draftFileName } from './draft-export';
import { readInkPalette } from './draft-render';
import { useDraft } from './use-draft-context';

/**
 * 「导出 PNG」动作：从屏幕画布读取墨色/纸色，按当前题的 strokes 重新合成，
 * 不直接 toDataURL 屏幕位图 —— 这样网格、选中框、缩放/平移都不会被带进导出。
 */
export function useDraftExport() {
  const { currentId, strokes, board, hasInk, notify } = useDraft();
  const exporting = ref(false);

  async function exportPng(): Promise<void> {
    const el = document.querySelector<HTMLCanvasElement>('[data-draft-canvas]');
    if (!el || !hasInk.value || exporting.value) return;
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
        { palette, board: board.value, paper },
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

  return { exporting, exportPng };
}
