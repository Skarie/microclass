<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import Icon from '@/components/Icon.vue';
import { useDraft } from '@/composables/use-draft-context';
import { useDraftMathStore } from '@/composables/use-draft-math-context';
import { useDraftExport } from '@/composables/use-draft-export';
import type { IconName } from '@/components/icons';

/**
 * 编辑、纸面与导出动作：撤销 / 重做 / 清空 / 白板 / 网格 / 导出 PNG。
 *
 * 清空做行内二次确认（3 秒内再点一次），不弹原生 confirm，也不打断手写；
 * 批注层没有「保存」概念，清空是唯一破坏性操作，二次确认比撤销更早拦住误触。
 * 网格只在白板下出现（透明批注层开网格会盖住题目，没有意义）。
 * 导出走 `useDraftExport`：从 strokes 重新合成，不带网格/选中框/缩放。
 * aria-pressed 只给白板与网格（开关），其余是即时动作。
 */
const { board, grid, canUndo, canRedo, hasInk, currentId, toggleBoard, toggleGrid, undo, redo, clear } = useDraft();
const { exporting, canExport, exportPng } = useDraftExport();
const math = useDraftMathStore();
/** 数学模式自带坐标网格，白板方格按钮收起，给移动端工具条省一行 */
const annotate = computed(() => math.mode.value === 'annotate');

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
    <button
      v-if="board && annotate"
      class="mc-btn mc-btn--ghost mc-btn--sm draft-actions__btn"
      type="button"
      aria-label="白板网格"
      title="显示 / 隐藏 24px 方格（不参与导出）"
      :aria-pressed="grid"
      @click="toggleGrid"
    >
      <Icon class="draft-actions__glyph" name="grid" :size="14" />
      <span class="draft-actions__label">网格</span>
    </button>
    <button
      class="mc-btn mc-btn--ghost mc-btn--sm draft-actions__btn"
      type="button"
      aria-label="导出 PNG"
      title="导出当前题草稿为 PNG（开启坐标系时一并导出函数与几何）"
      :disabled="!canExport || exporting"
      @click="exportPng"
    >
      <Icon class="draft-actions__glyph" name="download" :size="14" />
      <span class="draft-actions__label">导出</span>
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
  /* 六个动作 + 缩放 + 退出要挤进桌面一行：文字收起，靠 aria-label / title 表达 */
  display: none;
  font-size: var(--mc-text-xs);
}

.draft-actions__btn {
  padding: 0 var(--mc-space-2);
}

/* 白板 / 网格是开关：选中态主色底，不靠颜色单独表达 */
.draft-actions__btn[aria-pressed='true'] {
  border-color: var(--mc-primary-border);
  background: var(--mc-primary-soft);
  color: var(--mc-primary-fg);
}

.draft-actions__btn--danger {
  background: var(--mc-danger-soft);
  color: var(--mc-danger-fg);
}

/* 1024~1279 放不下六个动作带文字：文案已统一收起，走 aria-label / title */
@media (max-width: 1023px) {
  .draft-actions__btn {
    width: var(--mc-touch-target-mobile);
    padding: 0;
    min-height: var(--mc-touch-target-mobile);
  }
}
</style>
