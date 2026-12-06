<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue';
import { draftToScreen } from '@/composables/draft-view';
import { useDraft } from '@/composables/use-draft-context';
import type { DraftFontSize, DraftInk, DraftPoint } from '@/composables/use-quiz-draft';

/**
 * 就地文字输入框：点画布后在落点上方出现，Enter / 点空白确认，Esc 取消。
 *
 * 位置按「视图逆变换的逆运算」算出，缩放后落字仍在指针处；输入框字号也乘当前倍率，
 * 让用户在 200% 下看到的大小和最终落笔一致。颜色跟随当前墨色（白板下自动换成纸面深墨）。
 */
const props = defineProps<{ point: DraftPoint; fontSize: DraftFontSize; ink: DraftInk }>();
const emit = defineEmits<{ confirm: [text: string]; cancel: [] }>();

const { view } = useDraft();
const value = ref('');
const input = ref<HTMLInputElement | null>(null);
const settled = ref(false);
const position = ref({ left: 0, top: 0 });

const INK_VAR: Record<DraftInk, string> = {
  black: 'var(--mc-ink-black)',
  red: 'var(--mc-ink-red)',
  blue: 'var(--mc-ink-blue)',
  green: 'var(--mc-ink-green)',
};

const sizePx = computed(() => Math.round(props.fontSize * view.value.zoom));
const color = computed(() => INK_VAR[props.ink]);
const widthPx = computed(() => Math.min(420, Math.max(120, value.value.length * sizePx.value * 0.7 + 28)));

function place(): void {
  const el = document.querySelector<HTMLCanvasElement>('[data-draft-canvas]');
  const rect = el?.getBoundingClientRect();
  if (!rect || rect.width === 0) return;
  const at = draftToScreen(props.point, rect, view.value);
  const left = Math.min(rect.left + at.x, window.innerWidth - 140);
  const top = Math.min(rect.top + at.y, window.innerHeight - 56);
  position.value = { left: Math.max(8, left), top: Math.max(8, top) };
}

function confirm(): void {
  if (settled.value) return;
  settled.value = true;
  emit('confirm', value.value);
}

function cancel(): void {
  if (settled.value) return;
  settled.value = true;
  emit('cancel');
}

function onBlur(): void {
  // 点空白 / 点工具条都算确认；Esc 已经把 settled 置 true，不会再落字
  if (!settled.value) confirm();
}

onMounted(() => {
  place();
  void nextTick(() => input.value?.focus());
});
</script>

<template>
  <input
    ref="input"
    v-model="value"
    class="draft-text-input"
    type="text"
    aria-label="文字标注输入"
    placeholder="输入文字"
    autocomplete="off"
    :style="{
      left: `${position.left}px`,
      top: `${position.top}px`,
      width: `${widthPx}px`,
      fontSize: `${sizePx}px`,
      color,
      borderColor: color,
    }"
    @keydown.enter.prevent="confirm"
    @keydown.esc.stop.prevent="cancel"
    @blur="onBlur"
  />
</template>

<style scoped>
.draft-text-input {
  position: fixed;
  z-index: calc(var(--mc-z-modal) + 3);
  box-sizing: border-box;
  height: auto;
  padding: var(--mc-space-1);
  border: 1px dashed currentColor;
  border-radius: var(--mc-radius-xs);
  background: var(--mc-bg-elevated);
  box-shadow: var(--mc-shadow-md);
  font-family: var(--mc-font-sans);
  font-weight: var(--mc-font-semibold);
  line-height: var(--mc-leading-tight);
}

.draft-text-input::placeholder {
  color: var(--mc-text-muted);
}

.draft-text-input:focus-visible {
  outline: var(--mc-focus-ring-width) solid var(--mc-primary);
  outline-offset: var(--mc-focus-ring-offset);
}
</style>
