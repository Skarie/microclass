import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, watchEffect, type Ref } from 'vue';
import type { DraftStore } from './use-draft-context';

/**
 * 移动题图：在批注画布上拖动 / 缩放题目里的图片。
 *
 * 事件穿透方式：**不**把画布设成 pointer-events:none。那样虽然拖图最省事，但题干里的
 * 链接、选项、按钮会一起变回可点，批注期间误触的代价太大。这里在画布上做「矩形命中转发」：
 * 指针落在某张 img 的 boundingClientRect 里才进入拖图状态，其余位置画布照旧不响应。
 *
 * 变换落在 img 的内联 transform 上（不改布局、不改题目数据），按题存在 use-quiz-image-shifts；
 * 退出批注不重置（用户可能想保留调整后的图继续答题），刷新页面即回原样。
 */

const PANEL_WIDTH = 176;
const PANEL_HEIGHT = 44;
const PANEL_GAP = 8;

interface Options {
  store: DraftStore;
  questionId: Ref<number | null>;
}

export function useDraftImageMove({ store, questionId }: Options) {
  const selectedKey = ref<number | null>(null);
  const dragging = ref(false);
  const panel = ref({ left: 8, top: 8 });

  const active = computed(() => store.open.value && store.tool.value === 'move');
  const percent = computed(() => Math.round(shiftOf(selectedKey.value).scale * 100) || 100);

  let drag: { key: number; startX: number; startY: number; baseX: number; baseY: number } | null = null;
  let canvasEl: HTMLCanvasElement | null = null;

  function shiftOf(key: number | null) {
    return key === null ? { dx: 0, dy: 0, scale: 1 } : store.imageShiftOf(questionId.value, key);
  }

  function images(): HTMLImageElement[] {
    return [...document.querySelectorAll<HTMLImageElement>('#quiz-question img')];
  }

  function positionPanel(): void {
    const key = selectedKey.value;
    if (key === null || !active.value) return;
    const rect = images()[key]?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const maxLeft = Math.max(8, window.innerWidth - PANEL_WIDTH - 8);
    const left = Math.min(Math.max(8, rect.left + rect.width / 2 - PANEL_WIDTH / 2), maxLeft);
    let top = rect.bottom + PANEL_GAP;
    if (top + PANEL_HEIGHT > window.innerHeight - PANEL_GAP) {
      top = Math.max(8, rect.top - PANEL_HEIGHT - PANEL_GAP);
    }
    panel.value = { left, top };
  }

  /** 把当前题的变换与选中框写回 DOM；未变形的图片清掉内联 transform，避免多余层叠上下文 */
  function apply(): void {
    const list = images();
    const unclipped = new Set<Element>();
    list.forEach((img, key) => {
      const shift = shiftOf(key);
      const moved = shift.dx !== 0 || shift.dy !== 0 || shift.scale !== 1;
      img.style.transform = moved
        ? `translate(${Math.round(shift.dx)}px, ${Math.round(shift.dy)}px) scale(${shift.scale})`
        : '';
      img.style.transformOrigin = 'center center';
      // 题图拖出题卡后要盖在答题卡/选项之上：position:relative + z-index 让它参与页面层叠，
      // 否则 sticky 的答题卡会盖住它（看起来像"只能在题卡里移动"）。退出批注仍保留。
      img.style.position = moved ? 'relative' : '';
      img.style.zIndex = moved ? '30' : '';
      img.style.touchAction = active.value ? 'none' : '';
      img.style.cursor = active.value ? 'grab' : '';
      img.style.outline = active.value && selectedKey.value === key ? '2px solid var(--mc-primary)' : '';
      img.style.outlineOffset = '2px';
      img.dataset.draftImage = String(key);
      // 题干富文本的图在 `.rich`（overflow-x:auto）里：不解除裁切，translate 出去就被切掉
      if (moved) {
        const host = img.closest('.rich');
        if (host) unclipped.add(host);
      }
    });
    for (const host of document.querySelectorAll('#quiz-question .rich[data-draft-unclipped]')) {
      if (!unclipped.has(host)) host.removeAttribute('data-draft-unclipped');
    }
    for (const host of unclipped) host.setAttribute('data-draft-unclipped', 'true');
    positionPanel();
  }

  function imageAt(x: number, y: number): { key: number } | null {
    const list = images();
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const rect = list[i]?.getBoundingClientRect();
      if (!rect || rect.width === 0) continue;
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return { key: i };
    }
    return null;
  }

  function onPointerMove(event: PointerEvent): void {
    if (!drag) return;
    event.preventDefault();
    store.setImageShift(questionId.value, drag.key, {
      dx: drag.baseX + (event.clientX - drag.startX),
      dy: drag.baseY + (event.clientY - drag.startY),
    });
  }

  function endDrag(): void {
    if (!drag) return;
    drag = null;
    dragging.value = false;
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', endDrag);
    window.removeEventListener('pointercancel', endDrag);
    apply();
  }

  function onCanvasPointerDown(event: PointerEvent): void {
    if (!active.value) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const hit = imageAt(event.clientX, event.clientY);
    if (!hit) return;
    event.preventDefault();
    event.stopPropagation();
    selectedKey.value = hit.key;
    const current = shiftOf(hit.key);
    drag = {
      key: hit.key,
      startX: event.clientX,
      startY: event.clientY,
      baseX: current.dx,
      baseY: current.dy,
    };
    dragging.value = true;
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    apply();
  }

  function syncCanvas(): void {
    const next = active.value ? document.querySelector<HTMLCanvasElement>('[data-draft-canvas]') : null;
    if (canvasEl && canvasEl !== next) canvasEl.removeEventListener('pointerdown', onCanvasPointerDown, true);
    if (next && next !== canvasEl) next.addEventListener('pointerdown', onCanvasPointerDown, true);
    canvasEl = next;
  }

  function zoom(factor: number): void {
    const key = selectedKey.value;
    if (key === null) return;
    store.zoomImage(questionId.value, key, factor);
  }

  function onDragStart(event: DragEvent): void {
    if (active.value && (event.target as HTMLElement | null)?.tagName === 'IMG') event.preventDefault();
  }

  /** 键盘替代路径：选中图片后方向键平移（Shift 加速），不强迫用户必须拖拽 */
  function onKeydown(event: KeyboardEvent): void {
    const key = event.key;
    if (!active.value || selectedKey.value === null) return;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key)) return;
    event.preventDefault();
    const step = event.shiftKey ? 32 : 8;
    const dx = key === 'ArrowLeft' ? -step : key === 'ArrowRight' ? step : 0;
    const dy = key === 'ArrowUp' ? -step : key === 'ArrowDown' ? step : 0;
    const current = shiftOf(selectedKey.value);
    store.setImageShift(questionId.value, selectedKey.value, {
      dx: current.dx + dx,
      dy: current.dy + dy,
    });
  }

  const onResize = (): void => positionPanel();

  watchEffect(
    () => {
      // 依赖：变换表 / 工具 / 题号 / 选中项；DOM 更新后再落样式
      void store.imageShifts.value;
      void store.tool.value;
      void store.open.value;
      void selectedKey.value;
      void questionId.value;
      void nextTick(apply);
    },
    { flush: 'post' },
  );

  watch(
    active,
    () => {
      if (!active.value) selectedKey.value = null;
      void nextTick(() => {
        syncCanvas();
        // 键盘/触屏用户未必会先"点一下图片"：进移动题图自动选第一张，缩放条与方向键立即可用
        if (active.value && selectedKey.value === null && images().length > 0) selectedKey.value = 0;
        apply();
      });
    },
    { flush: 'post' },
  );

  watch(questionId, () => {
    selectedKey.value = null;
    void nextTick(apply);
  });

  onMounted(() => {
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeydown);
    document.addEventListener('dragstart', onDragStart, true);
    void nextTick(() => {
      syncCanvas();
      apply();
    });
  });

  onBeforeUnmount(() => {
    endDrag();
    window.removeEventListener('resize', onResize);
    window.removeEventListener('keydown', onKeydown);
    document.removeEventListener('dragstart', onDragStart, true);
    canvasEl?.removeEventListener('pointerdown', onCanvasPointerDown, true);
    canvasEl = null;
  });

  return { active, selectedKey, dragging, panel, percent, zoom };
}
