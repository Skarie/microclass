/**
 * 考试成绩复盘页的展示口径（纯函数）：
 * 选项字母、旧版配图 URL、作答/参考答案的可读文本、结果徽标。
 *
 * 从 `ExamResultView` 抽出，题卡拆成独立组件后视图与组件共用同一套口径。
 */
import type { GradedItem, QuestionType } from '@/api/types';

export const EXAM_TYPE_LABEL: Record<QuestionType, string> = {
  single: '单选题',
  multiple: '多选题',
  judge: '判断题',
  fill: '填空题',
  short: '简答题',
};

export function optionLabel(index: number): string {
  return String.fromCharCode(65 + index);
}

/** 旧版「题目配图」入口：题干里已有内联图片（题库导入的题）时不再重复渲染 */
export function legacyImageUrl(item: { qid: number; image_path?: string; stem: string }): string {
  if (!item.image_path) return '';
  if (/!\[[^\]]*\]\(/.test(item.stem)) return '';
  return `/api/v1/question-images/${item.qid}`;
}

/** 选项题的作答/答案都是下标串，展示时转成字母 */
export function lettersOf(raw: string): string {
  if (!raw) return '';
  return raw
    .split(',')
    .map((x) => Number.parseInt(x, 10))
    .filter((x) => !Number.isNaN(x))
    .sort((a, b) => a - b)
    .map((i) => optionLabel(i))
    .join('');
}

export function givenText(item: GradedItem): string {
  if (item.type === 'single' || item.type === 'multiple') {
    const letters = lettersOf(item.given);
    return letters || '（未作答）';
  }
  if (item.type === 'judge') {
    if (item.given === 'T') return '对';
    if (item.given === 'F') return '错';
    return '（未作答）';
  }
  return item.given || '（未作答）';
}

export function answerText(item: GradedItem): string {
  if (item.type === 'single' || item.type === 'multiple') {
    const letters = lettersOf(item.answer);
    return letters ? `${letters}（${item.answer}）` : item.answer;
  }
  if (item.type === 'judge') return item.answer === 'T' ? '对' : item.answer === 'F' ? '错' : item.answer;
  return item.answer;
}

export function isRightOption(item: GradedItem, index: number): boolean {
  if (item.type !== 'single' && item.type !== 'multiple') return false;
  return item.answer.split(',').includes(String(index));
}

export function resultBadgeClass(item: GradedItem): string {
  if (item.correct === true) return 'mc-badge--success';
  if (item.correct === false) return 'mc-badge--danger';
  return 'mc-badge--warning';
}

export function resultBadgeText(item: GradedItem): string {
  if (item.correct === true) return '正确';
  if (item.correct === false) return '错误';
  return '待自评';
}
