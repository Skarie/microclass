<script setup lang="ts">
import QuizDraftSurface from './QuizDraftSurface.vue';

/**
 * 题卡的批注外壳：把题卡包起来，激活时在它上面铺一层透明墨迹层。
 *
 * 拦截选项点击靠两层：
 *   1. 覆盖层自身 `pointer-events: auto` 且铺满题卡 → 指针事件根本到不了下面的选项；
 *   2. 父级同时把题卡的 disabled 打开（见 QuizStage），键盘 Tab 也选不了项。
 * 只做第 1 层会被 Tab 键绕过，只做第 2 层会留下误触，两层一起才关得住。
 */
defineProps<{
  active: boolean;
  /** 当前题序号（0 起） */
  index: number;
}>();
</script>

<template>
  <div class="annotated" :class="{ 'annotated--on': active }">
    <slot />
    <Transition name="annotate">
      <QuizDraftSurface v-if="active" variant="annotate" :label="`第 ${index + 1} 题批注画布`" autofocus />
    </Transition>
  </div>
</template>

<style scoped>
.annotated {
  position: relative;
  min-width: 0;
  border-radius: var(--mc-radius-xs);
}

/* 激活时给题卡加一圈虚线框，明确"现在画在题上、不答题" */
.annotated--on {
  outline: var(--mc-focus-ring-width) dashed var(--mc-primary-border);
  outline-offset: var(--mc-space-1);
}

.annotate-enter-active,
.annotate-leave-active {
  transition: opacity var(--mc-duration) var(--mc-ease);
}

.annotate-enter-from,
.annotate-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .annotate-enter-active,
  .annotate-leave-active {
    transition: none;
  }
}
</style>
