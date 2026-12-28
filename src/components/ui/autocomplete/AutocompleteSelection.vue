<script setup lang="ts">
  type Props = {
    summarizeSelection?: boolean;
    index: number;
    itemTitle: string;
    selectedCount: number;
    summaryI18nKey: string;
  };

  const props: Props = defineProps<Props>();
</script>

<template>
  <v-chip v-if="props.summarizeSelection && props.selectedCount < 2">
    <span>{{ props.itemTitle }}</span>
  </v-chip>
  <div v-else-if="props.summarizeSelection && props.index === 0">
    {{ $t(props.summaryI18nKey, { count: props.selectedCount }) }}
  </div>
  <v-chip v-else-if="!props.summarizeSelection">{{ props.itemTitle }}</v-chip>
</template>
