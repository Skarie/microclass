<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import Icon from '@/components/Icon.vue';
import QuizDraftModeSwitch from './QuizDraftModeSwitch.vue';
import QuizDraftSurface from './QuizDraftSurface.vue';
import QuizDraftToolbar from './QuizDraftToolbar.vue';
import { useDraft } from '@/composables/use-draft-context';

/**
 * 侧边草稿：桌面右侧滑出，移动端底部抽屉（约 55vh）。
 * 画板只画当前题的笔画；换题由 store 切 currentId，数据本身不销毁。
 * 这里只负责外壳（位置、标题、关闭），工具条与画板各自从 store 取状态。
 */
const props = defineProps<{
  open: boolean;
  /** 当前题序号（0 起），只用于标题 */
  index: number;
}>();

const { strokes, close } = useDraft();

const panel = ref<HTMLElement | null>(null);

watch(
  () => props.open,
  (open) => {
    if (open) void nextTick(() => panel.value?.focus());
  },
);
</script>

<template>
  <Teleport to="body">
    <Transition name="draft">
      <div v-if="open" class="draft" data-draft-pad>
        <div class="draft__backdrop" @click="close" />

        <aside ref="panel" class="draft__panel" role="dialog" aria-labelledby="quiz-draft-title" tabindex="-1">
          <header class="draft__head">
            <div class="draft__heading">
              <span id="quiz-draft-title" class="draft__title">草稿</span>
              <span class="draft__meta">第 {{ index + 1 }} 题 · 仅本次会话</span>
            </div>
            <button class="draft__close" type="button" aria-label="关闭草稿" @click="close">
              <Icon name="close" :size="16" />
            </button>
          </header>

          <div class="draft__mode">
            <QuizDraftModeSwitch />
          </div>

          <QuizDraftToolbar />

          <QuizDraftSurface
            variant="pad"
            :label="`第 ${index + 1} 题草稿画板`"
            hint="在画板上手写演算，或用直线／矩形／圆作图"
          />

          <p class="draft__hint">切换题目自动保留 · 刷新页面后清空（{{ strokes.length }} 笔）</p>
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
  padding: var(--mc-space-4) var(--mc-space-5) var(--mc-space-3);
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
.draft__close:focus-visible {
  outline: var(--mc-focus-ring-width) solid var(--mc-primary);
  outline-offset: var(--mc-focus-ring-offset);
}
.draft__mode {
  padding: 0 var(--mc-space-5);
}
.draft__hint {
  margin: 0;
  padding: 0 var(--mc-space-5) var(--mc-space-4);
  color: var(--mc-text-muted);
  font-size: var(--mc-text-xs);
}
.draft__panel:focus-visible {
  outline: none;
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
    padding: var(--mc-space-2) var(--mc-space-4) var(--mc-space-2);
  }
  .draft__close {
    width: var(--mc-touch-target-mobile);
    height: var(--mc-touch-target-mobile);
  }
  .draft__mode {
    padding: 0 var(--mc-space-4) var(--mc-space-1);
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
