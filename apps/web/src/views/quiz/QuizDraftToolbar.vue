<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import Icon from '@/components/Icon.vue';
import QuizDraftPalette from './QuizDraftPalette.vue';
import { useDraft } from '@/composables/use-draft-context';
import type { DraftTool } from '@/composables/use-quiz-draft';
import type { IconName } from '@/components/icons';

/**
 * 草稿工具条：工具（笔/直线/矩形/圆/橡皮）+ 撤销/重做/清空/白板 + 4 色墨迹。
 *
 * 状态与动作都来自草稿 store，所以抽屉、批注条、白板三处放同一个组件即可，
 * 选中的工具/颜色在三处之间保持一致。
 * 「清空」做行内二次确认（3 秒内再点一次），不弹原生 confirm，也不打断手写。
 */
const { tool, canUndo, canRedo, hasInk, board, currentId, setTool, undo, redo, clear, toggleBoard } = useDraft();

const TOOLS: { value: DraftTool; label: string; icon: IconName }[] = [
  { value: 'pen', label: '画笔', icon: 'pen-line' },
  { value: 'line', label: '直线', icon: 'line' },
  { value: 'rect', label: '矩形', icon: 'square' },
  { value: 'circle', label: '圆', icon: 'circle' },
  { value: 'eraser', label: '橡皮（整条擦除）', icon: 'eraser' },
];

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

// 切到没有笔画的题或笔画被清空后，确认态自动作废
watch(hasInk, (value) => {
  if (!value) disarm();
});

onBeforeUnmount(disarm);

const clearLabel = computed(() => (armed.value ? '确认清空草稿' : '清空草稿'));
</script>

<template>
  <div class="draft-tools" role="toolbar" aria-label="草稿工具">
    <div class="draft-tools__group" role="group" aria-label="绘制工具">
      <button
        v-for="item in TOOLS"
        :key="item.value"
        class="draft-tools__icon"
        :class="{ 'draft-tools__icon--on': tool === item.value }"
        type="button"
        :title="item.label"
        :aria-label="item.label"
        :aria-pressed="tool === item.value"
        @click="setTool(item.value)"
      >
        <Icon :name="item.icon" :size="16" />
      </button>
    </div>

    <QuizDraftPalette class="draft-tools__palette" />

    <div class="draft-tools__group draft-tools__group--text" role="group" aria-label="编辑与视图">
      <button
        class="draft-tools__btn"
        type="button"
        aria-label="撤销上一步"
        :disabled="!canUndo"
        @click="undo(currentId)"
      >
        <Icon class="draft-tools__glyph" name="undo" :size="14" />
        <span>撤销</span>
      </button>
      <button
        class="draft-tools__btn"
        type="button"
        aria-label="重做上一步"
        :disabled="!canRedo"
        @click="redo(currentId)"
      >
        <Icon class="draft-tools__glyph" name="redo" :size="14" />
        <span>重做</span>
      </button>
      <button
        class="draft-tools__btn"
        :class="{ 'draft-tools__btn--danger': armed }"
        type="button"
        :aria-label="clearLabel"
        :disabled="!hasInk"
        @click="onClear"
      >
        <Icon class="draft-tools__glyph" name="trash" :size="14" />
        <span>{{ armed ? '确认清空' : '清空' }}</span>
      </button>
      <button
        class="draft-tools__btn"
        :class="{ 'draft-tools__btn--on': board }"
        type="button"
        :aria-label="board ? '退出全屏白板' : '全屏白板'"
        :aria-pressed="board"
        @click="toggleBoard"
      >
        <Icon class="draft-tools__glyph" name="expand" :size="14" />
        <span>白板</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.draft-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--mc-space-2);
  padding: var(--mc-space-3) var(--mc-space-5);
  /* 按自身宽度（而不是视口）决定排几行：抽屉里窄、批注条/白板里宽 */
  container-type: inline-size;
}

.draft-tools__group {
  display: flex;
  align-items: center;
  gap: var(--mc-space-1);
}

.draft-tools__group--text {
  flex: 0 0 auto;
}

/* 图标工具：桌面 32px，触控目标在移动端放大到 44px */
.draft-tools__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid var(--mc-border);
  border-radius: var(--mc-radius-xs);
  background: var(--mc-bg-elevated);
  color: var(--mc-text-secondary);
  cursor: pointer;
  transition: var(--mc-transition-colors);
}

.draft-tools__btn {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: var(--mc-space-1);
  min-width: 0;
  min-height: 32px;
  padding: 0 var(--mc-space-2);
  border: 1px solid var(--mc-border);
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
  .draft-tools__icon:hover:not(:disabled),
  .draft-tools__btn:hover:not(:disabled) {
    background: var(--mc-bg-hover);
    color: var(--mc-text);
  }
}

.draft-tools__icon:focus-visible,
.draft-tools__btn:focus-visible {
  outline: var(--mc-focus-ring-width) solid var(--mc-primary);
  outline-offset: var(--mc-focus-ring-offset);
}

.draft-tools__icon:disabled,
.draft-tools__btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.draft-tools__icon--on,
.draft-tools__btn--on {
  border-color: var(--mc-primary-border);
  background: var(--mc-primary-soft);
  color: var(--mc-primary-fg);
}

.draft-tools__btn--danger {
  border-color: var(--mc-danger);
  background: var(--mc-danger-soft);
  color: var(--mc-danger-fg);
}

.draft-tools__palette {
  margin-left: auto;
}

/* 窄容器（抽屉）：动作组换到第二行并吃掉整行宽度，按钮等分；宽容器里保持紧凑靠右 */
@container (max-width: 520px) {
  .draft-tools__group--text {
    flex: 1 1 auto;
  }

  .draft-tools__btn {
    flex: 1 0 auto;
  }
}

@media (max-width: 1023px) {
  .draft-tools {
    padding: var(--mc-space-2) var(--mc-space-4);
  }

  .draft-tools__icon {
    width: var(--mc-touch-target-mobile);
    height: var(--mc-touch-target-mobile);
  }

  .draft-tools__btn {
    min-height: var(--mc-touch-target-mobile);
    padding: 0 var(--mc-space-1);
    font-size: var(--mc-text-sm);
  }

  /* 移动端按钮只留文字：白板上有图标的按钮太占宽，四个动作会挤到第三行 */
  .draft-tools__glyph {
    display: none;
  }
}
</style>
