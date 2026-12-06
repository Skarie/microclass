import { ref } from 'vue';

/**
 * 草稿层内的一次性提示（导出成功 / 移动端长按保存）。
 *
 * 模块级单例：同一时间只可能有一块批注层，提示不需要按题存；
 * 定时器在同一处收口，避免连点导出时旧定时器把新提示提前清掉。
 */
export const draftNotice = ref('');

let timer: ReturnType<typeof setTimeout> | undefined;

export function notifyDraft(message: string, ms = 4500): void {
  draftNotice.value = message;
  if (timer !== undefined) clearTimeout(timer);
  timer = setTimeout(() => {
    draftNotice.value = '';
    timer = undefined;
  }, ms);
}

export function clearDraftNotice(): void {
  if (timer !== undefined) clearTimeout(timer);
  timer = undefined;
  draftNotice.value = '';
}
