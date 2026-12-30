<script setup lang="ts">
  type Props = {
    modelValue: number | undefined;
  };
  const props: Props = defineProps<Props>();
</script>

<template>
  <v-progress-linear
    :model-value="props.modelValue"
    :bg-opacity="0.65"
    color="primary"
    height="25"
  >
    <template #default="{ value }">
      <strong class="text-white">{{ Math.ceil(value) }}%</strong>
    </template>
  </v-progress-linear>
</template>
