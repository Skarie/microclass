<script setup lang="ts">
import RichText from '@/components/RichText.vue';
import type { GradedItem } from '@/api/types';
import { isRightOption, optionLabel } from './exam-result-format';

/** 复盘页的选项列表：正确项标绿，其余保持中性（与旧版逐一对应） */
defineProps<{ item: GradedItem }>();
</script>

<template>
  <div v-if="item.type === 'single' || item.type === 'multiple'" class="options">
    <div
      v-for="(opt, oi) in item.options"
      :key="oi"
      class="option"
      :class="{ 'option--right': isRightOption(item, oi) }"
    >
      <span class="option__label">{{ optionLabel(oi) }}</span>
      <RichText class="option__text" inline :text="opt" />
    </div>
  </div>
</template>

<style scoped>
.options {
  display: flex;
  flex-direction: column;
  gap: var(--mc-space-2);
}

.option {
  display: flex;
  align-items: center;
  gap: var(--mc-space-3);
  padding: var(--mc-space-3) var(--mc-space-4);
  border: 1px solid var(--mc-border);
  border-radius: var(--mc-radius);
}

.option--right {
  border-color: var(--mc-success);
  background: var(--mc-success-soft);
}

.option__label {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  flex: none;
  border-radius: var(--mc-radius-pill);
  background: var(--mc-bg-sunken);
  font-size: var(--mc-text-xs);
  font-weight: var(--mc-font-semibold);
}

.option__text {
  font-size: var(--mc-text-base);
}
</style>
