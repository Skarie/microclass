<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import QuizActionBar from './QuizActionBar.vue';
import QuizAnswerDock from './QuizAnswerDock.vue';
import QuizDraftImageMover from './QuizDraftImageMover.vue';
import QuizDraftOverlay from './QuizDraftOverlay.vue';
import QuizDraftToggle from './QuizDraftToggle.vue';
import QuizQuestionCard from './QuizQuestionCard.vue';
import { useQuizDraft } from '@/composables/use-quiz-draft';
import { provideDraft, type DraftStore } from '@/composables/use-draft-context';
import { provideDraftMath, type DraftMathStore } from '@/composables/use-draft-math-context';
import { useDraftMath } from '@/composables/use-draft-math';
import { useQuizHotkeys } from '@/composables/use-quiz-hotkeys';
import type { QuizFlowState } from '@/composables/use-quiz-flow';

/**
 * 单题流主区：单题卡片 + 底部操作条 + 右侧答题卡/移动抽屉。
 * 练习、考试、错题本共用；页面用 after-question 插槽追加各自的操作（如看解析/标记掌握）。
 *
 * 传 draft 时开启草稿：题号旁的小胶囊打开一块铺满可视区的透明批注画布，
 * 题目/选项/答题卡都在墨迹下面。批注期间题卡选项、底部翻页与交卷都关住，
 * 退出后恢复；状态仍在 useQuizDraft，Esc 与焦点回收由批注层自己处理。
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

const emit = defineEmits<{
  'draft-open-change': [open: boolean];
  /** 把本页唯一的草稿/数学 store 交给页面：交卷时采集快照用 */
  'draft-stores': [draft: DraftStore, math: DraftMathStore];
}>();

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

/* 草稿状态：本组件提供，批注层 / 入口胶囊各自 inject（同一批 ref） */
const draftStore = provideDraft(useQuizDraft());
const { open: draftOpen, select: selectDraft } = draftStore;
/* 数学画板与草稿共享 strokes：几何对象就是 kind=math-* 的笔画 */
const mathStore = provideDraftMath(useDraftMath(draftStore));
/* 页面（练习/考试）需要同一份 store 在交卷后采集快照：创建时一次性交出去 */
emit('draft-stores', draftStore, mathStore);

/** 批注中题卡整体禁用：画布挡住指针 + disabled 挡住 Tab，双保险 */
const cardDisabled = computed(() => Boolean(currentGraded.value) || draftOpen.value);
/** 交卷按钮在页面题头里，靠这个事件让页面一起禁用 */
watch(draftOpen, (open) => emit('draft-open-change', open), { immediate: true });

// 换题只切当前题号：每题笔画留在 Map 里，切回来仍是原内容
watch(
  () => current.value?.id ?? null,
  (id) => selectDraft(id),
  { immediate: true },
);

/** 入口胶囊：批注层关闭后把焦点送回它（否则键盘用户会掉到 body 上） */
const draftToggle = ref<{ focus: () => void } | null>(null);
watch(draftOpen, (open) => {
  if (open) return;
  void nextTick().then(() => draftToggle.value?.focus());
});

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
      <QuizQuestionCard
        v-if="current"
        :q="current"
        :index="flow.currentIndex"
        :answer="currentAnswer"
        :picked="currentPicked"
        :marked="currentMarked"
        :graded="currentGraded"
        :disabled="cardDisabled"
        :markable="showMark && !draftOpen"
        @pick="flow.choose"
        @input="onInput"
        @mark="onMark"
      >
        <template v-if="draft" #draft>
          <QuizDraftToggle ref="draftToggle" />
        </template>
      </QuizQuestionCard>

      <slot name="after-question" />

      <QuizActionBar
        :index="flow.currentIndex"
        :total="flow.questions.length"
        :marked="currentMarked"
        :revealed="flow.revealed"
        :show-mark="showMark"
        :disabled="draftOpen"
        @prev="flow.prev"
        @next="flow.next"
        @mark="onMark"
        @card="openCard"
      />
    </div>

    <QuizAnswerDock
      :flow="flow"
      :open="sheetOpen"
      :drawer-open="drawerOpen"
      :mode="mode"
      :show-count="showCount"
      :blocked="draftOpen"
      @close-sheet="sheetOpen = false"
      @close-drawer="drawerOpen = false"
    />

    <!-- 移动题图常驻：退出批注后图片变换要保留，切题时也要按题恢复 -->
    <QuizDraftImageMover v-if="draft" :question-id="current?.id ?? null" />

    <QuizDraftOverlay v-if="draft && current && draftOpen" :index="flow.currentIndex" />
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
