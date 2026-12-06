import { describe, expect, it } from 'vitest';
import { useQuizDraft } from '../src/composables/use-quiz-draft';
import { collectDraftItems } from '../src/composables/use-draft-snapshot';
import {
  buildDraftSnapshotItems,
  fitDraftSnapshotBox,
  serializeDraftMath,
} from '../src/composables/draft-snapshot-collect';
import type { DraftStroke } from '../src/composables/draft-types';

/**
 * 草稿快照采集（v7）：纯函数 + store 采集入口。
 * 不碰网络与 canvas：保存/渲染在 API 与组件层，由 E2E 覆盖。
 */
const stroke = (x: number, y: number): DraftStroke => ({ points: [{ x, y }], kind: 'free', ink: 'black' });

describe('草稿快照：组装提交项', () => {
  it('只提交有笔画的题，保留题号顺序', () => {
    const items = buildDraftSnapshotItems(
      [
        { questionId: 7, strokes: [] },
        { questionId: 3, strokes: [stroke(0.1, 0.2)] },
        { questionId: 5, strokes: [stroke(0.3, 0.4), stroke(0.5, 0.6)] },
      ],
      { board: false },
    );
    expect(items.map((i) => i.questionId)).toEqual([3, 5]);
    expect(items[0]?.strokes).toHaveLength(1);
    expect(items[1]?.strokes).toHaveLength(2);
    expect(items[0]?.board).toBeUndefined();
  });

  it('白板 / 数学视图 / 画布尺寸随快照一起带上', () => {
    const math = serializeDraftMath({
      axes: { enabled: true, scale: 2 },
      functions: [
        { id: 1, source: 'x^2', color: 0, visible: true, node: { kind: 'var' } },
        { id: 2, source: ' ', color: 1, visible: true, node: null },
      ],
      params: { a: 1, b: 2, c: 3 },
    });
    const items = buildDraftSnapshotItems([{ questionId: 9, strokes: [stroke(0, 0)] }], {
      board: true,
      math,
      size: { width: 1440, height: 844 },
    });
    expect(items[0]).toMatchObject({ board: true, size: { width: 1440, height: 844 } });
    expect(items[0]?.math?.axes).toEqual({ enabled: true, scale: 2 });
    expect(items[0]?.math?.functions).toEqual([{ id: 1, source: 'x^2', color: 0, visible: true }]);
  });

  it('数学函数只序列化能重建的字段（不传 AST）', () => {
    const math = serializeDraftMath({
      axes: { enabled: false, scale: 1 },
      functions: [{ id: 3, source: '2*x+1', color: 2, visible: false, node: { huge: true } }],
      params: { a: -1, b: 0, c: 5 },
    });
    expect(math.functions[0]).toEqual({ id: 3, source: '2*x+1', color: 2, visible: false });
    expect(JSON.stringify(math)).not.toContain('huge');
  });

  it('回看尺寸等比缩放、不超出弹窗可用区', () => {
    expect(fitDraftSnapshotBox({ width: 1440, height: 720 }, 800, 600)).toEqual({ width: 800, height: 400 });
    expect(fitDraftSnapshotBox({ width: 390, height: 844 }, 800, 600)).toEqual({ width: 277, height: 600 });
    // 缺尺寸时按 1440×844 兜底，不会出现 0 尺寸画布
    expect(fitDraftSnapshotBox(undefined, 720, 422)).toEqual({ width: 720, height: 422 });
  });
});

describe('草稿快照：从 store 采集', () => {
  it('按题号聚合、跳过空题，并带 board 与画布尺寸', () => {
    const store = useQuizDraft();
    store.select(2);
    store.replace(2, []);
    store.select(3);
    store.replace(3, [stroke(0.2, 0.3)]);
    store.select(1);
    store.replace(1, [stroke(0.4, 0.5)]);

    const entries = store.snapshotEntries();
    expect(entries.map((e) => e.questionId)).toEqual([1, 3]);

    const items = collectDraftItems(store);
    expect(items.map((i) => i.questionId)).toEqual([1, 3]);
    expect(items[0]?.strokes).toHaveLength(1);
    // node 环境下没有 window/document：回退到默认画布尺寸（不抛错）
    expect(items[0]?.size).toEqual({ width: 1440, height: 844 });
  });

  it('没有草稿时返回空数组（交卷不会发空请求）', () => {
    const store = useQuizDraft();
    expect(store.snapshotEntries()).toEqual([]);
    expect(collectDraftItems(store)).toEqual([]);
  });
});
