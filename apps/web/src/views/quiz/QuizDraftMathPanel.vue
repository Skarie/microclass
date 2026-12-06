<script setup lang="ts">
import Icon from '@/components/Icon.vue';
import { useDraftMathStore } from '@/composables/use-draft-math-context';
import QuizDraftMathAxes from './QuizDraftMathAxes.vue';
import QuizDraftMathFunctions from './QuizDraftMathFunctions.vue';
import QuizDraftMathShapes from './QuizDraftMathShapes.vue';

/**
 * 数学画板面板：桌面贴右侧、移动端为底部抽屉（可收起）。
 *
 * 面板只做「参数入口」，画布交互（点圆心、拖半径、选图形）在 useDraftMathCanvas；
 * 几何对象与自由笔迹共用同一个 strokes 数组与撤销栈，面板不另建历史。
 */
const math = useDraftMathStore();
</script>

<template>
  <aside v-if="math.panelOpen.value" class="math-panel" :data-math-panel="''" role="region" aria-label="数学画板面板">
    <header class="math-panel__head">
      <div class="math-panel__title-wrap">
        <Icon name="trending-up" :size="16" />
        <h2 class="math-panel__title">数学画板</h2>
      </div>
      <button
        class="mc-btn mc-btn--ghost mc-btn--sm math-panel__collapse"
        type="button"
        aria-label="收起数学面板"
        :aria-expanded="true"
        title="收起面板（Esc）"
        @click="math.panelOpen.value = false"
      >
        <Icon name="chevron-down" :size="14" />
        收起
      </button>
    </header>

    <div class="math-panel__body">
      <QuizDraftMathAxes />
      <QuizDraftMathFunctions />
      <QuizDraftMathShapes />
    </div>

    <div class="math-panel__export">
      <button
        class="mc-btn mc-btn--ghost mc-btn--sm math-panel__export-btn"
        type="button"
        aria-label="导出含坐标系"
        :aria-pressed="math.includeAxes.value"
        title="导出 PNG 时是否带上坐标系、函数与几何"
        @click="math.includeAxes.value = !math.includeAxes.value"
      >
        <Icon :name="math.includeAxes.value ? 'check' : 'download'" :size="14" />
        导出含坐标系/网格
      </button>
      <p class="math-panel__hint">关闭后只导出普通笔迹；函数与几何随坐标系一起导出。</p>
    </div>

    <footer class="math-panel__foot">
      <Icon name="info" :size="12" />
      <span>Esc 先取消选中，再收起面板；几何与笔画同一撤销栈。</span>
    </footer>
  </aside>

  <button
    v-else
    class="mc-btn mc-btn--primary mc-btn--sm math-panel__open"
    type="button"
    aria-label="展开数学面板"
    @click="math.panelOpen.value = true"
  >
    <Icon name="trending-up" :size="14" />
    数学面板
  </button>
</template>

<style scoped>
.math-panel {
  position: fixed;
  top: calc(var(--mc-topbar-height) + var(--mc-space-12));
  right: var(--mc-space-4);
  bottom: var(--mc-space-4);
  z-index: calc(var(--mc-z-modal) + 1);
  display: flex;
  flex-direction: column;
  width: min(360px, calc(100vw - var(--mc-space-8)));
  border: 1px solid var(--mc-border-strong);
  border-radius: var(--mc-radius-lg);
  background: var(--mc-bg-elevated);
  box-shadow: var(--mc-shadow-lg);
}

.math-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mc-space-2);
  padding: var(--mc-space-3);
  border-bottom: 1px solid var(--mc-border);
}

.math-panel__title-wrap {
  display: inline-flex;
  align-items: center;
  gap: var(--mc-space-2);
  color: var(--mc-primary-fg);
}

.math-panel__title {
  margin: 0;
  color: var(--mc-text);
  font-size: var(--mc-text-md);
  font-weight: var(--mc-font-semibold);
}

.math-panel__collapse {
  min-height: 28px;
  padding: 0 var(--mc-space-2);
  font-size: var(--mc-text-xs);
}

.math-panel__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--mc-space-3);
  overflow-y: auto;
  padding: var(--mc-space-3);
}

.math-panel__export {
  display: flex;
  flex-direction: column;
  gap: var(--mc-space-1);
  padding: var(--mc-space-2) var(--mc-space-3);
  border-top: 1px solid var(--mc-border);
}

.math-panel__export-btn {
  align-self: flex-start;
  min-height: 28px;
  padding: 0 var(--mc-space-2);
  font-size: var(--mc-text-xs);
}

.math-panel__export-btn[aria-pressed='true'] {
  border-color: var(--mc-primary-border);
  background: var(--mc-primary-soft);
  color: var(--mc-primary-fg);
}

.math-panel__hint,
.math-panel__foot {
  margin: 0;
  color: var(--mc-text-muted);
  font-size: var(--mc-text-xs);
  line-height: var(--mc-leading-snug);
}

.math-panel__foot {
  display: flex;
  align-items: center;
  gap: var(--mc-space-1);
  padding: var(--mc-space-2) var(--mc-space-3);
  border-top: 1px solid var(--mc-border);
}

.math-panel__open {
  position: fixed;
  right: var(--mc-space-4);
  bottom: var(--mc-space-4);
  z-index: calc(var(--mc-z-modal) + 1);
  min-height: var(--mc-touch-target-mobile);
  box-shadow: var(--mc-shadow-brand);
}

@media (max-width: 1023px) {
  /* 移动端：底部抽屉，最多 58vh，工具条仍在顶部 */
  .math-panel {
    top: auto;
    right: var(--mc-space-2);
    bottom: var(--mc-space-2);
    left: var(--mc-space-2);
    width: auto;
    max-height: 58vh;
  }

  .math-panel__body {
    flex: 1;
    min-height: 0;
    padding: var(--mc-space-2);
  }

  .math-panel__head {
    padding: var(--mc-space-2);
  }

  .math-panel__collapse {
    min-height: var(--mc-touch-target-mobile);
    font-size: var(--mc-text-sm);
  }

  .math-panel__export-btn {
    min-height: var(--mc-touch-target-mobile);
    font-size: var(--mc-text-sm);
  }

  .math-panel__foot {
    padding: var(--mc-space-2);
  }

  .math-panel__open {
    right: var(--mc-space-2);
    bottom: calc(var(--mc-space-12) + var(--mc-space-8));
    transform: none;
  }
}
</style>
