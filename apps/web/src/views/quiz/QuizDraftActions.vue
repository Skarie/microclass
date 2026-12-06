<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import Icon from '@/components/Icon.vue';
import { useDraft } from '@/composables/use-draft-context';
import type { IconName } from '@/components/icons';

/**
 * 编辑与视图动作：撤销 / 重做 / 清空 / 白板。
 *
 * 清空做行内二次确认（3 秒内再点一次），不弹原生 confirm，也不打断手写；
 * 批注层没有「保存」概念，清空是唯一破坏性操作，二次确认比撤销更早拦住误触。
 * aria-pressed 只给白板（开关），其余是即时动作。
 */
const { board, canUndo, canRedo, hasInk, currentId, toggleBoard, undo, redo, clear } = useDraft();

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

const clearLabel = computed(() => (armed.value ? '确认清空草稿' : '清空草稿'));
const boardIcon = computed<IconName>(() => (board.value ? 'shrink' : 'expand'));
</script>

<template>
  <div class="draft-actions" role="group" aria-label="编辑与视图">
    <button
      class="mc-btn mc-btn--ghost mc-btn--sm draft-actions__btn"
      type="button"
      aria-label="撤销上一步"
      title="撤销上一步（Ctrl/Cmd+Z）"
      :disabled="!canUndo"
      @click="undo(currentId)"
    >
      <Icon class="draft-actions__glyph" name="undo" :size="14" />
      <span class="draft-actions__label">撤销</span>
    </button>
    <button
      class="mc-btn mc-btn--ghost mc-btn--sm draft-actions__btn"
      type="button"
      aria-label="重做上一步"
      title="重做上一步（Ctrl/Cmd+Shift+Z）"
      :disabled="!canRedo"
      @click="redo(currentId)"
    >
      <Icon class="draft-actions__glyph" name="redo" :size="14" />
      <span class="draft-actions__label">重做</span>
    </button>
    <button
      class="mc-btn mc-btn--ghost mc-btn--sm draft-actions__btn"
      :class="{ 'draft-actions__btn--danger': armed }"
      type="button"
      :aria-label="clearLabel"
      :title="clearLabel"
      :disabled="!hasInk"
      @click="onClear"
    >
      <Icon class="draft-actions__glyph" name="trash" :size="14" />
      <span class="draft-actions__label">{{ armed ? '确认' : '清空' }}</span>
    </button>
    <button
      class="mc-btn mc-btn--ghost mc-btn--sm draft-actions__btn"
      type="button"
      :aria-label="board ? '退出全屏白板' : '全屏白板'"
      :title="board ? '退出全屏白板' : '全屏白板'"
      :aria-pressed="board"
      @click="toggleBoard"
    >
      <Icon class="draft-actions__glyph" :name="boardIcon" :size="14" />
      <span class="draft-actions__label">白板</span>
    </button>
  </div>
</template>

<style scoped>
.draft-actions {
  display: flex;
  align-items: center;
  gap: var(--mc-space-1);
}

.draft-actions__label {
  font-size: var(--mc-text-xs);
}

/* 白板是开关：选中态主色底，不靠颜色单独表达 */
.draft-actions__btn[aria-pressed='true'] {
  border-color: var(--mc-primary-border);
  background: var(--mc-primary-soft);
  color: var(--mc-primary-fg);
}

.draft-actions__btn--danger {
  background: var(--mc-danger-soft);
  color: var(--mc-danger-fg);
}

/* 1024~1279 放不下四个带文字的动作：只留图标，文案走 aria-label/title */
@media (max-width: 1279px) {
  .draft-actions__label {
    display: none;
  }
}

@media (max-width: 1023px) {
  .draft-actions__btn {
    width: var(--mc-touch-target-mobile);
    padding: 0;
    min-height: var(--mc-touch-target-mobile);
  }
}
</style>
