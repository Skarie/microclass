import { describe, expect, it } from 'vitest';
import {
  DRAFT_ZOOM_MAX,
  DRAFT_ZOOM_MIN,
  IDENTITY_VIEW,
  clampPan,
  clampZoom,
  draftToScreen,
  isIdentityView,
  panBy,
  screenToDraft,
  zoomAround,
  zoomStep,
} from '../src/composables/draft-view';

/**
 * 视图变换（缩放 / 平移）的纯函数层：落笔坐标是否正确、复位是否回到 1×，
 * 都取决于这几个公式，所以在 node 里直接测，不用起浏览器。
 */

const BOX = { width: 800, height: 600 };
const RECT = { left: 100, top: 50, width: 800, height: 600 };
const at = (x: number, y: number) => ({ x, y });

describe('草稿视图：缩放夹取', () => {
  it('默认 1×，夹在 1×~4×，非法值退回 1×', () => {
    expect(IDENTITY_VIEW.zoom).toBe(1);
    expect(clampZoom(0.2)).toBe(DRAFT_ZOOM_MIN);
    expect(clampZoom(9)).toBe(DRAFT_ZOOM_MAX);
    expect(clampZoom(Number.NaN)).toBe(DRAFT_ZOOM_MIN);
    expect(clampZoom(2.5)).toBe(2.5);
  });

  it('±50% 两下正好到 200%', () => {
    const once = zoomStep(IDENTITY_VIEW, 0.5, BOX);
    expect(once.zoom).toBe(1.5);
    const twice = zoomStep(once, 0.5, BOX);
    expect(twice.zoom).toBe(2);
    expect(isIdentityView(twice)).toBe(false);
  });
});

describe('草稿视图：坐标映射', () => {
  it('屏幕 → 归一化 → 屏幕 往返一致（含缩放与平移）', () => {
    const view = { zoom: 2, panX: 10, panY: -5 };
    const draft = screenToDraft(500, 350, RECT, view);
    expect(draft.x).toBeCloseTo(390 / 1600);
    expect(draft.y).toBeCloseTo(305 / 1200);
    const back = draftToScreen(draft, RECT, view);
    expect(back.x).toBeCloseTo(500 - RECT.left);
    expect(back.y).toBeCloseTo(350 - RECT.top);
  });

  it('画布无尺寸时退回左上角，不产生 NaN', () => {
    const draft = screenToDraft(500, 350, { left: 0, top: 0, width: 0, height: 0 }, { zoom: 2, panX: 0, panY: 0 });
    expect(draft).toEqual(at(0, 0));
  });
});

describe('草稿视图：围绕焦点缩放', () => {
  it('焦点下的内容缩放前后停在原地（200% 时画笔仍落在指针处）', () => {
    const focal = at(400, 300);
    const zoomed = zoomAround(IDENTITY_VIEW, 2, focal, BOX);
    expect(zoomed.zoom).toBe(2);
    const screen = draftToScreen(at(0.5, 0.5), RECT, zoomed);
    expect(screen.x).toBeCloseTo(focal.x);
    expect(screen.y).toBeCloseTo(focal.y);
  });

  it('平移夹在 ±(画布 × 倍率)，不会把纸拖丢', () => {
    const clamped = clampPan({ zoom: 2, panX: 9999, panY: -9999 }, BOX);
    expect(clamped.panX).toBe(1600);
    expect(clamped.panY).toBe(-1200);
    const moved = panBy({ zoom: 1, panX: 0, panY: 0 }, 30, -20, BOX);
    expect(moved).toEqual({ zoom: 1, panX: 30, panY: -20 });
  });
});
