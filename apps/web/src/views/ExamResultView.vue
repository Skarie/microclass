<script setup lang="ts">
/**
 * 考试成绩复盘页：得分卡 + 逐题回看（作答、参考答案、解析）。
 *
 * v7：交卷时保存的草稿可逐题「查看草稿」；教师/管理员通过
 * `?userId=<学员 id>` 打开学员答卷时同样能看到草稿（入口在成绩单行）。
 * 单题卡已拆到 ./exam-result/ExamResultQuestion，本页只保留得分卡与列表编排。
 */
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { api } from '@/api/client';
import { useAsync } from '@/composables/useAsync';
import Icon from '@/components/Icon.vue';
import PageHeader from '@/components/PageHeader.vue';
import EmptyState from '@/components/EmptyState.vue';
import ExamResultQuestion from './exam-result/ExamResultQuestion.vue';
import { fetchDraftSnapshots, type DraftSnapshotItem } from '@/api/draft';
import type { GradedItem } from '@/api/types';

interface ExamResultStudent {
  id: number;
  username: string;
  display_name: string;
}

interface ExamResultResponse {
  attemptId: number;
  score: number;
  total: number;
  passed: boolean;
  need: number;
  usedSeconds: number;
  manual: number;
  results: GradedItem[];
  created_at: number;
  student?: ExamResultStudent;
}

const route = useRoute();
const examId = computed(() => Number(route.params.id));
/** 教师/管理员查看学员答卷：?userId=123（学员自己传别人 id 会被后端 403） */
const studentId = computed(() => {
  const raw = route.query.userId;
  const value = typeof raw === 'string' ? Number(raw) : NaN;
  return Number.isInteger(value) && value > 0 ? value : undefined;
});

const { data, loading, run } = useAsync<ExamResultResponse>(() =>
  api.get<ExamResultResponse>(
    `/exams/${examId.value}/result`,
    studentId.value ? { userId: studentId.value } : undefined,
  ),
);

const results = computed<GradedItem[]>(() => data.value?.results ?? []);
const percentValue = computed(() => {
  const d = data.value;
  if (!d || d.total <= 0) return 0;
  return Math.round((d.score / d.total) * 100);
});
const correctCount = computed(() => results.value.filter((r) => r.correct === true).length);
const wrongCount = computed(() => results.value.filter((r) => r.correct === false).length);
const headerTitle = computed(() => (data.value?.student ? '学员答卷' : '考试成绩'));
const headerDescription = computed(() => {
  const student = data.value?.student;
  if (student) {
    const name = student.display_name || student.username;
    return `正在查看 ${name}（${student.username}）的答卷：逐题复盘与草稿回看。`;
  }
  return '逐题复盘得分与解析；错题可一键加入错题本。';
});

/** 题号 → 交卷快照；读取失败只影响「查看草稿」入口，不影响成绩展示 */
const snapshots = ref(new Map<number, DraftSnapshotItem>());
function draftOf(qid: number): DraftSnapshotItem | null {
  return snapshots.value.get(qid) ?? null;
}

watch(
  () => data.value?.attemptId,
  async (attemptId) => {
    snapshots.value = new Map();
    if (!attemptId) return;
    try {
      const items = await fetchDraftSnapshots('exam', attemptId);
      snapshots.value = new Map(items.map((item) => [item.questionId, item]));
    } catch {
      /* 只读增强：接口失败时安静降级，不弹 toast 打扰复盘 */
    }
  },
  { immediate: true },
);

function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function formatTime(ms: number): string {
  return new Date(ms * 1000).toLocaleString('zh-CN');
}
</script>

<template>
  <section v-if="loading && !data" class="mc-col">
    <div class="mc-skeleton mc-skeleton--h180" />
    <div class="mc-skeleton mc-skeleton--h320" />
  </section>

  <section v-else-if="!data" class="mc-card loadfail">
    <EmptyState icon="exam" title="暂无考试成绩" description="可能还没有交卷，或考试已被删除。" />
    <div class="mc-row loadfail__actions">
      <button class="mc-btn" type="button" :disabled="loading" @click="run()">
        {{ loading ? '重试中…' : '重试' }}
      </button>
      <RouterLink class="mc-btn mc-btn--primary" :to="{ name: 'hall' }">返回课程大厅</RouterLink>
    </div>
  </section>

  <section v-else class="result mc-col">
    <PageHeader
      :title="headerTitle"
      :description="headerDescription"
      icon="stats"
      :breadcrumb="[{ label: '课程大厅', to: '/' }, { label: headerTitle }]"
    >
      <template #actions>
        <RouterLink v-if="data.student" class="mc-btn mc-btn--sm" :to="{ name: 'admin-exams' }">
          <Icon name="arrow-left" :size="16" />
          返回成绩单
        </RouterLink>
        <RouterLink class="mc-btn mc-btn--sm" :to="{ name: 'wrong-book' }">
          <Icon name="wrong" :size="16" />
          查看错题本
        </RouterLink>
        <RouterLink class="mc-btn mc-btn--sm" :to="{ name: 'me' }">
          <Icon name="user" :size="16" />
          我的成绩单
        </RouterLink>
      </template>
    </PageHeader>

    <header class="mc-card result__score">
      <div class="scorecard" :class="data.passed ? 'scorecard--pass' : 'scorecard--fail'">
        <span class="scorecard__num">{{ data.score }}</span>
        <span class="scorecard__total">/ {{ data.total }}</span>
        <span class="scorecard__percent">{{ percentValue }}%</span>
      </div>

      <div class="mc-col result__score-info">
        <div class="mc-row mc-row--wrap">
          <h2 class="result__title">{{ data.passed ? '恭喜通过考试' : '本次未通过，继续加油' }}</h2>
          <span class="mc-badge" :class="data.passed ? 'mc-badge--success' : 'mc-badge--danger'">
            {{ data.passed ? '及格' : '不及格' }}
          </span>
          <span v-if="data.manual > 0" class="mc-badge mc-badge--warning">{{ data.manual }} 题待自评</span>
        </div>

        <div class="mc-grid mc-grid--stats result__metrics">
          <div class="metric">
            <span class="mc-muted metric__label">及格线</span>
            <span class="metric__value"
              >{{ data.need }} <small>/ {{ data.total }} 分</small></span
            >
          </div>
          <div class="metric">
            <span class="mc-muted metric__label">用时</span>
            <span class="metric__value mc-mono">{{ formatDuration(data.usedSeconds) }}</span>
          </div>
          <div class="metric">
            <span class="mc-muted metric__label">答对 / 答错</span>
            <span class="metric__value"
              >{{ correctCount }} <small>/ {{ wrongCount }}</small></span
            >
          </div>
          <div class="metric">
            <span class="mc-muted metric__label">交卷时间</span>
            <span class="metric__value metric__value--time">{{ formatTime(data.created_at) }}</span>
          </div>
        </div>

        <div class="mc-row mc-row--wrap result__actions">
          <RouterLink class="mc-btn mc-btn--primary" :to="{ name: 'hall' }">返回课程大厅</RouterLink>
          <RouterLink class="mc-btn" :to="{ name: 'me' }">我的成绩单</RouterLink>
          <RouterLink class="mc-btn" :to="{ name: 'wrong-book' }">查看错题本</RouterLink>
        </div>
      </div>
    </header>

    <h3 class="result__section-title">逐题复盘</h3>

    <EmptyState
      v-if="results.length === 0"
      icon="pen-line"
      title="没有可复盘的题目"
      description="本次答卷没有记录到题目结果。"
    />

    <ol v-else class="qlist">
      <ExamResultQuestion
        v-for="(item, index) in results"
        :key="item.qid"
        :item="item"
        :index="index"
        :draft="draftOf(item.qid)"
      />
    </ol>
  </section>
</template>

<style scoped>
.loadfail {
  padding: var(--mc-space-4);
}

.loadfail__actions {
  justify-content: center;
  padding-bottom: var(--mc-space-4);
}

.result__score {
  display: flex;
  align-items: flex-start;
  gap: var(--mc-space-6);
  padding: var(--mc-space-5);
}

.scorecard {
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 168px;
  padding: var(--mc-space-5);
  border-radius: var(--mc-radius-lg);
  background: var(--mc-bg-sunken);
}

.scorecard--pass {
  background: var(--mc-success-soft);
  color: var(--mc-success-fg);
}

.scorecard--fail {
  background: var(--mc-danger-soft);
  color: var(--mc-danger-fg);
}

.scorecard__num {
  font-size: var(--mc-text-2xl);
  font-weight: var(--mc-font-bold);
  line-height: var(--mc-leading-display);
}

.scorecard__total {
  font-size: var(--mc-text-sm);
  opacity: 0.85;
}

.scorecard__percent {
  margin-top: var(--mc-space-1);
  font-size: var(--mc-text-md);
  font-weight: var(--mc-font-semibold);
}

.result__score-info {
  flex: 1;
  min-width: 0;
}

.result__title {
  font-size: var(--mc-text-lg);
}

.result__metrics {
  gap: var(--mc-space-3);
}

.metric {
  display: flex;
  flex-direction: column;
  gap: var(--mc-space-1);
  padding: var(--mc-space-3) var(--mc-space-4);
  border: 1px solid var(--mc-border);
  border-radius: var(--mc-radius);
  background: var(--mc-bg-sunken);
}

.metric__label {
  font-size: var(--mc-text-xs);
}

.metric__value {
  font-size: var(--mc-text-lg);
  font-weight: var(--mc-font-bold);
  line-height: var(--mc-leading-display);
}

.metric__value small {
  font-size: var(--mc-text-xs);
  font-weight: var(--mc-font-normal);
  color: var(--mc-text-muted);
}

.metric__value--time {
  font-size: var(--mc-text-sm);
  font-weight: var(--mc-font-medium);
  color: var(--mc-text-secondary);
}

.result__section-title {
  font-size: var(--mc-text-md);
}

.qlist {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--mc-space-4);
}

@media (max-width: 900px) {
  .result__score {
    flex-direction: column;
  }

  .scorecard {
    width: 100%;
  }
}
</style>
