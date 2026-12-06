<script setup lang="ts">
import { ref } from 'vue';
import Icon from '@/components/Icon.vue';
import { useDraft } from '@/composables/use-draft-context';

/**
 * 草稿入口：桌面挂在题号右侧，一枚小胶囊（离题最近、几乎不占视觉）；
 * 移动端变成右下悬浮按钮，固定在底部操作条上方，不遮挡题干与选项。
 * 入口状态与动作都来自草稿 store，所以侧边/批注两种模式共用同一个按钮。
 *
 * 暴露 focus()：草稿关闭后把焦点送回入口，键盘用户不会掉到 body 上。
 */
const { open, hasInk, toggle } = useDraft();

const button = ref<HTMLButtonElement | null>(null);
defineExpose({ focus: (): void => button.value?.focus() });
</script>

<template>
  <button
    ref="button"
    class="draft-toggle"
    :class="{ 'draft-toggle--on': open }"
    type="button"
    :aria-label="open ? '收起草稿' : '打开草稿'"
    :aria-pressed="open"
    @click="toggle"
  >
    <Icon name="pen-line" :size="14" />
    <span class="draft-toggle__text">草稿</span>
    <span v-if="hasInk" class="draft-toggle__dot" aria-hidden="true" />
  </button>
</template>

<style scoped>
.draft-toggle {
  display: inline-flex;
  align-items: center;
  gap: var(--mc-space-1);
  min-height: 24px;
  padding: 0 var(--mc-space-2);
  border: 1px solid var(--mc-border);
  border-radius: var(--mc-radius-pill);
  background: transparent;
  color: var(--mc-text-muted);
  font: inherit;
  font-size: var(--mc-text-xs);
  line-height: var(--mc-leading-tight);
  cursor: pointer;
  white-space: nowrap;
  transition: var(--mc-transition-colors);
}

@media (hover: hover) and (pointer: fine) {
  .draft-toggle:hover {
    border-color: var(--mc-primary-border);
    background: var(--mc-primary-soft);
    color: var(--mc-primary-fg);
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
    font-size: var(--mc-text-sm);
  }
}
</style>
