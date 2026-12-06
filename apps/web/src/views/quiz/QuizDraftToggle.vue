<script setup lang="ts">
import Icon from '@/components/Icon.vue';

/**
 * 草稿入口：桌面挂在题卡右上角（图标 + 文案），移动端变成右下悬浮按钮，
 * 固定在底部答题操作条上方，不遮挡题干与选项。
 */
defineProps<{
  open: boolean;
  /** 当前题已有笔画：按钮带一个小圆点，但不作为唯一信息载体 */
  inked: boolean;
}>();

const emit = defineEmits<{ toggle: [] }>();
</script>

<template>
  <button
    class="draft-toggle"
    :class="{ 'draft-toggle--on': open }"
    type="button"
    :aria-label="open ? '收起草稿' : '打开草稿'"
    :aria-pressed="open"
    @click="emit('toggle')"
  >
    <Icon name="pen-line" :size="15" />
    <span class="draft-toggle__text">草稿</span>
    <span v-if="inked" class="draft-toggle__dot" aria-hidden="true" />
  </button>
</template>

<style scoped>
.draft-toggle {
  display: inline-flex;
  align-items: center;
  gap: var(--mc-space-1);
  min-height: 28px;
  padding: 0 var(--mc-space-2);
  border: 1px solid var(--mc-border);
  border-radius: var(--mc-radius-xs);
  background: transparent;
  color: var(--mc-text-muted);
  font: inherit;
  font-size: var(--mc-text-xs);
  cursor: pointer;
  white-space: nowrap;
  transition: var(--mc-transition-colors);
}

@media (hover: hover) and (pointer: fine) {
  .draft-toggle:hover {
    border-color: var(--mc-border-strong);
    background: var(--mc-bg-hover);
    color: var(--mc-text-secondary);
  }
}

.draft-toggle:focus-visible {
  outline: var(--mc-focus-ring-width) solid var(--mc-primary);
  outline-offset: var(--mc-focus-ring-offset);
}

.draft-toggle--on {
  border-color: var(--mc-primary-border);
  background: var(--mc-primary-soft);
  color: var(--mc-primary-fg);
}

.draft-toggle__dot {
  width: 6px;
  height: 6px;
  border-radius: var(--mc-radius-pill);
  background: var(--mc-primary);
}

@media (max-width: 1023px) {
  .draft-toggle {
    position: fixed;
    right: var(--mc-space-4);
    bottom: calc(var(--mc-space-12) + var(--mc-space-8) + env(safe-area-inset-bottom));
    z-index: var(--mc-z-sticky);
    min-height: var(--mc-touch-target-mobile);
    padding: 0 var(--mc-space-4);
    border-radius: var(--mc-radius-pill);
    background: var(--mc-bg-elevated);
    box-shadow: var(--mc-shadow-md);
    color: var(--mc-text-secondary);
  }
}
</style>
