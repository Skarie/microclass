import { computed, onBeforeUnmount, onMounted, ref, type Ref } from 'vue';
import { clampPan, clampZoom, screenToDraft, zoomAround, type DraftRectLike, type DraftView } from './draft-view';
import type { DraftBox } from './draft-geometry';
import type { DraftStore } from './use-draft-context';

/**
 * 画布手势：双指捏合缩放 / 双指平移、Ctrl(⌘)+滚轮缩放、空格+拖动平移、中键拖动。
 *
 * 只改视图，不改笔画：缩放围绕手指/光标焦点做逆变换，落笔由主画布按同一逆变换映射，
 * 所以缩放到 200% 后在指针下画的那一笔，复位后仍在原来的归一化位置。
 *
 * 指针记录放在这一层：第二根手指落下时回调 `onInterrupt`，让主画布丢弃刚开始的那一笔，
 * 避免「捏合缩放时顺手画了一条线」。
 */

interface Options {
  canvas: Ref<HTMLCanvasElement | null>;
  store: DraftStore;
  /** 双指落下时打断当前笔画 */
  onInterrupt: () => void;
}

interface Point {
  x: number;
  y: number;
}

function rectOf(canvas: HTMLCanvasElement | null): DraftRectLike | null {
  const rect = canvas?.getBoundingClientRect();
  if (!rect || rect.width === 0 || rect.height === 0) return null;
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

function boxOf(rect: DraftRectLike): DraftBox {
  return { width: rect.width, height: rect.height };
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function useDraftGesture({ canvas, store, onInterrupt }: Options) {
  const spaceHeld = ref(false);
  const panning = ref(false);
  const panMode = computed(() => spaceHeld.value || panning.value);
  const pointers = new Map<number, Point>();
  let pinch: { distance: number; mid: Point; view: DraftView } | null = null;
  let pan: { start: Point; view: DraftView } | null = null;

  function firstPair(): [Point, Point] | null {
    const values = [...pointers.values()];
    const a = values[0];
    const b = values[1];
    return a && b ? [a, b] : null;
  }

  function startPinch(): void {
    const pair = firstPair();
    if (!pair) return;
    pinch = {
      distance: Math.max(1, distance(pair[0], pair[1])),
      mid: midpoint(pair[0], pair[1]),
      view: store.view.value,
    };
    pan = null;
    panning.value = false;
  }

  function movePinch(): void {
    const pair = firstPair();
    const rect = rectOf(canvas.value);
    if (!pair || !pinch || !rect) return;
    const mid = midpoint(pair[0], pair[1]);
    const box = boxOf(rect);
    // 以「起始焦点下的归一化点」为锚，把它钉在当前双指中点，缩放和平移同时成立
    const anchor = screenToDraft(pinch.mid.x, pinch.mid.y, rect, pinch.view);
    const zoom = clampZoom(pinch.view.zoom * (distance(pair[0], pair[1]) / pinch.distance));
    store.setView(
      clampPan(
        {
          zoom,
          panX: mid.x - rect.left - zoom * anchor.x * box.width,
          panY: mid.y - rect.top - zoom * anchor.y * box.height,
        },
        box,
      ),
    );
  }

  /** 返回 true = 这次按下被手势消费，主画布不要开始落笔 */
  function begin(event: PointerEvent): boolean {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size >= 2) {
      onInterrupt();
      startPinch();
      return true;
    }
    const panButton = event.pointerType === 'mouse' && (event.button === 1 || (spaceHeld.value && event.button === 0));
    if (!panButton) return false;
    event.preventDefault();
    pan = { start: { x: event.clientX, y: event.clientY }, view: store.view.value };
    panning.value = true;
    canvas.value?.setPointerCapture(event.pointerId);
    return true;
  }

  function move(event: PointerEvent): boolean {
    if (!pointers.has(event.pointerId)) return false;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size >= 2) {
      if (!pinch) startPinch();
      movePinch();
      return true;
    }
    if (!pan) return false;
    const rect = rectOf(canvas.value);
    if (!rect) return true;
    const dx = event.clientX - pan.start.x;
    const dy = event.clientY - pan.start.y;
    store.setView(clampPan({ zoom: pan.view.zoom, panX: pan.view.panX + dx, panY: pan.view.panY + dy }, boxOf(rect)));
    return true;
  }

  /** 返回 true = 抬手被手势消费，主画布不要提交笔画 */
  function end(event: PointerEvent): boolean {
    if (!pointers.has(event.pointerId)) return false;
    pointers.delete(event.pointerId);
    if (pinch) {
      if (pointers.size < 2) pinch = null;
      return true;
    }
    if (pan) {
      pan = null;
      panning.value = false;
      return true;
    }
    return false;
  }

  function wheel(event: WheelEvent): void {
    if (!(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    const rect = rectOf(canvas.value);
    if (!rect) return;
    const factor = Math.min(4, Math.max(0.25, Math.exp(-event.deltaY * 0.0015)));
    const focal = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    store.setView(zoomAround(store.view.value, store.view.value.zoom * factor, focal, boxOf(rect)));
  }

  function isTypingTarget(target: EventTarget | null): boolean {
    const el = target as HTMLElement | null;
    if (!el) return false;
    if (el.isContentEditable) return true;
    return ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(el.tagName);
  }

  function onKeydown(event: KeyboardEvent): void {
    if (event.code !== 'Space' || event.repeat || isTypingTarget(event.target)) return;
    spaceHeld.value = true;
    event.preventDefault();
  }

  function onKeyup(event: KeyboardEvent): void {
    if (event.code === 'Space') spaceHeld.value = false;
  }

  function onBlur(): void {
    spaceHeld.value = false;
  }

  function cancel(): void {
    pointers.clear();
    pinch = null;
    pan = null;
    panning.value = false;
  }

  onMounted(() => {
    window.addEventListener('keydown', onKeydown);
    window.addEventListener('keyup', onKeyup);
    window.addEventListener('blur', onBlur);
    canvas.value?.addEventListener('wheel', wheel, { passive: false });
  });

  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeydown);
    window.removeEventListener('keyup', onKeyup);
    window.removeEventListener('blur', onBlur);
    canvas.value?.removeEventListener('wheel', wheel);
  });

  return { spaceHeld, panning, panMode, begin, move, end, cancel };
}
