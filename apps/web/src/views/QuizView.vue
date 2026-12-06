<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue';
import EmptyState from '@/components/EmptyState.vue';
import Icon from '@/components/Icon.vue';
import QuizDraftSnapshot from './quiz/QuizDraftSnapshot.vue';
import QuizHeader from './quiz/QuizHeader.vue';
import QuizResultHeader from './quiz/QuizResultHeader.vue';
import QuizStage from './quiz/QuizStage.vue';
import { useQuizSession } from '@/composables/use-quiz-session';
import { saveDraftSnapshotsForAttempt } from '@/composables/use-draft-snapshot';
import type { DraftStore } from '@/composables/use-draft-context';
import type { DraftMathStore } from '@/composables/use-draft-math-context';
import { useToastStore } from '@/stores/toast';
import type { DraftSnapshotItem } from '@/api/draft';

/**
 * 课后练习 = 只做编排：题头（练习/结果）、未解锁提示、空状态、刷题主区。
 * 取题/作答/标记/提交/结果统计在 use-quiz-session；
 * 单题、操作条、答题卡与键盘交互在 ./quiz/*。
 * `drafting` 只用于把批注中的交卷按钮一起禁用（画布层盖住了题头）。
 *
 * v7：交卷成功后把本题会话里所有有笔画的草稿存到服务端（失败只 toast，不阻断交卷），
 * 结果页当前题下方即可「查看草稿」。
 */
const session = useQuizSession();
const toast = useToastStore();
const drafting = ref(false);
const draftStore = shallowRef<DraftStore | null>(null);
const mathStore = shallowRef<DraftMathStore | null>(null);
const drafts = shallowRef(new Map<number, DraftSnapshotItem>());

const currentDraft = computed(() => {
  const qid = session.current?.id;
  return qid === undefined ? null : (drafts.value.get(qid) ?? null);
});

function onDraftStores(draft: DraftStore, math: DraftMathStore): void {
  draftStore.value = draft;
  mathStore.value = math;
}

/** 交卷：先判分，成功后保存草稿；草稿保存失败不影响交卷结果 */
async function onSubmit(): Promise<void> {
  const ok = await session.submit();
  if (!ok) return;
  const attemptId = session.result?.attemptId;
  if (!attemptId) return;
  try {
    const items = await saveDraftSnapshotsForAttempt('quiz', attemptId, draftStore.value, mathStore.value);
    drafts.value = new Map(items.map((item) => [item.questionId, item]));
  } catch {
    toast.warning('草稿未能保存');
  }
}
</script>

<template>
  <section v-if="session.loading && session.questions.length === 0" class="mc-col">
    <div class="mc-skeleton mc-skeleton--h160" />
    <div class="mc-skeleton mc-skeleton--h320" />
  </section>

  <EmptyState v-else-if="!session.data" icon="pen-line" title="无法加载练习" description="课时可能已被删除。" />

  <section v-else class="quiz">
    <QuizResultHeader
      v-if="session.result"
      :lesson-id="session.lessonId"
      :title="session.lesson?.title ?? ''"
      :result="session.result"
      :summary="session.summary"
      @retry="session.retry(session.count)"
    />
    <QuizHeader
      v-else
      :lesson-id="session.lessonId"
      :title="session.lesson?.title ?? ''"
      :total="session.questions.length"
      :answered="session.answeredCount"
      :unlocked="session.unlocked"
      :submitting="session.submitting"
      :drafting="drafting"
      @submit="onSubmit"
    />

    <div v-if="!session.unlocked" class="notice mc-card">
      <Icon name="shield" :size="16" /> 该课时尚未解锁练习（本地视频需看完 80%）。请先完整观看视频后再来作答。
    </div>

    <EmptyState
      v-if="session.questions.length === 0"
      icon="bank"
      title="本课时还没有配套题目"
      description="教师可在「题库管理」中创建题目并关联到该课时。"
    />
    <QuizStage v-else :flow="session" draft @draft-open-change="drafting = $event" @draft-stores="onDraftStores">
      <template #after-question>
        <QuizDraftSnapshot v-if="session.result && currentDraft" :item="currentDraft" :index="session.currentIndex" />
      </template>
    </QuizStage>
  </section>
</template>

<style scoped>
.quiz {
  display: flex;
  flex-direction: column;
  gap: var(--mc-space-3);
}

.notice {
  display: flex;
  align-items: center;
  gap: var(--mc-space-2);
  padding: var(--mc-space-3) var(--mc-space-4);
  border-color: transparent;
  background: var(--mc-warning-soft);
  color: var(--mc-warning-fg);
  font-size: var(--mc-text-sm);
}
</style>
