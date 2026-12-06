<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import Icon from '@/components/Icon.vue';
import QuizDraftPalette from './QuizDraftPalette.vue';
import { useDraft } from '@/composables/use-draft-context';
import type { DraftTool } from '@/composables/use-quiz-draft';
import type { IconName } from '@/components/icons';

/**
 * 批注工具条：一条浮在画布顶部的半透明面板，不再属于任何抽屉。
 *
 * 桌面一行排完（提示 / 工具 / 四色 / 编辑 / 白板 / 退出）；≤1023px 自动折成三行：
 * 第一行提示 + 退出（移动端没有 Esc，退出必须常驻且 ≥44px），第二行五个工具，
 * 第三行四色 + 撤销/重做/清空/白板。工具状态全部来自草稿 store，
 * 所以这里不需要 props，「在哪一层」不再影响它。
 */
const { tool, board, canUndo, canRedo, hasInk, currentId, setTool, undo, redo, clear, toggleBoard, close } = useDraft();

const TOOLS: { value: DraftTool; label: string; icon: IconName }[] = [
  { value: 'pen', label: '画笔', icon: 'pen-line' },
  { value: 'line', label: '直线', icon: 'line' },
  { value: 'rect', label: '矩形', icon: 'square' },
  { value: 'circle', label: '圆', icon: 'circle' },
  { value: 'eraser', label: '橡皮（整条擦除）', icon: 'eraser' },
];

/** 清空做行内二次确认（3 秒内再点一次）；不弹原生 confirm，也不打断手写 */
const armed = ref(false);
let timer: number | undefined;

function disarm(): void {
  armed.value = false;
  if (timer !== undefined) {
    window.clearTimeout(timer);
    timer = undefined;
  }
}

function onClear(): void {
  if (!hasInk.value) return;
  if (!armed.value) {
    armed.value = true;
    timer = window.setTimeout(disarm, 3000);
    return;
  }
  disarm();
  clear(currentId.value);
}

watch(hasInk, (value) => {
  if (!value) disarm();
});

onBeforeUnmount(disarm);

const hint = computed(() => (armed.value ? '再点一次「清空」确认' : '批注中 · 退出后继续答题'));
const clearLabel = computed(() => (armed.value ? '确认清空草稿' : '清空草稿'));
const boardIcon = computed<IconName>(() => (board.value ? 'shrink' : 'expand'));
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
    <div class="draft-bar__head">
      <p class="draft-bar__hint">
        <Icon name="pen-line" :size="14" />
        <span>{{ hint }}</span>
      </p>
      <button
        class="mc-btn mc-btn--primary mc-btn--sm draft-bar__exit"
        type="button"
        aria-label="退出批注"
        title="退出批注（Esc）"
        @click="close"
      >
        <Icon name="close" :size="14" />
        <span>退出</span>
      </button>
    </div>

    <div class="draft-bar__row draft-bar__row--tools">
      <div class="draft-bar__tools" role="group" aria-label="绘制工具">
        <button
          v-for="item in TOOLS"
          :key="item.value"
          class="mc-btn mc-btn--ghost mc-btn--sm mc-btn--icon draft-bar__tool"
          type="button"
          :title="item.label"
          :aria-label="item.label"
          :aria-pressed="tool === item.value"
          @click="setTool(item.value)"
        >
          <Icon :name="item.icon" :size="16" />
        </button>
      </div>
    </div>

    <div class="draft-bar__row draft-bar__row--edit">
      <QuizDraftPalette class="draft-bar__palette" />

      <div class="draft-bar__actions" role="group" aria-label="编辑与视图">
        <button
          class="mc-btn mc-btn--ghost mc-btn--sm draft-bar__action"
          type="button"
          aria-label="撤销上一步"
          title="撤销上一步"
          :disabled="!canUndo"
          @click="undo(currentId)"
        >
          <Icon class="draft-bar__glyph" name="undo" :size="14" />
          <span class="draft-bar__label">撤销</span>
        </button>
        <button
          class="mc-btn mc-btn--ghost mc-btn--sm draft-bar__action"
          type="button"
          aria-label="重做上一步"
          title="重做上一步"
          :disabled="!canRedo"
          @click="redo(currentId)"
        >
          <Icon class="draft-bar__glyph" name="redo" :size="14" />
          <span class="draft-bar__label">重做</span>
        </button>
        <button
          class="mc-btn mc-btn--ghost mc-btn--sm draft-bar__action"
          :class="{ 'draft-bar__action--danger': armed }"
          type="button"
          :aria-label="clearLabel"
          :title="clearLabel"
          :disabled="!hasInk"
          @click="onClear"
        >
          <Icon class="draft-bar__glyph" name="trash" :size="14" />
          <span class="draft-bar__label">{{ armed ? '确认' : '清空' }}</span>
        </button>
        <button
          class="mc-btn mc-btn--ghost mc-btn--sm draft-bar__action"
          type="button"
          :aria-label="board ? '退出全屏白板' : '全屏白板'"
          :title="board ? '退出全屏白板' : '全屏白板'"
          :aria-pressed="board"
          @click="toggleBoard"
        >
          <Icon class="draft-bar__glyph" :name="boardIcon" :size="14" />
          <span class="draft-bar__label">白板</span>
        </button>
      </div>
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
  background: color-mix(in srgb, var(--mc-bg-elevated) 92%, transparent);
  box-shadow: var(--mc-shadow-lg);
  -webkit-backdrop-filter: var(--mc-glass-blur);
  backdrop-filter: var(--mc-glass-blur);
  transform: translateX(-50%);
}
.draft-bar--board {
  top: var(--mc-space-3);
}

/* 桌面把三行外壳拆平，视觉上仍是一条横条；顺序用 order 排成 提示/工具/色/编辑/退出 */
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
.draft-bar__tools {
  display: flex;
  order: 1;
  align-items: center;
  gap: var(--mc-space-1);
}
.draft-bar__palette {
  order: 2;
}
.draft-bar__actions {
  display: flex;
  order: 3;
  align-items: center;
  gap: var(--mc-space-1);
}
.draft-bar__exit {
  order: 5;
}
.draft-bar__label {
  font-size: var(--mc-text-xs);
}

/* 选中态：主色底 + 主色描边，不靠颜色单独表达（aria-pressed 同步） */
.draft-bar__tool[aria-pressed='true'],
.draft-bar__action[aria-pressed='true'] {
  border-color: var(--mc-primary-border);
  background: var(--mc-primary-soft);
  color: var(--mc-primary-fg);
}
.draft-bar__action--danger {
  background: var(--mc-danger-soft);
  color: var(--mc-danger-fg);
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
  .draft-bar__head {
    display: flex;
    align-items: center;
    gap: var(--mc-space-2);
  }
  .draft-bar__hint {
    flex: 1;
    min-width: 0;
  }
  .draft-bar__row {
    display: flex;
    align-items: center;
    gap: var(--mc-space-2);
  }
  .draft-bar__row--tools {
    justify-content: center;
  }
  .draft-bar__row--edit {
    justify-content: space-between;
    flex-wrap: wrap;
    row-gap: var(--mc-space-2);
  }
  .draft-bar__row--tools .draft-bar__tools {
    gap: var(--mc-space-1);
  }
  .draft-bar__tool.mc-btn--icon {
    width: var(--mc-touch-target-mobile);
    height: var(--mc-touch-target-mobile);
  }
  .draft-bar__action {
    width: var(--mc-touch-target-mobile);
    padding: 0;
  }
  /* 移动端只留图标：四个动作按钮 44px 才排得进色块那一行；文字靠 aria-label/title */
  .draft-bar__label {
    display: none;
  }
  .draft-bar__exit {
    min-height: var(--mc-touch-target-mobile);
    padding: 0 var(--mc-space-3);
    font-size: var(--mc-text-sm);
  }
}
</style>
