import type { MathShape } from '../views/quiz/draft-math/geometry';

/**
 * 草稿的纯数据类型：单独一层，避免 `use-quiz-draft` 越写越长；
 * 组件与 composable 仍从 `use-quiz-draft` 里 import（那里做了 re-export）。
 */

/** 画板上的一个点：归一化到 [0, 1]，窗口尺寸变化时按比例重绘即可保住笔画。 */
export interface DraftPoint {
  x: number;
  y: number;
}

/** 笔画类型：自由笔/曲线是整条轨迹，几何图形只存起止两点，erase 是局部擦除轨迹，text 是文字。 */
export type DraftKind =
  'free' | 'line' | 'rect' | 'circle' | 'curve' | 'erase' | 'text' | 'math-circle' | 'math-triangle' | 'math-polygon';

/** 墨迹颜色：墨黑 / 红 / 蓝 / 绿，实际色值走 tokens.css 的 --mc-ink-*。 */
export type DraftInk = 'black' | 'red' | 'blue' | 'green';

/** 工具：自由笔 + 三种几何图形 + 曲线 + 橡皮 + 文字 + 移动题图。 */
export type DraftTool = 'pen' | 'line' | 'rect' | 'circle' | 'curve' | 'eraser' | 'text' | 'move';

/** 笔宽档位：细 2px / 中 4px / 粗 6px */
export type DraftWidth = 'thin' | 'medium' | 'thick';

/** 橡皮模式：整笔擦除 / 局部像素擦除 */
export type EraseMode = 'stroke' | 'pixel';

/** 文字字号三档（CSS px） */
export type DraftFontSize = 14 | 18 | 24;

/** 一条笔画 = 一次 pointerdown → pointerup（曲线是一串点击 + 结束指令）。 */
export interface DraftStroke {
  points: DraftPoint[];
  /** 缺省按自由笔迹渲染，兼容第一版只存 points 的数据 */
  kind?: DraftKind;
  /** 缺省用墨黑 */
  ink?: DraftInk;
  /** 这一笔画下去时的笔宽（CSS px）；缺省按中号，兼容旧数据 */
  width?: number;
  /** kind='text' 时的文本内容 */
  text?: string;
  /** kind='text' 时的字号（CSS px）；缺省 18 */
  fontSize?: DraftFontSize;
  /** kind='math-*' 时的几何数据（数学坐标，随坐标系缩放/平移） */
  math?: MathShape;
}
