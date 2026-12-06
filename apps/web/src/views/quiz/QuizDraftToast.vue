<script setup lang="ts">
import { useDraft } from '@/composables/use-draft-context';

/**
 * 草稿层提示条：导出成功后显示文件名与「移动端可长按保存」。
 *
 * 单独 teleport 到 body 底部居中，避免挤占工具条；role=status 让读屏也能收到。
 */
const { notice } = useDraft();
</script>

<template>
  <Teleport to="body">
    <p v-if="notice" class="draft-toast" role="status" aria-live="polite">{{ notice }}</p>
  </Teleport>
</template>

<style scoped>
.draft-toast {
  position: fixed;
  bottom: var(--mc-space-6);
  left: 50%;
  z-index: calc(var(--mc-z-modal) + 4);
  max-width: min(560px, calc(100vw - var(--mc-space-8)));
  margin: 0;
  padding: var(--mc-space-2) var(--mc-space-4);
  border: 1px solid var(--mc-border-strong);
  border-radius: var(--mc-radius-pill);
  background: var(--mc-bg-elevated);
  box-shadow: var(--mc-shadow-lg);
  color: var(--mc-text);
  font-size: var(--mc-text-sm);
  text-align: center;
  transform: translateX(-50%);
}

@media (max-width: 1023px) {
  .draft-toast {
    bottom: calc(var(--mc-touch-target-mobile) + var(--mc-space-6));
    font-size: var(--mc-text-xs);
  }
}
</style>
