<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import QuizActionBar from './QuizActionBar.vue';
import QuizAnswerDock from './QuizAnswerDock.vue';
import QuizDraftAnnotateBar from './QuizDraftAnnotateBar.vue';
import QuizDraftAnnotatedCard from './QuizDraftAnnotatedCard.vue';
import QuizDraftBoard from './QuizDraftBoard.vue';
import QuizDraftPad from './QuizDraftPad.vue';
import QuizDraftToggle from './QuizDraftToggle.vue';
import QuizQuestionCard from './QuizQuestionCard.vue';
import { useQuizDraft } from '@/composables/use-quiz-draft';
import { provideDraft } from '@/composables/use-draft-context';
import { useQuizHotkeys } from '@/composables/use-quiz-hotkeys';
import type { QuizFlowState } from '@/composables/use-quiz-flow';

/**
 * 单题流主区：单题卡片 + 底部操作条 + 右侧答题卡/移动抽屉。
 * 练习、考试、错题本共用；页面用 after-question 插槽追加各自的操作（如看解析/标记掌握）。
 *
 * 传 draft 时开启草稿（题号旁小胶囊进入），三种界面共用一份按题存的内存笔画：
 * 侧边抽屉、题目批注层、全屏白板。状态集中在 useQuizDraft，这里只做编排与 Esc 收口。
 */
const props = withDefaults(
  defineProps<{
    flow: QuizFlowState;
    mode?: 'quiz' | 'wrong' | 'exam';
    showCount?: boolean;
    showMark?: boolean;
    /** 练习/考试开启题目旁草稿；错题本不开启 */
    draft?: boolean;
  }>(),
  { mode: 'quiz', showCount: true, showMark: true, draft: false },
);

const drawerOpen = ref(false);
const sheetOpen = ref(true);
const narrow = ref(false);

let mediaQuery: MediaQueryList | null = null;
function syncNarrow(): void {
  narrow.value = mediaQuery?.matches ?? false;
}
onMounted(() => {
  mediaQuery = window.matchMedia('(max-width: 1023px)');
  syncNarrow();
  mediaQuery.addEventListener('change', syncNarrow);
});
onBeforeUnmount(() => mediaQuery?.removeEventListener('change', syncNarrow));

const current = computed(() => props.flow.current);
const currentAnswer = computed(() => {
  const q = current.value;
  return q ? (props.flow.answers[q.id] ?? '') : '';
});
const currentPicked = computed(() => (current.value ? props.flow.pickedOf(current.value.id) : []));
const currentMarked = computed(() => (current.value ? props.flow.isMarked(current.value.id) : false));
const currentGraded = computed(() => (current.value ? props.flow.gradedOf(current.value.id) : null));

/* 草稿状态：本组件提供，草稿子组件各自 inject（同一批 ref） */
const {
  open: draftOpen,
  mode: draftMode,
  board: draftBoard,
  annotating: draftAnnotating,
  select: selectDraft,
  close: closeDraft,
  toggleBoard,
} = provideDraft(useQuizDraft());

/* 批注时画布铺在题卡上，侧边抽屉与白板此时都不挂载，保证同一时间只有一块画板 */
const annotatingCard = computed(() => draftAnnotating.value && !draftBoard.value);
const padOpen = computed(() => draftOpen.value && draftMode.value === 'side' && !draftBoard.value);
/** 批注模式下题卡整体禁用：覆盖层挡指针 + disabled 挡键盘，双保险 */
const cardDisabled = computed(() => Boolean(currentGraded.value) || annotatingCard.value);

// 换题只切当前题号：每题笔画留在 Map 里，切回来仍是原内容
watch(
  () => current.value?.id ?? null,
  (id) => selectDraft(id),
  { immediate: true },
);

/** 入口胶囊：草稿关闭后把焦点送回它（否则键盘用户会掉到 body 上） */
const draftToggle = ref<{ focus: () => void } | null>(null);
watch(draftOpen, (open) => {
  if (open) return;
  void nextTick().then(() => draftToggle.value?.focus());
});

/** Esc 逐层收口：白板 → 批注/侧边 → 都不在就不拦 */
function onEscape(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return;
  if (draftBoard.value) {
    toggleBoard();
    return;
  }
  if (draftOpen.value) closeDraft();
}
onMounted(() => window.addEventListener('keydown', onEscape));
onBeforeUnmount(() => window.removeEventListener('keydown', onEscape));

function onInput(value: string): void {
  const q = current.value;
  if (q) props.flow.setAnswer(q.id, value);
}

function onMark(): void {
  const q = current.value;
  if (q) props.flow.toggleMark(q.id);
}

function openCard(): void {
  if (narrow.value) drawerOpen.value = true;
  else sheetOpen.value = !sheetOpen.value;
}

useQuizHotkeys({
  current: () => current.value,
  revealed: () => props.flow.revealed,
  choose: (value) => props.flow.choose(value),
  next: () => props.flow.next(),
  prev: () => props.flow.prev(),
  blocked: () => drawerOpen.value || draftOpen.value,
});
</script>

<template>
  <div class="quiz__body" :class="{ 'quiz__body--solo': !sheetOpen }">
    <div class="quiz__main">
      <QuizDraftAnnotateBar v-if="draft && current && annotatingCard" />

      <QuizDraftAnnotatedCard :active="draft && annotatingCard" :index="flow.currentIndex">
        <QuizQuestionCard
          v-if="current"
          :q="current"
          :index="flow.currentIndex"
          :answer="currentAnswer"
          :picked="currentPicked"
          :marked="currentMarked"
          :graded="currentGraded"
          :disabled="cardDisabled"
          :markable="showMark && !annotatingCard"
          @pick="flow.choose"
          @input="onInput"
          @mark="onMark"
        >
          <template v-if="draft" #draft>
            <QuizDraftToggle ref="draftToggle" />
          </template>
        </QuizQuestionCard>
      </QuizDraftAnnotatedCard>

      <slot name="after-question" />

      <QuizActionBar
        :index="flow.currentIndex"
        :total="flow.questions.length"
        :marked="currentMarked"
        :revealed="flow.revealed"
        :show-mark="showMark"
        @prev="flow.prev"
        @next="flow.next"
        @mark="onMark"
        @card="openCard"
      />
    </div>

    <QuizAnswerDock
      v-if="!draftOpen || narrow"
      :flow="flow"
      :open="sheetOpen"
      :drawer-open="drawerOpen"
      :mode="mode"
      :show-count="showCount"
      @close-sheet="sheetOpen = false"
      @close-drawer="drawerOpen = false"
    />

    <QuizDraftPad v-if="draft && current" :open="padOpen" :index="flow.currentIndex" />

    <QuizDraftBoard v-if="draft && current && draftBoard" :index="flow.currentIndex" :stem="current.stem" />
  </div>
</template>

<style scoped>
.quiz__body {
  display: grid;
  grid-template-columns: minmax(0, 800px) 284px;
  gap: var(--mc-space-4);
  align-items: start;
  justify-content: center;
  width: 100%;
  /* 800 + 16 + 284 = 1100：正好等于题头宽度，两者左右边线对齐 */
  max-width: 1100px;
  margin: 0 auto;
}

.quiz__body--solo {
  grid-template-columns: minmax(0, 800px);
  max-width: 800px;
}

.quiz__main {
  display: flex;
  flex-direction: column;
  gap: var(--mc-space-3);
  min-width: 0;
}

@media (max-width: 1279px) {
  .quiz__body {
    grid-template-columns: minmax(0, 1fr) 284px;
  }

  .quiz__body--solo {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 1023px) {
  .quiz__body {
    grid-template-columns: minmax(0, 1fr);
    padding-bottom: calc(var(--mc-space-12) + var(--mc-space-10));
  }
}
</style>
