<script setup lang="ts">
  type Props = {
    visible?: boolean;
  };
  const props: Props = withDefaults(defineProps<Props>(), { visible: false });
</script>

<template>
  <output
    :class="{ 'd-sr-only': !props.visible }"
    data-testid="screenreader-output"
  >
    <slot />
  </output>
</template>
