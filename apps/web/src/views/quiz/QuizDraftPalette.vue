<script setup lang="ts">
import Icon from '@/components/Icon.vue';
import { useDraft } from '@/composables/use-draft-context';
import type { DraftInk } from '@/composables/use-quiz-draft';

/**
 * 草稿墨色：墨黑 / 红 / 蓝 / 绿。
 *
 * 色块本身就是按钮（桌面 24px、移动 32px），选中态额外加一圈主色描边 + 勾，
 * 不靠颜色单独表达"选中"（色觉障碍也能分辨）。
 */
const { ink, setInk } = useDraft();

const COLORS: { value: DraftInk; label: string }[] = [
  { value: 'black', label: '墨黑' },
  { value: 'red', label: '红色' },
  { value: 'blue', label: '蓝色' },
  { value: 'green', label: '绿色' },
];
</script>

<template>
  <div class="draft-palette" role="group" aria-label="墨迹颜色">
    <button
      v-for="color in COLORS"
      :key="color.value"
      class="draft-palette__swatch"
      :class="[`draft-palette__swatch--${color.value}`, { 'draft-palette__swatch--on': ink === color.value }]"
      type="button"
      :aria-label="`${color.label}墨迹`"
      :aria-pressed="ink === color.value"
      @click="setInk(color.value)"
    >
      <Icon v-if="ink === color.value" class="draft-palette__check" name="check" :size="12" />
    </button>
  </div>
</template>

<style scoped>
.draft-palette {
  display: flex;
  align-items: center;
  gap: var(--mc-space-2);
}

.draft-palette__swatch {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 1px solid var(--mc-border-strong);
  border-radius: var(--mc-radius-pill);
  background: transparent;
  color: var(--mc-bg-elevated);
  cursor: pointer;
  transition: var(--mc-transition-colors);
}

.draft-palette__swatch--black {
  background: var(--mc-ink-black);
}

.draft-palette__swatch--red {
  background: var(--mc-ink-red);
}

.draft-palette__swatch--blue {
  background: var(--mc-ink-blue);
}

.draft-palette__swatch--green {
  background: var(--mc-ink-green);
}

.draft-palette__swatch:focus-visible {
  outline: var(--mc-focus-ring-width) solid var(--mc-primary);
  outline-offset: var(--mc-focus-ring-offset);
}

.draft-palette__swatch--on {
  box-shadow:
    0 0 0 2px var(--mc-bg-elevated),
    0 0 0 4px var(--mc-primary);
}

.draft-palette__check {
  pointer-events: none;
}

/* 白板纸面上四色是深墨，选中勾改成纸白才看得见 */
[data-draft-paper] .draft-palette__swatch {
  color: var(--mc-paper-bg);
}

/* 暗色主题下工具条仍是深色，深墨芯片会糊进底里：加一圈纸白把芯片托出来 */
html[data-theme='dark'] [data-draft-paper] .draft-palette__swatch {
  border-color: var(--mc-paper-bg);
  box-shadow: 0 0 0 2px var(--mc-paper-bg);
}

html[data-theme='dark'] [data-draft-paper] .draft-palette__swatch--on {
  box-shadow:
    0 0 0 2px var(--mc-paper-bg),
    0 0 0 4px var(--mc-primary);
}

@media (max-width: 1023px) {
  /* 浮动工具条 390 宽时，四色要紧挨着才能和动作组排进同一行 */
  .draft-palette {
    gap: var(--mc-space-1);
  }

  .draft-palette__swatch {
    width: 32px;
    height: 32px;
  }

  /* 触控目标补到 44px：视觉 32px，热区靠 ::after 外扩 */
  .draft-palette__swatch::after {
    content: '';
    position: absolute;
    inset: -6px;
  }
}
</style>
