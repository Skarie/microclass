import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetDraftMemory } from '../src/composables/draft-memory';
import { DRAFT_HISTORY_LIMIT, useQuizDraft, type DraftStroke } from '../src/composables/use-quiz-draft';

/** 工具记忆是模块级会话状态：每个用例从默认值开始，避免用例间互相影响 */
beforeEach(() => resetDraftMemory());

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

describe('草稿：笔宽三档', () => {
  it('默认中号 4px；细/粗分别 2/6px', () => {
    const draft = useQuizDraft();
    expect(draft.width.value).toBe('medium');
    expect(draft.inkWidth.value).toBe(4);
    draft.setWidth('thin');
    expect(draft.inkWidth.value).toBe(2);
    draft.setWidth('thick');
    expect(draft.inkWidth.value).toBe(6);
  });

  it('落笔时把当前笔宽写进这一条笔画，之后切档不会改旧笔迹', () => {
    const draft = useQuizDraft();
    draft.select(1);
    draft.setWidth('thick');
    draft.replace(1, [{ points: [{ x: 0.1, y: 0.1 }], kind: 'free', width: draft.inkWidth.value }]);
    draft.setWidth('thin');
    expect(draft.strokes.value[0]?.width).toBe(6);
  });
});

describe('草稿：橡皮两种模式', () => {
  it('默认整笔擦除，可切到局部擦除', () => {
    const draft = useQuizDraft();
    expect(draft.eraseMode.value).toBe('stroke');
    draft.setEraseMode('pixel');
    expect(draft.eraseMode.value).toBe('pixel');
  });

  it('局部擦除是一条 kind=erase 的普通笔画：进撤销栈、按题保留', () => {
    const draft = useQuizDraft();
    draft.select(3);
    draft.replace(3, [stroke(1)]);
    draft.replace(3, [
      ...draft.strokes.value,
      {
        points: [
          { x: 0.2, y: 0.2 },
          { x: 0.3, y: 0.3 },
        ],
        kind: 'erase',
        width: 20,
      },
    ]);
    expect(draft.strokes.value).toHaveLength(2);
    expect(draft.strokes.value[1]?.kind).toBe('erase');
    draft.undo(3);
    expect(draft.strokes.value).toHaveLength(1);
    draft.redo(3);
    expect(draft.strokes.value[1]?.kind).toBe('erase');
  });
});

describe('草稿：曲线工具', () => {
  it('点两个以上锚点才能落笔，落笔带 kind=curve、当前墨色与笔宽', () => {
    const draft = useQuizDraft();
    draft.select(2);
    draft.setInk('blue');
    draft.setWidth('thick');
    draft.addCurvePoint({ x: 0.1, y: 0.1 });
    draft.addCurvePoint({ x: 0.5, y: 0.4 });
    draft.addCurvePoint({ x: 0.9, y: 0.2 });
    expect(draft.curvePending.value).toBe(true);
    draft.finishCurve();
    expect(draft.curvePoints.value).toEqual([]);
    expect(draft.strokes.value).toHaveLength(1);
    expect(draft.strokes.value[0]?.kind).toBe('curve');
    expect(draft.strokes.value[0]?.ink).toBe('blue');
    expect(draft.strokes.value[0]?.width).toBe(6);
    expect(draft.strokes.value[0]?.points).toHaveLength(3);
  });

  it('不足两个点视为取消；cancelCurve 清空但不产生笔画', () => {
    const draft = useQuizDraft();
    draft.select(2);
    draft.addCurvePoint({ x: 0.2, y: 0.2 });
    draft.finishCurve();
    expect(draft.strokes.value).toHaveLength(0);
    draft.addCurvePoint({ x: 0.2, y: 0.2 });
    draft.addCurvePoint({ x: 0.4, y: 0.4 });
    draft.cancelCurve();
    expect(draft.curvePending.value).toBe(false);
    expect(draft.strokes.value).toHaveLength(0);
    expect(draft.canUndo.value).toBe(false);
  });

  it('曲线落笔可撤销，切题会丢掉未完成曲线', () => {
    const draft = useQuizDraft();
    draft.select(1);
    draft.addCurvePoint({ x: 0.1, y: 0.2 });
    draft.addCurvePoint({ x: 0.5, y: 0.6 });
    draft.finishCurve();
    draft.undo(1);
    expect(draft.strokes.value).toEqual([]);
    draft.addCurvePoint({ x: 0.1, y: 0.2 });
    draft.select(2);
    expect(draft.curvePending.value).toBe(false);
  });
});

describe('草稿：移动题图', () => {
  it('每道题独立记平移/缩放，切题不串', () => {
    const draft = useQuizDraft();
    draft.setImageShift(1, 0, { dx: 40, dy: -20, scale: 1.4 });
    draft.setImageShift(2, 0, { dx: -8, dy: 0, scale: 0.8 });
    expect(draft.imageShiftOf(1, 0)).toEqual({ dx: 40, dy: -20, scale: 1.4 });
    expect(draft.imageShiftOf(2, 0)).toEqual({ dx: -8, dy: 0, scale: 0.8 });
    // 没动过的题 / 没选中的图返回原位
    expect(draft.imageShiftOf(3, 0)).toEqual({ dx: 0, dy: 0, scale: 1 });
    expect(draft.imageShiftOf(1, 1)).toEqual({ dx: 0, dy: 0, scale: 1 });
  });

  it('放大 / 缩小每次 ±20%，并夹在 50%~300%', () => {
    const draft = useQuizDraft();
    draft.setImageShift(1, 0, { dx: 0, dy: 0, scale: 1 });
    expect(draft.zoomImage(1, 0, 1.2).scale).toBeCloseTo(1.2);
    expect(draft.zoomImage(1, 0, 1 / 1.2).scale).toBeCloseTo(1);
    for (let i = 0; i < 12; i += 1) draft.zoomImage(1, 0, 1.2);
    expect(draft.imageShiftOf(1, 0).scale).toBe(3);
    for (let i = 0; i < 20; i += 1) draft.zoomImage(1, 0, 1 / 1.2);
    expect(draft.imageShiftOf(1, 0).scale).toBe(0.5);
  });

  it('平移超出 ±4000px 会被夹住，缩放不合法时退回 1', () => {
    const draft = useQuizDraft();
    draft.setImageShift(1, 0, { dx: 99999, dy: -99999, scale: Number.NaN });
    expect(draft.imageShiftOf(1, 0)).toEqual({ dx: 4000, dy: -4000, scale: 1 });
  });

  it('关闭批注层不清图片变换（退出后保留），笔画也还在', () => {
    const draft = useQuizDraft();
    draft.select(1);
    draft.replace(1, [stroke(1)]);
    draft.setImageShift(1, 0, { dx: 12, dy: 8, scale: 1.2 });
    draft.toggle();
    draft.close();
    expect(draft.imageShiftOf(1, 0)).toEqual({ dx: 12, dy: 8, scale: 1.2 });
    expect(draft.strokes.value).toHaveLength(1);
  });
});

describe('草稿：文字标注', () => {
  it('落字是一个 kind=text 的笔画：带内容 / 字号 / 墨色，可撤销可重做', () => {
    const draft = useQuizDraft();
    draft.select(1);
    draft.setInk('red');
    const created = draft.addText({ x: 0.2, y: 0.3 }, '  面积=12  ', 24, 'red');
    expect(created?.kind).toBe('text');
    expect(created?.text).toBe('面积=12');
    expect(created?.fontSize).toBe(24);
    expect(created?.ink).toBe('red');
    expect(created?.points).toEqual([{ x: 0.2, y: 0.3 }]);
    expect(draft.strokes.value).toHaveLength(1);
    draft.undo(1);
    expect(draft.strokes.value).toEqual([]);
    draft.redo(1);
    expect(draft.strokes.value[0]?.text).toBe('面积=12');
  });

  it('空白文字不落字；字号默认 18，可切 14/24', () => {
    const draft = useQuizDraft();
    draft.select(1);
    expect(draft.fontSize.value).toBe(18);
    expect(draft.addText({ x: 0.1, y: 0.1 }, '   ', 18, 'black')).toBeNull();
    expect(draft.strokes.value).toHaveLength(0);
    draft.setFontSize(14);
    expect(draft.fontSize.value).toBe(14);
    draft.setFontSize(24);
    expect(draft.fontSize.value).toBe(24);
  });

  it('拖动中间帧 replaceTransient 不进历史，松手 replaceFrom 只补一步', () => {
    const draft = useQuizDraft();
    draft.select(1);
    const created = draft.addText({ x: 0.1, y: 0.1 }, 'A', 18, 'black');
    expect(created).not.toBeNull();
    const before = draft.strokes.value;
    draft.replaceTransient(1, [{ ...created!, points: [{ x: 0.4, y: 0.4 }] }]);
    expect(draft.strokes.value[0]?.points[0]?.x).toBeCloseTo(0.4);
    draft.replaceFrom(1, before, draft.strokes.value);
    draft.undo(1);
    expect(draft.strokes.value[0]?.points[0]?.x).toBeCloseTo(0.1);
  });
});

describe('草稿：工具记忆（会话级）', () => {
  it('新 store 继承上次工具 / 颜色 / 笔宽 / 橡皮模式 / 字号；reset 后回默认', () => {
    const first = useQuizDraft();
    first.setTool('text');
    first.setInk('blue');
    first.setWidth('thick');
    first.setEraseMode('pixel');
    first.setFontSize(24);
    const second = useQuizDraft();
    expect(second.tool.value).toBe('text');
    expect(second.ink.value).toBe('blue');
    expect(second.width.value).toBe('thick');
    expect(second.eraseMode.value).toBe('pixel');
    expect(second.fontSize.value).toBe(24);
    resetDraftMemory();
    const fresh = useQuizDraft();
    expect(fresh.tool.value).toBe('pen');
    expect(fresh.ink.value).toBe('black');
    expect(fresh.width.value).toBe('medium');
    expect(fresh.eraseMode.value).toBe('stroke');
    expect(fresh.fontSize.value).toBe(18);
  });

  it('切题不重置工具，视图复位', () => {
    const draft = useQuizDraft();
    draft.select(1);
    draft.setTool('text');
    draft.setInk('green');
    draft.setView({ zoom: 2, panX: 12, panY: -8 });
    draft.select(2);
    expect(draft.tool.value).toBe('text');
    expect(draft.ink.value).toBe('green');
    expect(draft.view.value).toEqual({ zoom: 1, panX: 0, panY: 0 });
  });
});

describe('草稿：白板网格与视图', () => {
  it('网格开关只改纸面状态，不碰笔画、不占撤销步', () => {
    const draft = useQuizDraft();
    draft.select(1);
    draft.replace(1, [stroke(1)]);
    expect(draft.grid.value).toBe(false);
    draft.toggleGrid();
    expect(draft.grid.value).toBe(true);
    expect(draft.strokes.value).toHaveLength(1);
    draft.toggleGrid();
    expect(draft.grid.value).toBe(false);
    expect(draft.strokes.value).toHaveLength(1);
  });

  it('关闭批注层复位缩放/平移', () => {
    const draft = useQuizDraft();
    draft.select(1);
    draft.setView({ zoom: 3, panX: 40, panY: 20 });
    expect(draft.zoom.value).toBe(3);
    draft.close();
    expect(draft.view.value).toEqual({ zoom: 1, panX: 0, panY: 0 });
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
