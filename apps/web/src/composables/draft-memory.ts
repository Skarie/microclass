import type { DraftFontSize, DraftInk, DraftTool, DraftWidth, EraseMode } from './use-quiz-draft';

/**
 * 工具记忆：本次会话内记住上次用的工具 / 笔宽 / 颜色 / 橡皮模式 / 字号。
 *
 * 为什么放模块级变量而不是 localStorage：草稿本身是「刷新即清」的演算纸，
 * 切题、退出批注、去别的页面再回来都不该把工具打回默认；刷新页面才重置。
 * 模块级状态正好是「SPA 会话」的生命周期：路由切换还在，整页刷新就没了。
 * 也刻意不写任何本地存储（与草稿不落地的口径一致）。
 */

export interface DraftMemory {
  tool: DraftTool;
  ink: DraftInk;
  width: DraftWidth;
  eraseMode: EraseMode;
  fontSize: DraftFontSize;
}

export const DRAFT_MEMORY_DEFAULTS: DraftMemory = {
  tool: 'pen',
  ink: 'black',
  width: 'medium',
  eraseMode: 'stroke',
  fontSize: 18,
};

let memory: DraftMemory = { ...DRAFT_MEMORY_DEFAULTS };

export function readDraftMemory(): DraftMemory {
  return { ...memory };
}

export function patchDraftMemory(patch: Partial<DraftMemory>): void {
  memory = { ...memory, ...patch };
}

/** 单测用：把会话记忆恢复默认（生产代码不调用，刷新即等价于重置） */
export function resetDraftMemory(): void {
  memory = { ...DRAFT_MEMORY_DEFAULTS };
}
