<script setup lang="ts">
import RichText from '@/components/RichText.vue';
import QuizDraftSnapshot from '../quiz/QuizDraftSnapshot.vue';
import ExamResultAnswer from './ExamResultAnswer.vue';
import ExamResultOptions from './ExamResultOptions.vue';
import { EXAM_TYPE_LABEL, legacyImageUrl, resultBadgeClass, resultBadgeText } from './exam-result-format';
import type { DraftSnapshotItem } from '@/api/draft';
import type { GradedItem } from '@/api/types';

/**
 * 考试成绩单题卡：题号/题型/题干/结果徽标 + 选项 + 作答与解析。
 * `draft` 有值时在卡片下方追加「查看草稿」（只读回看）。
 */
defineProps<{
  item: GradedItem;
  index: number;
  draft?: DraftSnapshotItem | null;
}>();
</script>

<template>
  <li class="question mc-card">
    <div class="question__head">
      <span class="question__index">{{ index + 1 }}</span>
      <span class="mc-badge">{{ EXAM_TYPE_LABEL[item.type] }}</span>
      <RichText class="question__stem" :text="item.stem" />
      <span class="mc-badge" :class="resultBadgeClass(item)">{{ resultBadgeText(item) }}</span>
    </div>

    <img
      v-if="legacyImageUrl(item)"
      class="question__image"
      :src="legacyImageUrl(item)"
      :alt="`第 ${index + 1} 题配图`"
      loading="lazy"
    />

    <ExamResultOptions :item="item" />
    <ExamResultAnswer :item="item" />

    <QuizDraftSnapshot v-if="draft" :item="draft" :index="index" />
  </li>
</template>

<style scoped>
.question {
  display: flex;
  flex-direction: column;
  gap: var(--mc-space-3);
  padding: var(--mc-space-5);
}

.question__head {
  display: flex;
  align-items: flex-start;
  gap: var(--mc-space-3);
}

.question__index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  flex: none;
  border-radius: var(--mc-radius-sm);
  background: var(--mc-primary-soft);
  color: var(--mc-primary-fg);
  font-size: var(--mc-text-xs);
  font-weight: var(--mc-font-bold);
}

.question__stem {
  flex: 1;
  font-size: var(--mc-text-md);
  font-weight: var(--mc-font-medium);
  white-space: pre-wrap;
}

.question__image {
  max-width: 100%;
  max-height: 320px;
  align-self: flex-start;
  border-radius: var(--mc-radius);
  border: 1px solid var(--mc-border);
}
</style>
