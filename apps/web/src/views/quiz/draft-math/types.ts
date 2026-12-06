/**
 * 数学画板共享类型：状态层（composable）、渲染层、面板各自 import，避免循环依赖。
 * 纯类型文件，运行时没有任何副作用。
 */

import type { DraftStroke } from '../../../composables/use-quiz-draft';
import type { MathPoint } from './geometry';
import type { ExprNode } from './parser';

/** 一条函数：source 是用户输入，node 是解析后的 AST（非法时 null + error） */
export interface MathFunction {
  id: number;
  source: string;
  /** 颜色槽位 0~4 → --mc-chart-1..5 */
  color: number;
  visible: boolean;
  node: ExprNode | null;
  error: string | null;
}

export interface MathAxes {
  enabled: boolean;
  /** 网格档位：1× / 2× / 4×，单位像素 24 / 48 / 96 */
  scale: number;
}

export interface MathParams {
  a: number;
  b: number;
  c: number;
}

export interface CirclePreview {
  center: MathPoint;
  radius: number;
}

export interface MathColors {
  grid: string;
  axis: string;
  label: string;
  halo: string;
  shape: string;
  select: string;
  functions: string[];
}

export interface MathScene {
  axes: MathAxes;
  functions: MathFunction[];
  params: MathParams;
  /** 已入库的几何对象（kind 以 math- 开头） */
  shapes: DraftStroke[];
  selected: DraftStroke | null;
  preview: CirclePreview | null;
  colors: MathColors;
}

/** 圆的构造结果：文本面板与画布拖拽共用 */
export interface CircleInput {
  center: MathPoint;
  radius: number;
  radiusValue: number;
  radiusUnit: 'unit' | 'px';
}
