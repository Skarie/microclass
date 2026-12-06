<script setup lang="ts">
import Icon from '@/components/Icon.vue';
import QuizDraftModeSwitch from './QuizDraftModeSwitch.vue';
import QuizDraftToolbar from './QuizDraftToolbar.vue';
import { useDraft } from '@/composables/use-draft-context';

/**
 * 批注模式的工具条：贴在题卡上方，滚动时吸顶（题头 50px + 6px 间隙之下）。
 *
 * 这一条同时承担三件事：说明当前模式（Esc 退出后答题）、切回侧边草稿、退出批注。
 * 移动端没有 Esc，所以「退出」按钮必须一直在手边。
 */
const { close } = useDraft();
</script>

<template>
  <div class="draft-bar" data-draft-annotate-bar>
    <div class="draft-bar__lead">
      <p class="draft-bar__hint">
        <Icon name="pen-line" :size="14" />
        <span>批注模式：Esc 退出后答题</span>
      </p>
      <div class="draft-bar__actions">
        <QuizDraftModeSwitch class="draft-bar__mode" />
        <button class="draft-bar__exit" type="button" aria-label="退出批注并恢复答题" @click="close">
          <Icon name="check" :size="14" />
          <span>退出批注</span>
        </button>
      </div>
    </div>

    <QuizDraftToolbar />
  </div>
</template>

<style scoped>
.draft-bar {
  position: sticky;
  top: calc(var(--mc-topbar-height) + 56px);
  z-index: var(--mc-z-sticky);
  display: flex;
  flex-direction: column;
  gap: var(--mc-space-1);
  border: 1px solid var(--mc-primary-border);
  border-radius: var(--mc-radius-xs);
  background: var(--mc-bg-elevated);
  box-shadow: var(--mc-shadow-sm);
}

.draft-bar__lead {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--mc-space-2);
  padding: var(--mc-space-2) var(--mc-space-3) 0;
}

.draft-bar__hint {
  display: inline-flex;
  align-items: center;
  gap: var(--mc-space-1);
  margin: 0;
  color: var(--mc-primary-fg);
  font-size: var(--mc-text-xs);
  font-weight: var(--mc-font-medium);
}

.draft-bar__actions {
  display: flex;
  align-items: center;
  gap: var(--mc-space-2);
  margin-left: auto;
}

.draft-bar__mode {
  min-width: 220px;
}

.draft-bar__exit {
  display: inline-flex;
  align-items: center;
  gap: var(--mc-space-1);
  min-height: 28px;
  padding: 0 var(--mc-space-2);
  border: 1px solid var(--mc-primary-border);
  border-radius: var(--mc-radius-xs);
  background: var(--mc-primary-soft);
  color: var(--mc-primary-fg);
  font: inherit;
  font-size: var(--mc-text-xs);
  font-weight: var(--mc-font-medium);
  cursor: pointer;
  white-space: nowrap;
  transition: var(--mc-transition-colors);
}

@media (hover: hover) and (pointer: fine) {
  .draft-bar__exit:hover {
    border-color: var(--mc-primary);
    background: var(--mc-primary);
    color: var(--mc-text-inverse);
  }
}

.draft-bar__exit:focus-visible {
  outline: var(--mc-focus-ring-width) solid var(--mc-primary);
  outline-offset: var(--mc-focus-ring-offset);
}

@media (max-width: 1023px) {
  .draft-bar {
    top: var(--mc-topbar-height);
  }

  .draft-bar__lead {
    padding: var(--mc-space-2) var(--mc-space-3);
  }

  .draft-bar__actions {
    width: 100%;
    margin-left: 0;
  }

  .draft-bar__mode {
    flex: 1;
    min-width: 0;
  }

  .draft-bar__exit {
    min-height: var(--mc-touch-target-mobile);
    padding: 0 var(--mc-space-3);
    font-size: var(--mc-text-sm);
  }
}
</style>
