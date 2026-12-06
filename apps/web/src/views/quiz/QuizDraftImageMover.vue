<script setup lang="ts">
import { computed } from 'vue';
import Icon from '@/components/Icon.vue';
import { useDraft } from '@/composables/use-draft-context';
import { useDraftImageMove } from '@/composables/use-draft-image-move';
import { IMAGE_SCALE_STEP } from '@/composables/use-quiz-image-shifts';

/**
 * 题图移动 / 缩放。
 *
 * 挂在 QuizStage（不在批注层里）：退出批注后图片的平移缩放要保留，组件如果跟着
 * overlay 卸载，DOM 上的内联 transform 虽然还在，但切题/刷题后没人把新题的变换写回去。
 * 这里常驻，只按「当前题 + 当前工具」决定是否接管指针。
 *
 * 缩放条只选中图片后出现，锚在图片下方（下面放不下就翻到上方），避免挡题干。
 * 「放大 / 缩小」每次 ±20%，范围 50%~300%，百分比实时播报。
 */
const props = defineProps<{ questionId: number | null }>();

const store = useDraft();
const { active, selectedKey, panel, percent, zoom } = useDraftImageMove({
  store,
  questionId: computed(() => props.questionId),
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="active && selectedKey !== null"
      class="image-mover"
      :style="{ left: `${panel.left}px`, top: `${panel.top}px` }"
      :data-draft-image-panel="''"
      role="group"
      aria-label="题图缩放"
    >
      <button
        class="image-mover__btn"
        type="button"
        aria-label="缩小题目配图"
        title="缩小 20%"
        @click="zoom(1 / IMAGE_SCALE_STEP)"
      >
        <Icon name="minus" :size="14" />
      </button>
      <span class="image-mover__scale" aria-live="polite">{{ percent }}%</span>
      <button
        class="image-mover__btn"
        type="button"
        aria-label="放大题目配图"
        title="放大 20%"
        @click="zoom(IMAGE_SCALE_STEP)"
      >
        <Icon name="plus" :size="14" />
      </button>
    </div>
  </Teleport>
</template>

<style scoped>
.image-mover {
  position: fixed;
  z-index: calc(var(--mc-z-modal) + 3);
  display: flex;
  align-items: center;
  gap: var(--mc-space-1);
  width: 176px;
  padding: var(--mc-space-1);
  border: 1px solid var(--mc-border-strong);
  border-radius: var(--mc-radius-pill);
  background: var(--mc-bg-elevated);
  box-shadow: var(--mc-shadow-md);
}

.image-mover__btn {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: var(--mc-radius-pill);
  background: transparent;
  color: var(--mc-text-secondary);
  cursor: pointer;
  transition: var(--mc-transition-colors);
}

.image-mover__btn:focus-visible {
  outline: var(--mc-focus-ring-width) solid var(--mc-primary);
  outline-offset: var(--mc-focus-ring-offset);
}

.image-mover__scale {
  flex: 1;
  color: var(--mc-text);
  font-size: var(--mc-text-xs);
  font-variant-numeric: tabular-nums;
  text-align: center;
}

@media (max-width: 1023px) {
  .image-mover__btn {
    width: var(--mc-touch-target-mobile);
    height: var(--mc-touch-target-mobile);
  }
}
</style>
