import { describe, expect, it } from 'vitest';
import { EXPORT_PIXEL_RATIO, draftFileName, exportSize } from '../src/composables/draft-export';

/**
 * 导出 PNG 的可单测部分：文件名与位图尺寸。
 * 真正的 canvas 合成/下载由 E2E 拦截 download 事件验证（node 环境没有 DOM canvas）。
 */

describe('草稿导出：文件名', () => {
  it('固定 draft-<题目 id>.png，未知题号退回 unknown', () => {
    expect(draftFileName(42)).toBe('draft-42.png');
    expect(draftFileName(0)).toBe('draft-0.png');
    expect(draftFileName(null)).toBe('draft-unknown.png');
  });
});

describe('草稿导出：位图尺寸', () => {
  it('默认 2 倍像素，保证文字清晰', () => {
    expect(EXPORT_PIXEL_RATIO).toBe(2);
    expect(exportSize({ width: 800, height: 600 })).toEqual({ width: 1600, height: 1200 });
  });

  it('超大画布按 8192 上限等比缩，不产生浏览器纹理超限', () => {
    const size = exportSize({ width: 8000, height: 4000 });
    expect(size.width).toBe(8192);
    expect(size.height).toBe(4096);
  });

  it('空 / 非法尺寸至少 1px', () => {
    expect(exportSize({ width: 1, height: 1 })).toEqual({ width: 2, height: 2 });
    expect(exportSize({ width: 0, height: 0 })).toEqual({ width: 1, height: 1 });
  });
});
