<script setup lang="ts">
  type Props = {
    modelValue: number | undefined;
  };
  const props: Props = defineProps<Props>();
</script>

<template>
  <v-progress-linear
    :model-value="props.modelValue"
    color="primary"
    height="25"
  >
    <template #default="{ value }">
      <strong class="text-white">{{ Math.ceil(value) }}%</strong>
    </template>
  </v-progress-linear>
</template>
