import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DRAFT_HISTORY_LIMIT, useQuizDraft, type DraftStroke } from '../src/composables/use-quiz-draft';

const stroke = (n: number): DraftStroke => ({
  points: [
    { x: n / 100, y: n / 100 },
    { x: (n + 1) / 100, y: (n + 2) / 100 },
  ],
});

describe('草稿：每题独立', () => {
  it('切题只换当前题，切回来仍是原笔画', () => {
    const draft = useQuizDraft();
    draft.select(1);
    draft.replace(1, [stroke(1)]);
    draft.select(2);
    expect(draft.strokes.value).toEqual([]);
    draft.replace(2, [stroke(2), stroke(3)]);
    draft.select(1);
    expect(draft.strokes.value).toHaveLength(1);
    draft.select(2);
    expect(draft.strokes.value).toHaveLength(2);
  });

  it('未选中题目时不误显示别的题', () => {
    const draft = useQuizDraft();
    draft.select(9);
    draft.replace(9, [stroke(1)]);
    draft.select(null);
    expect(draft.strokes.value).toEqual([]);
    expect(draft.canUndo.value).toBe(false);
  });
});

describe('草稿：撤销与清空', () => {
  it('撤销回上一步，清空后仍可撤销恢复', () => {
    const draft = useQuizDraft();
    draft.select(3);
    draft.replace(3, [stroke(1)]);
    draft.replace(3, [stroke(1), stroke(2)]);
    draft.undo(3);
    expect(draft.strokes.value).toHaveLength(1);
    draft.clear(3);
    expect(draft.strokes.value).toEqual([]);
    draft.undo(3);
    expect(draft.strokes.value).toHaveLength(1);
  });

  it(`最多保留 ${DRAFT_HISTORY_LIMIT} 步`, () => {
    const draft = useQuizDraft();
    draft.select(7);
    for (let i = 0; i < DRAFT_HISTORY_LIMIT + 5; i += 1) draft.replace(7, [stroke(i)]);
    let steps = 0;
    while (draft.canUndo.value) {
      draft.undo(7);
      steps += 1;
    }
    expect(steps).toBe(DRAFT_HISTORY_LIMIT);
    // 25 次提交后只能退 20 步：最早保留的状态是第 4 次提交后的 s4
    expect(draft.strokes.value[0]?.points[0]?.x).toBeCloseTo(4 / 100);
  });

  it('空题目清空不产生撤销步', () => {
    const draft = useQuizDraft();
    draft.select(5);
    draft.clear(5);
    expect(draft.canUndo.value).toBe(false);
  });
});

describe('草稿：入口状态', () => {
  it('toggle / close 只改开关，不清笔画', () => {
    const draft = useQuizDraft();
    draft.select(1);
    draft.replace(1, [stroke(1)]);
    draft.toggle();
    expect(draft.open.value).toBe(true);
    draft.toggle();
    expect(draft.open.value).toBe(false);
    draft.close();
    expect(draft.strokes.value).toHaveLength(1);
    expect(draft.hasInk.value).toBe(true);
  });
});

describe('草稿：刷新即清空', () => {
  it('实现里没有任何持久化 API', () => {
    const dir = path.resolve(import.meta.dirname, '..', 'src');
    const files = [
      path.join(dir, 'composables', 'use-quiz-draft.ts'),
      path.join(dir, 'composables', 'use-draft-canvas.ts'),
      path.join(dir, 'views', 'quiz', 'QuizDraftPad.vue'),
      path.join(dir, 'views', 'quiz', 'QuizDraftToolbar.vue'),
      path.join(dir, 'views', 'quiz', 'QuizDraftToggle.vue'),
    ];
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      expect(text, `${path.basename(file)} 不应写任何本地存储`).not.toMatch(
        /\b(localStorage|sessionStorage|indexedDB)\s*[.[]/i,
      );
    }
  });
});
