<script setup lang="ts">
import { computed } from 'vue';
import Icon from '@/components/Icon.vue';
import QuizDraftActions from './QuizDraftActions.vue';
import QuizDraftEraserModes from './QuizDraftEraserModes.vue';
import QuizDraftFontSizes from './QuizDraftFontSizes.vue';
import QuizDraftHead from './QuizDraftHead.vue';
import QuizDraftModes from './QuizDraftModes.vue';
import QuizDraftPalette from './QuizDraftPalette.vue';
import QuizDraftToast from './QuizDraftToast.vue';
import QuizDraftTools from './QuizDraftTools.vue';
import QuizDraftWidths from './QuizDraftWidths.vue';
import QuizDraftZoom from './QuizDraftZoom.vue';
import { useDraft } from '@/composables/use-draft-context';
import { useDraftMathStore } from '@/composables/use-draft-math-context';

/**
 * 批注工具条：一条浮在画布顶部的面板，主文件只负责「怎么排」。
 *
 * 第六版增加「批注 / 数学」模式切换：数学模式收起画笔工具，只留模式、动作、缩放与退出，
 * 参数都在右侧（移动端底部）的数学面板里，避免工具条在 390 宽叠成三行。
 */
const { tool, board, close } = useDraft();
const math = useDraftMathStore();

/** 笔宽只对画线工具有意义；文字占同一位置显示字号 */
const drawing = computed(() => ['pen', 'line', 'rect', 'circle', 'curve'].includes(tool.value));
const annotate = computed(() => math.mode.value === 'annotate');
</script>

<template>
  <div
    class="draft-bar"
    :class="{ 'draft-bar--board': board }"
    :data-draft-toolbar="''"
    :data-draft-mode="math.mode.value"
    :data-draft-paper="board || undefined"
    role="toolbar"
    aria-label="批注工具"
  >
    <QuizDraftHead />

    <div v-if="annotate" class="draft-bar__row draft-bar__row--tools">
      <QuizDraftTools class="draft-bar__tools" />
    </div>

    <div class="draft-bar__row draft-bar__row--edit">
      <QuizDraftModes class="draft-bar__modes" />
      <template v-if="annotate">
        <QuizDraftFontSizes v-if="tool === 'text'" class="draft-bar__variant" />
        <QuizDraftWidths v-else-if="drawing" class="draft-bar__variant" />
        <QuizDraftEraserModes v-else-if="tool === 'eraser'" class="draft-bar__variant" />
        <p v-else class="draft-bar__variant draft-bar__move-hint">
          <Icon name="move" :size="14" />
          <span>拖动图片</span>
        </p>
        <QuizDraftPalette class="draft-bar__palette" />
      </template>
      <p v-else class="draft-bar__variant draft-bar__move-hint draft-bar__math-hint">
        <Icon name="trending-up" :size="14" />
        <span>数学画板 · 参数在面板里</span>
      </p>
      <QuizDraftActions class="draft-bar__actions" />
      <QuizDraftZoom class="draft-bar__zoom" />
      <button
        class="mc-btn mc-btn--primary mc-btn--sm draft-bar__exit"
        type="button"
        aria-label="退出批注"
        title="退出批注（Esc）"
        @click="close"
      >
        <Icon name="close" :size="14" />
        <span class="draft-bar__exit-text">退出</span>
      </button>
    </div>

    <QuizDraftToast />
  </div>
</template>

<style scoped>
/* 浮层：贴顶栏下方 12px，不透明底 + 一档阴影；进出不抢焦点 */
.draft-bar {
  position: fixed;
  top: calc(var(--mc-topbar-height) + var(--mc-space-3));
  left: 50%;
  z-index: calc(var(--mc-z-modal) + 2);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--mc-space-2);
  /* 比题头略宽：8 工具 + 字号 + 动作 + 缩放 + 退出在 1440 仍是一行 */
  width: min(1240px, calc(100vw - var(--mc-space-6)));
  padding: var(--mc-space-2) var(--mc-space-3);
  border: 1px solid var(--mc-border-strong);
  border-radius: var(--mc-radius-lg);
  background: var(--mc-bg-elevated);
  box-shadow: var(--mc-shadow-lg);
  transform: translateX(-50%);
}
.draft-bar--board {
  top: var(--mc-space-3);
}

/* 桌面把两行外壳拆平，视觉上仍是一条横条；顺序用 order 排成 提示/工具/字号/色/动作/缩放/退出 */
.draft-bar__row {
  display: contents;
}
.draft-bar__modes {
  order: 0;
}
.draft-bar__tools {
  order: 1;
}
.draft-bar__variant {
  order: 2;
}
.draft-bar__move-hint {
  display: inline-flex;
  align-items: center;
  gap: var(--mc-space-1);
  margin: 0;
  color: var(--mc-text-secondary);
  font-size: var(--mc-text-xs);
  white-space: nowrap;
}
.draft-bar__palette {
  order: 3;
}
.draft-bar__actions {
  order: 4;
}
.draft-bar__zoom {
  order: 5;
}
.draft-bar__exit {
  order: 6;
}

@media (max-width: 1279px) {
  .draft-bar__move-hint span {
    display: none;
  }
}

@media (max-width: 1023px) {
  .draft-bar {
    top: calc(var(--mc-topbar-height) + var(--mc-space-2));
    right: var(--mc-space-2);
    left: var(--mc-space-2);
    width: auto;
    max-width: none;
    padding: var(--mc-space-2);
    transform: none;
  }
  .draft-bar--board {
    top: var(--mc-space-2);
  }
  .draft-bar__row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--mc-space-2);
    width: 100%;
  }
  /* 8 个 44px 工具 + 间距正好塞进 390 一行 */
  .draft-bar__row--tools {
    justify-content: space-between;
    gap: 0;
  }
  .draft-bar__row--edit {
    justify-content: center;
    row-gap: var(--mc-space-2);
  }
  .draft-bar__modes {
    flex: none;
  }
  /* 移动端把「退出」提到模式这一行：动作 + 缩放正好一行，不会只剩一颗孤零零的按钮 */
  .draft-bar__exit {
    order: 0;
  }
  /* 移动端数学模式不再占一行提示：面板标题已经说明，省出画布高度 */
  .draft-bar__math-hint {
    display: none;
  }
  .draft-bar__move-hint span {
    display: inline;
  }
  .draft-bar__exit {
    flex: none;
    width: var(--mc-touch-target-mobile);
    min-height: var(--mc-touch-target-mobile);
    padding: 0;
    font-size: var(--mc-text-sm);
  }
  /* 移动端退出只留图标：底部还有一颗「退出草稿」胶囊，文案不丢 */
  .draft-bar__exit-text {
    display: none;
  }
}
</style>
