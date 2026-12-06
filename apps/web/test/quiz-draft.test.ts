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

  it('关闭后重新打开，仍能撤销到更早一步（历史不随挂载丢失）', () => {
    const draft = useQuizDraft();
    draft.select(2);
    draft.replace(2, [stroke(1)]);
    draft.replace(2, [stroke(1), stroke(2)]);
    draft.close();
    draft.toggle();
    expect(draft.canUndo.value).toBe(true);
    draft.undo(2);
    expect(draft.strokes.value).toHaveLength(1);
  });
});

describe('草稿：重做', () => {
  it('撤销后可以重做回原样，重做到头就停', () => {
    const draft = useQuizDraft();
    draft.select(2);
    draft.replace(2, [stroke(1)]);
    draft.replace(2, [stroke(1), stroke(2)]);
    draft.undo(2);
    expect(draft.strokes.value).toHaveLength(1);
    expect(draft.canRedo.value).toBe(true);
    draft.redo(2);
    expect(draft.strokes.value).toHaveLength(2);
    expect(draft.canRedo.value).toBe(false);
    draft.redo(2);
    expect(draft.strokes.value).toHaveLength(2);
  });

  it('落新笔会清掉重做栈（不会被"恢复旧未来"覆盖）', () => {
    const draft = useQuizDraft();
    draft.select(4);
    draft.replace(4, [stroke(1)]);
    draft.undo(4);
    expect(draft.canRedo.value).toBe(true);
    draft.replace(4, [stroke(9)]);
    expect(draft.canRedo.value).toBe(false);
    expect(draft.strokes.value[0]?.points[0]?.x).toBeCloseTo(9 / 100);
  });

  it('重做也受 20 步上限约束', () => {
    const draft = useQuizDraft();
    draft.select(8);
    for (let i = 0; i < DRAFT_HISTORY_LIMIT + 5; i += 1) draft.replace(8, [stroke(i)]);
    for (let i = 0; i < DRAFT_HISTORY_LIMIT; i += 1) draft.undo(8);
    let steps = 0;
    while (draft.canRedo.value) {
      draft.redo(8);
      steps += 1;
    }
    expect(steps).toBe(DRAFT_HISTORY_LIMIT);
  });

  it('撤销/重做只作用于当前题', () => {
    const draft = useQuizDraft();
    draft.select(1);
    draft.replace(1, [stroke(1)]);
    draft.select(2);
    expect(draft.canUndo.value).toBe(false);
    expect(draft.canRedo.value).toBe(false);
  });
});

describe('草稿：全屏批注层只有一块画布', () => {
  it('打开/退出只切换画布挂载，笔画一条不少', () => {
    const draft = useQuizDraft();
    draft.select(1);
    draft.replace(1, [stroke(1), stroke(2)]);
    draft.toggle();
    expect(draft.open.value).toBe(true);
    expect(draft.strokes.value).toHaveLength(2);
    draft.close();
    expect(draft.open.value).toBe(false);
    draft.toggle();
    expect(draft.open.value).toBe(true);
    expect(draft.strokes.value).toHaveLength(2);
  });

  it('白板只是换不透明纸面：开关不碰笔画', () => {
    const draft = useQuizDraft();
    draft.select(1);
    draft.replace(1, [stroke(1)]);
    draft.toggleBoard();
    expect(draft.board.value).toBe(true);
    expect(draft.strokes.value).toHaveLength(1);
    draft.toggleBoard();
    expect(draft.board.value).toBe(false);
    expect(draft.strokes.value).toHaveLength(1);
  });

  it('白板与透明层共用同一份笔画，切换不新增撤销步', () => {
    const draft = useQuizDraft();
    draft.select(6);
    draft.toggleBoard();
    draft.replace(6, [{ points: [{ x: 0.1, y: 0.1 }], kind: 'circle', ink: 'red' }]);
    draft.toggleBoard();
    expect(draft.strokes.value).toHaveLength(1);
    expect(draft.strokes.value[0]?.kind).toBe('circle');
    expect(draft.strokes.value[0]?.ink).toBe('red');
    // 只提交过一次笔画，撤销一步就回到空白；白板开关不占历史
    draft.undo(6);
    expect(draft.strokes.value).toEqual([]);
    expect(draft.canUndo.value).toBe(false);
  });
});

describe('草稿：工具与白板', () => {
  it('工具默认画笔、墨色默认墨黑，切换后保持', () => {
    const draft = useQuizDraft();
    expect(draft.tool.value).toBe('pen');
    expect(draft.ink.value).toBe('black');
    draft.setTool('circle');
    draft.setInk('blue');
    expect(draft.tool.value).toBe('circle');
    expect(draft.ink.value).toBe('blue');
  });

  it('关闭批注层会顺手关白板，避免白板悬空', () => {
    const draft = useQuizDraft();
    draft.toggle();
    draft.toggleBoard();
    expect(draft.board.value).toBe(true);
    draft.close();
    expect(draft.board.value).toBe(false);
    expect(draft.open.value).toBe(false);
  });

  it('白板状态下退出再打开，回到透明批注层', () => {
    const draft = useQuizDraft();
    draft.toggle();
    draft.toggleBoard();
    draft.close();
    draft.toggle();
    expect(draft.open.value).toBe(true);
    expect(draft.board.value).toBe(false);
  });
});

describe('草稿：刷新即清空', () => {
  it('草稿相关文件里没有任何持久化 API', () => {
    const src = path.resolve(import.meta.dirname, '..', 'src');
    const composables = path.join(src, 'composables');
    const quiz = path.join(src, 'views', 'quiz');
    // 目录扫一遍：以后再加草稿文件也不会漏（漏了就等于"写 localStorage 没人拦"）
    const files = [
      ...fs
        .readdirSync(composables)
        .filter((name) => /^(use-quiz-draft|use-draft-.*|draft-.*)\.ts$/.test(name))
        .map((name) => path.join(composables, name)),
      ...fs
        .readdirSync(quiz)
        .filter((name) => /^QuizDraft.*\.vue$/.test(name))
        .map((name) => path.join(quiz, name)),
      path.join(quiz, 'QuizStage.vue'),
    ];
    expect(files.length).toBeGreaterThanOrEqual(8);
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      expect(text, `${path.basename(file)} 不应写任何本地存储`).not.toMatch(
        /\b(localStorage|sessionStorage|indexedDB)\s*[.[]/i,
      );
    }
  });
});
