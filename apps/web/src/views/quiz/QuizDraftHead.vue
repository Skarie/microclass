<script setup lang="ts">
import { computed } from 'vue';
import Icon from '@/components/Icon.vue';
import { useDraft } from '@/composables/use-draft-context';

/**
 * 工具条左侧的状态区：默认显示操作提示；曲线进行中换成「曲线 · N 个点 + 完成 / 取消」。
 *
 * 单独拆出来是因为移动端只在曲线进行时才显示这一行（其它时候整行隐藏，少盖题干），
 * 桌面端用 `display: contents` 把它摊平进主工具条，视觉上仍是一条横条。
 */
const { tool, eraseMode, curvePoints, curvePending, finishCurve, cancelCurve } = useDraft();

const hint = computed(() => {
  if (tool.value === 'move') return '拖动图片 · 方向键微调';
  if (tool.value === 'text') return '文字 · 点画布输入，方向键微调';
  if (tool.value === 'eraser') {
    return eraseMode.value === 'pixel' ? '橡皮 · 局部擦：只擦碰到的像素' : '橡皮 · 整笔擦：碰到哪条删哪条';
  }
  return '批注中 · 退出后继续答题';
});
</script>

<template>
  <div class="draft-head" :class="{ 'draft-head--curve': curvePending }">
    <div v-if="curvePending" class="draft-head__curve" role="status" aria-live="polite">
      <span class="draft-head__curve-text">曲线 · {{ curvePoints.length }} 个点</span>
      <button
        class="mc-btn mc-btn--ghost mc-btn--sm draft-head__curve-btn"
        type="button"
        aria-label="完成曲线"
        title="完成曲线（Enter 或双击）"
        @click="finishCurve"
      >
        完成
      </button>
      <button
        class="mc-btn mc-btn--ghost mc-btn--sm draft-head__curve-btn"
        type="button"
        aria-label="取消曲线"
        title="取消当前曲线（Esc）"
        @click="cancelCurve"
      >
        取消
      </button>
    </div>
    <p v-else class="draft-head__hint">
      <Icon name="pen-line" :size="14" />
      <span>{{ hint }}</span>
    </p>
  </div>
</template>

<style scoped>
.draft-head {
  display: contents;
}

.draft-head__hint {
  display: inline-flex;
  order: 0;
  align-items: center;
  gap: var(--mc-space-1);
  margin: 0;
  color: var(--mc-text-secondary);
  font-size: var(--mc-text-xs);
  white-space: nowrap;
}

.draft-head__curve {
  display: inline-flex;
  order: 0;
  align-items: center;
  gap: var(--mc-space-1);
}

.draft-head__curve-text {
  color: var(--mc-primary-fg);
  font-size: var(--mc-text-xs);
  font-weight: var(--mc-font-semibold);
  white-space: nowrap;
}

.draft-head__curve-btn {
  min-height: 28px;
  padding: 0 var(--mc-space-2);
  font-size: var(--mc-text-xs);
}

@media (max-width: 1279px) {
  .draft-head__hint span {
    display: none;
  }
}

@media (max-width: 1023px) {
  /* 移动端默认不放提示行：工具条每多一行就多盖住一截题干；曲线进行中才单独占一行 */
  .draft-head {
    display: none;
  }
  .draft-head--curve {
    display: flex;
    align-items: center;
    gap: var(--mc-space-2);
    width: 100%;
  }
  .draft-head__curve {
    flex: 1;
    min-width: 0;
  }
  .draft-head__curve-text {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .draft-head__curve-btn {
    min-height: var(--mc-touch-target-mobile);
    padding: 0 var(--mc-space-2);
    font-size: var(--mc-text-sm);
  }
}
</style>
