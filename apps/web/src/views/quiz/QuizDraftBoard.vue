<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';
import Icon from '@/components/Icon.vue';
import RichText from '@/components/RichText.vue';
import QuizDraftSurface from './QuizDraftSurface.vue';
import QuizDraftToolbar from './QuizDraftToolbar.vue';
import { useDraft } from '@/composables/use-draft-context';

/**
 * 全屏白板：需要大块演算空间时把当前题的画布铺满整屏。
 *
 * 覆盖层盖住顶栏与底部操作条（modal 层），题干留在顶部当参照文字——
 * 不复制一份题干数据，直接渲染同一份 stem。Esc / 右上角按钮退出，
 * 退出后回到进入白板前的那个模式（侧边或批注），笔画一直在 store 里。
 */
const props = defineProps<{
  /** 当前题序号（0 起） */
  index: number;
  /** 题干原文，作参照 */
  stem: string;
}>();

const { toggleBoard } = useDraft();

/* 白板打开时锁住页面滚动，避免退出后位置漂走；关闭时还原 */
let previousOverflow = '';
onMounted(() => {
  previousOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
});
onBeforeUnmount(() => {
  document.body.style.overflow = previousOverflow;
});
</script>

<template>
  <Teleport to="body">
    <div class="board" data-draft-board role="dialog" aria-modal="true" aria-labelledby="draft-board-title">
      <header class="board__bar">
        <div class="board__head">
          <span id="draft-board-title" class="board__title">全屏白板</span>
          <span class="board__meta">第 {{ props.index + 1 }} 题 · 笔画仍在本次会话里</span>
          <button
            class="board__exit"
            type="button"
            aria-label="退出全屏白板（Esc）"
            aria-keyshortcuts="Escape"
            @click="toggleBoard"
          >
            <Icon name="shrink" :size="14" />
            <span>退出白板</span>
          </button>
        </div>

        <div class="board__ref">
          <span class="board__ref-label">题干参照</span>
          <RichText class="board__stem" :text="props.stem" />
        </div>
      </header>

      <div class="board__tools">
        <QuizDraftToolbar />
      </div>

      <QuizDraftSurface variant="board" :label="`第 ${props.index + 1} 题白板画布`" autofocus />
    </div>
  </Teleport>
</template>

<style scoped>
.board {
  position: fixed;
  inset: 0;
  z-index: var(--mc-z-modal);
  display: flex;
  flex-direction: column;
  background: var(--mc-bg);
  animation: board-in var(--mc-duration) var(--mc-ease-out);
}

.board__bar {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: var(--mc-space-2);
  padding: var(--mc-space-3) var(--mc-space-4) var(--mc-space-2);
  border-bottom: 1px solid var(--mc-border);
  background: var(--mc-bg-elevated);
}

.board__head {
  display: flex;
  align-items: center;
  gap: var(--mc-space-2);
  min-width: 0;
}

.board__title {
  color: var(--mc-text);
  font-size: var(--mc-text-md);
  font-weight: var(--mc-font-semibold);
}

.board__meta {
  color: var(--mc-text-muted);
  font-size: var(--mc-text-xs);
}

.board__exit {
  display: inline-flex;
  align-items: center;
  gap: var(--mc-space-1);
  min-height: 28px;
  margin-left: auto;
  padding: 0 var(--mc-space-2);
  border: 1px solid var(--mc-border-strong);
  border-radius: var(--mc-radius-xs);
  background: var(--mc-bg-elevated);
  color: var(--mc-text-secondary);
  font: inherit;
  font-size: var(--mc-text-xs);
  cursor: pointer;
  white-space: nowrap;
  transition: var(--mc-transition-colors);
}

@media (hover: hover) and (pointer: fine) {
  .board__exit:hover {
    background: var(--mc-bg-hover);
    color: var(--mc-text);
  }
}

.board__exit:focus-visible {
  outline: var(--mc-focus-ring-width) solid var(--mc-primary);
  outline-offset: var(--mc-focus-ring-offset);
}

/* 工具栏与画布之间加一条分隔线：白板底与工具条底同色，不分隔会糊成一片 */
.board__tools {
  flex: none;
  border-bottom: 1px solid var(--mc-border);
}

/* 题干参照：一小块可滚动文字，够看清题意，又不抢画布 */
.board__ref {
  display: flex;
  align-items: flex-start;
  gap: var(--mc-space-2);
  min-width: 0;
}

.board__ref-label {
  flex: none;
  padding-top: 1px;
  color: var(--mc-text-muted);
  font-size: var(--mc-text-xs);
}

.board__stem {
  max-height: 72px;
  min-width: 0;
  overflow-y: auto;
  color: var(--mc-text-secondary);
  font-size: var(--mc-text-xs);
  line-height: var(--mc-leading-snug);
}

@keyframes board-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@media (max-width: 1023px) {
  .board__bar {
    padding: var(--mc-space-2) var(--mc-space-3);
  }

  .board__exit {
    min-height: var(--mc-touch-target-mobile);
    padding: 0 var(--mc-space-3);
    font-size: var(--mc-text-sm);
  }

  .board__stem {
    max-height: 56px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .board {
    animation: none;
  }
}
</style>
