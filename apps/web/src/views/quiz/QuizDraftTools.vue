<script setup lang="ts">
import Icon from '@/components/Icon.vue';
import { useDraft } from '@/composables/use-draft-context';
import type { DraftTool } from '@/composables/use-quiz-draft';
import type { IconName } from '@/components/icons';

/**
 * 绘图工具组：8 个工具一条横排（文字工具插在画笔后面，快捷键 T）。
 *
 * 为什么拆出来：工具条第四版要塞下笔宽、橡皮模式、曲线提示，主文件快 300 行了；
 * 工具组只关心「选中哪个工具」，与撤销/白板/退出无关，独立后两侧都好维护。
 *
 * 快捷键只写在 title 里（aria-label 保持干净）：B/T/E/L/R/C/M 与 overlay 的键盘处理一致。
 */
const { tool, setTool } = useDraft();

const TOOLS: { value: DraftTool; label: string; icon: IconName; key?: string }[] = [
  { value: 'pen', label: '画笔', icon: 'pen-line', key: 'B' },
  { value: 'text', label: '文字', icon: 'text', key: 'T' },
  { value: 'line', label: '直线', icon: 'line', key: 'L' },
  { value: 'rect', label: '矩形', icon: 'square', key: 'R' },
  { value: 'circle', label: '圆', icon: 'circle', key: 'C' },
  { value: 'curve', label: '曲线', icon: 'curve' },
  { value: 'eraser', label: '橡皮', icon: 'eraser', key: 'E' },
  { value: 'move', label: '移动题图', icon: 'move', key: 'M' },
];

function hintOf(item: (typeof TOOLS)[number]): string {
  return item.key ? `${item.label}（${item.key}）` : item.label;
}
</script>

<template>
  <div class="draft-tools" role="group" aria-label="绘制工具">
    <button
      v-for="item in TOOLS"
      :key="item.value"
      class="mc-btn mc-btn--ghost mc-btn--sm mc-btn--icon draft-tools__btn"
      type="button"
      :title="hintOf(item)"
      :aria-label="item.label"
      :aria-pressed="tool === item.value"
      @click="setTool(item.value)"
    >
      <Icon :name="item.icon" :size="16" />
    </button>
  </div>
</template>

<style scoped>
.draft-tools {
  display: flex;
  align-items: center;
  gap: var(--mc-space-1);
}

/* 选中态：主色底 + 主色描边，不靠颜色单独表达（aria-pressed 同步） */
.draft-tools__btn[aria-pressed='true'] {
  border-color: var(--mc-primary-border);
  background: var(--mc-primary-soft);
  color: var(--mc-primary-fg);
}

@media (max-width: 1023px) {
  /* 8 个 44px 工具正好铺满 390 一行：间距收到 0，图标仍在 44 热区中心 */
  .draft-tools {
    justify-content: space-between;
    gap: 0;
    width: 100%;
  }

  .draft-tools__btn.mc-btn--icon {
    width: var(--mc-touch-target-mobile);
    height: var(--mc-touch-target-mobile);
  }
}
</style>
