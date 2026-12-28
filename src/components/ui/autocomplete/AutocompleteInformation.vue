<script setup lang="ts">
  type Props = {
    isLoading?: boolean;
    summaryI18nKey: string;
    count?: number;
  };

  const props: Props = withDefaults(defineProps<Props>(), {
    count: 0,
    isLoading: false,
  });
</script>

<template>
  <v-list-item>
    <v-progress-circular
      v-if="props.isLoading"
      indeterminate
    />
    <span
      v-else
      class="filter-header"
    >
      {{
        $t(
          props.summaryI18nKey,
          {
            count: props.count,
          },
          props.count as number,
        )
      }}
    </span>
  </v-list-item>
</template>
