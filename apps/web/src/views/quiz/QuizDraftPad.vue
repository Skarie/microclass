<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import Icon from '@/components/Icon.vue';
import QuizDraftToolbar from './QuizDraftToolbar.vue';
import { useDraftCanvas, type DraftTool } from '@/composables/use-draft-canvas';
import type { DraftStroke } from '@/composables/use-quiz-draft';

/**
 * 题目旁草稿面板：桌面右侧滑出，移动端底部抽屉（约 55vh）。
 * 画板只画当前题的笔画；换题由父级切换传入的 strokes，内容本身不销毁。
 */
const props = defineProps<{
  open: boolean;
  questionId: number;
  index: number;
  strokes: DraftStroke[];
  canUndo: boolean;
}>();

const emit = defineEmits<{
  close: [];
  replace: [strokes: DraftStroke[]];
  undo: [];
  clear: [];
}>();

const panel = ref<HTMLElement | null>(null);
const canvas = ref<HTMLCanvasElement | null>(null);
const stage = ref<HTMLElement | null>(null);

const { tool, drawing, down, move, finish, cancel } = useDraftCanvas({
  canvas,
  stage,
  open: computed(() => props.open),
  strokes: () => props.strokes,
  commit: (next) => emit('replace', next),
});

const empty = computed(() => props.strokes.length === 0 && !drawing.value);

function selectTool(next: DraftTool): void {
  tool.value = next;
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && props.open) emit('close');
}

watch(
  () => props.open,
  (open) => {
    if (open) void nextTick(() => panel.value?.focus());
  },
);

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <Teleport to="body">
    <Transition name="draft">
      <div v-if="open" class="draft" :data-strokes="strokes.length" :data-question-id="questionId">
        <div class="draft__backdrop" @click="emit('close')" />

        <aside ref="panel" class="draft__panel" role="dialog" aria-labelledby="quiz-draft-title" tabindex="-1">
          <header class="draft__head">
            <div class="draft__heading">
              <span id="quiz-draft-title" class="draft__title">草稿</span>
              <span class="draft__meta">第 {{ index + 1 }} 题 · 仅本次会话</span>
            </div>
            <button class="draft__close" type="button" aria-label="关闭草稿" @click="emit('close')">
              <Icon name="close" :size="16" />
            </button>
          </header>

          <QuizDraftToolbar
            :key="questionId"
            :tool="tool"
            :can-undo="canUndo"
            :can-clear="strokes.length > 0"
            @select-tool="selectTool"
            @undo="emit('undo')"
            @clear="emit('clear')"
          />

          <div
            ref="stage"
            class="draft__stage"
            :class="{ 'draft__stage--erase': tool === 'eraser' }"
            role="application"
            aria-label="草稿画板"
            tabindex="0"
          >
            <canvas
              ref="canvas"
              class="draft__canvas"
              @pointerdown="down"
              @pointermove="move"
              @pointerup="finish"
              @pointercancel="cancel"
            />
            <p v-if="empty" class="draft__empty">在画板上手写演算</p>
          </div>

          <p class="draft__hint">切换题目自动保留 · 刷新页面后清空</p>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.draft {
  position: fixed;
  inset: 0;
  z-index: var(--mc-z-modal);
  pointer-events: none;
}
.draft__backdrop {
  display: none;
}
.draft__panel {
  position: fixed;
  top: calc(var(--mc-topbar-height) + var(--mc-space-12) + var(--mc-space-6));
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  width: clamp(360px, 27vw, 420px);
  border: 1px solid var(--mc-border);
  border-right: 0;
  border-radius: var(--mc-radius-xs) 0 0 0;
  background: var(--mc-bg-elevated);
  box-shadow: var(--mc-shadow-lg);
  pointer-events: auto;
}
.draft__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--mc-space-3);
  padding: var(--mc-space-4) var(--mc-space-5);
  border-bottom: 1px solid var(--mc-border);
}
.draft__heading {
  display: flex;
  flex-direction: column;
  gap: var(--mc-space-1);
  min-width: 0;
}
.draft__title {
  color: var(--mc-text);
  font-size: var(--mc-text-md);
  font-weight: var(--mc-font-semibold);
}
.draft__meta {
  color: var(--mc-text-muted);
  font-size: var(--mc-text-xs);
}
.draft__close {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: var(--mc-radius-pill);
  background: transparent;
  color: var(--mc-text-muted);
  cursor: pointer;
  transition: var(--mc-transition-colors);
}
.draft__close:hover {
  background: var(--mc-bg-hover);
  color: var(--mc-text);
}
.draft__close:focus-visible,
.draft__stage:focus-visible {
  outline: var(--mc-focus-ring-width) solid var(--mc-primary);
  outline-offset: var(--mc-focus-ring-offset);
}
.draft__stage {
  position: relative;
  flex: 1;
  min-height: 0;
  margin: 0 var(--mc-space-5) var(--mc-space-3);
  border: 1px solid var(--mc-border-strong);
  border-radius: var(--mc-radius-xs);
  background: var(--mc-bg-elevated);
  overflow: hidden;
  touch-action: none;
}
.draft__canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: crosshair;
}
.draft__stage--erase .draft__canvas {
  cursor: cell;
}
.draft__empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  color: var(--mc-text-muted);
  font-size: var(--mc-text-xs);
  pointer-events: none;
  user-select: none;
}
.draft__hint {
  margin: 0;
  padding: 0 var(--mc-space-5) var(--mc-space-4);
  color: var(--mc-text-muted);
  font-size: var(--mc-text-xs);
}
.draft-enter-active,
.draft-leave-active {
  transition: opacity var(--mc-duration-slow) var(--mc-ease);
}
.draft-enter-active .draft__panel,
.draft-leave-active .draft__panel {
  transition: transform var(--mc-duration-slow) var(--mc-ease-out);
}
.draft-enter-from,
.draft-leave-to {
  opacity: 0;
}
.draft-enter-from .draft__panel,
.draft-leave-to .draft__panel {
  transform: translateX(100%);
}

@media (max-width: 1023px) {
  .draft {
    display: flex;
    align-items: flex-end;
  }
  .draft__backdrop {
    display: block;
    position: absolute;
    inset: 0;
    background: var(--mc-overlay);
    pointer-events: auto;
    touch-action: none;
  }
  .draft__panel {
    position: relative;
    top: auto;
    right: auto;
    bottom: auto;
    width: 100%;
    height: 55vh;
    height: 55dvh;
    border: 1px solid var(--mc-border);
    border-bottom: 0;
    border-radius: var(--mc-radius-lg) var(--mc-radius-lg) 0 0;
    box-shadow: var(--mc-shadow-xl);
    padding-bottom: env(safe-area-inset-bottom);
  }
  .draft__head {
    padding: var(--mc-space-2) var(--mc-space-4) var(--mc-space-3);
  }
  .draft__close {
    width: var(--mc-touch-target-mobile);
    height: var(--mc-touch-target-mobile);
  }
  .draft__stage {
    margin: 0 var(--mc-space-4) var(--mc-space-2);
  }
  .draft__hint {
    padding: 0 var(--mc-space-4) var(--mc-space-3);
  }
  .draft-enter-from .draft__panel,
  .draft-leave-to .draft__panel {
    transform: translateY(100%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .draft-enter-active,
  .draft-leave-active,
  .draft-enter-active .draft__panel,
  .draft-leave-active .draft__panel {
    transition: none;
  }
}
</style>
