<script setup lang="ts">
import AnswerText from '@/components/AnswerText.vue';
import RichText from '@/components/RichText.vue';
import type { GradedItem } from '@/api/types';
import { answerText, givenText } from './exam-result-format';

/** 复盘页的作答区：你的作答 / 参考答案 / 解析 / 主观题提示 */
defineProps<{ item: GradedItem }>();
</script>

<template>
  <div class="answer">
    <div class="mc-row mc-row--wrap answer__row">
      <span class="mc-muted">你的作答：</span>
      <span class="mc-mono" :class="item.correct === true ? 'answer__correct' : 'answer__given'">
        {{ givenText(item) }}
      </span>
    </div>
    <div class="mc-row mc-row--wrap answer__row">
      <span class="mc-muted">参考答案：</span>
      <span class="answer__correct">
        <AnswerText
          v-if="(item.type === 'fill' || item.type === 'short') && item.answer"
          :answer="item.answer"
          :type="item.type"
        />
        <template v-else>{{ answerText(item) }}</template>
      </span>
    </div>
    <div v-if="item.analysis" class="answer__analysis">
      <span>解析：</span><RichText inline :text="item.analysis" />
    </div>
    <p v-if="item.correct === null" class="mc-muted answer__manual">简答题不自动判分，请对照参考答案自评。</p>
  </div>
</template>

<style scoped>
.answer {
  display: flex;
  flex-direction: column;
  gap: var(--mc-space-1);
  padding: var(--mc-space-3) var(--mc-space-4);
  border-radius: var(--mc-radius);
  background: var(--mc-bg-sunken);
  font-size: var(--mc-text-sm);
}

.answer__row {
  gap: var(--mc-space-2);
}

.answer__correct {
  color: var(--mc-success-fg);
  font-weight: var(--mc-font-semibold);
}

.answer__given {
  color: var(--mc-text);
}

.answer__analysis {
  margin: var(--mc-space-1) 0 0;
  color: var(--mc-text-secondary);
  white-space: pre-wrap;
}

.answer__manual {
  margin: var(--mc-space-1) 0 0;
  font-size: var(--mc-text-xs);
}
</style>
