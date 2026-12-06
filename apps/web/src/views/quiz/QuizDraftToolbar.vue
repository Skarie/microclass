<script setup lang="ts">
import { computed } from 'vue';
import Icon from '@/components/Icon.vue';
import QuizDraftActions from './QuizDraftActions.vue';
import QuizDraftEraserModes from './QuizDraftEraserModes.vue';
import QuizDraftPalette from './QuizDraftPalette.vue';
import QuizDraftTools from './QuizDraftTools.vue';
import QuizDraftWidths from './QuizDraftWidths.vue';
import { useDraft } from '@/composables/use-draft-context';

/**
 * 批注工具条：一条浮在画布顶部的半透明面板，不再属于任何抽屉。
 *
 * 第四版把工具组、笔宽、橡皮模式、编辑动作拆成四个小组件，主文件只负责「怎么排」：
 * 桌面一行（提示 / 7 工具 / 笔宽或橡皮模式 / 四色 / 撤销重做清空白板 / 退出），
 * ≤1023px 折成多行：第一行提示 + 退出，第二行 7 个 44px 工具，第三行笔宽/模式 + 色 + 动作。
 * 曲线进行中时，提示区换成「已放 N 个点 + 完成 / 取消」——移动端没有 Enter，
 * 双击虽然也能结束，但一个看得见的完成按钮更稳。
 */
const { tool, eraseMode, board, curvePoints, curvePending, finishCurve, cancelCurve, close } = useDraft();

/** 笔宽只对画线工具有意义；橡皮/移动题图占同一位置显示各自选项 */
const drawing = computed(() => ['pen', 'line', 'rect', 'circle', 'curve'].includes(tool.value));

const hint = computed(() => {
  if (tool.value === 'move') return '移动题图 · 拖动图片，方向键微调，点选后可缩放';
  if (tool.value === 'eraser') {
    return eraseMode.value === 'pixel' ? '橡皮 · 局部擦：只擦碰到的像素' : '橡皮 · 整笔擦：碰到哪条删哪条';
  }
  return '批注中 · 退出后继续答题';
});
</script>

<template>
  <div
    class="draft-bar"
    :class="{ 'draft-bar--board': board }"
    :data-draft-toolbar="''"
    :data-draft-paper="board || undefined"
    role="toolbar"
    aria-label="批注工具"
  >
    <div class="draft-bar__head" :class="{ 'draft-bar__head--curve': curvePending }">
      <div v-if="curvePending" class="draft-bar__curve" role="status" aria-live="polite">
        <span class="draft-bar__curve-text">曲线 · {{ curvePoints.length }} 个点</span>
        <button
          class="mc-btn mc-btn--ghost mc-btn--sm draft-bar__curve-btn"
          type="button"
          aria-label="完成曲线"
          title="完成曲线（Enter 或双击）"
          @click="finishCurve"
        >
          完成
        </button>
        <button
          class="mc-btn mc-btn--ghost mc-btn--sm draft-bar__curve-btn"
          type="button"
          aria-label="取消曲线"
          title="取消当前曲线（Esc）"
          @click="cancelCurve"
        >
          取消
        </button>
      </div>
      <p v-else class="draft-bar__hint">
        <Icon name="pen-line" :size="14" />
        <span>{{ hint }}</span>
      </p>
    </div>

    <div class="draft-bar__row draft-bar__row--tools">
      <QuizDraftTools class="draft-bar__tools" />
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

    <div class="draft-bar__row draft-bar__row--edit">
      <QuizDraftWidths v-if="drawing" class="draft-bar__widths" />
      <QuizDraftEraserModes v-else-if="tool === 'eraser'" class="draft-bar__modes" />
      <p v-else class="draft-bar__move-hint">
        <Icon name="move" :size="14" />
        <span>拖动图片</span>
      </p>
      <QuizDraftPalette class="draft-bar__palette" />
      <QuizDraftActions class="draft-bar__actions" />
    </div>
  </div>
</template>

<style scoped>
/* 浮层：贴顶栏下方 12px，半透明底 + 一档阴影；进出不抢焦点 */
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
  /* 与题头同宽：批注时整条题头被工具条盖住，不留下半截「返回 / 交卷」 */
  width: min(1100px, calc(100vw - var(--mc-space-6)));
  padding: var(--mc-space-2) var(--mc-space-3);
  border: 1px solid var(--mc-border-strong);
  border-radius: var(--mc-radius-lg);
  /* 不透明底色：批注时底下是题目文字，半透明会把题头文字透上来，看久了很花 */
  background: var(--mc-bg-elevated);
  box-shadow: var(--mc-shadow-lg);
  transform: translateX(-50%);
}
.draft-bar--board {
  top: var(--mc-space-3);
}

/* 桌面把两行外壳拆平，视觉上仍是一条横条；顺序用 order 排成 提示/工具/笔宽/色/动作/退出 */
.draft-bar__head,
.draft-bar__row {
  display: contents;
}
.draft-bar__hint {
  display: inline-flex;
  order: 0;
  align-items: center;
  gap: var(--mc-space-1);
  margin: 0;
  color: var(--mc-text-secondary);
  font-size: var(--mc-text-xs);
  white-space: nowrap;
}
.draft-bar__curve {
  display: inline-flex;
  order: 0;
  align-items: center;
  gap: var(--mc-space-1);
}
.draft-bar__curve-text {
  color: var(--mc-primary-fg);
  font-size: var(--mc-text-xs);
  font-weight: var(--mc-font-semibold);
  white-space: nowrap;
}
.draft-bar__curve-btn {
  min-height: 28px;
  padding: 0 var(--mc-space-2);
  font-size: var(--mc-text-xs);
}
.draft-bar__tools {
  order: 1;
}
.draft-bar__widths,
.draft-bar__modes,
.draft-bar__move-hint {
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
.draft-bar__exit {
  order: 5;
}

@media (max-width: 1279px) {
  .draft-bar__hint span,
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
  /* 移动端默认不放提示行：工具条每多一行就多盖住一截题干；曲线进行中才单独占一行 */
  .draft-bar__head {
    display: none;
  }
  .draft-bar__head--curve {
    display: flex;
    align-items: center;
    gap: var(--mc-space-2);
    width: 100%;
  }
  .draft-bar__curve {
    flex: 1;
    min-width: 0;
  }
  .draft-bar__curve-text {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .draft-bar__curve-btn {
    min-height: var(--mc-touch-target-mobile);
    padding: 0 var(--mc-space-2);
    font-size: var(--mc-text-sm);
  }
  .draft-bar__row {
    display: flex;
    align-items: center;
    gap: var(--mc-space-2);
    width: 100%;
  }
  /* 7 个 44px 工具 + 44px 退出正好塞进 390 一行（工具间距收到 0，图标仍在 44 热区中心） */
  .draft-bar__row--tools {
    justify-content: space-between;
    gap: 0;
  }
  .draft-bar__row--tools .draft-bar__tools {
    gap: 0;
  }
  .draft-bar__row--edit {
    flex-wrap: wrap;
    justify-content: center;
    row-gap: var(--mc-space-2);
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
