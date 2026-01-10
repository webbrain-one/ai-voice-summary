<script setup lang="ts">
import { cn } from '@/utils/cn'

const props = defineProps<{
  class?: string
}>()
</script>

<template>
  <div :class="cn('prose prose-sm max-w-none', props.class)">
    <slot />
  </div>
</template>
