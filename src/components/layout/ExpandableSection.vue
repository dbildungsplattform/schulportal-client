<script setup lang="ts">
  import type { ModelRef } from 'vue';

  type Props = {
    title: string;
    toggleLabel: string;
    disabled?: boolean;
    testIdBase: string;
  };
  const props: Props = defineProps<Props>();
  const isOpen: ModelRef<boolean> = defineModel<boolean>({ required: true });
</script>

<template>
  <v-row
    class="align-center"
    no-gutters
  >
    <v-col cols="auto">
      <h3
        class="subtitle-1"
        :data-testid="`${props.testIdBase}-headline`"
      >
        {{ props.title }}
      </h3>
    </v-col>
    <v-col cols="auto">
      <v-btn
        :aria-expanded="isOpen.toString()"
        :aria-label="props.toggleLabel"
        :disabled="props.disabled"
        :data-testid="`${props.testIdBase}-toggle-button`"
        icon
        size="small"
        variant="plain"
        @click="isOpen = !isOpen"
      >
        <v-icon
          class="chevron"
          :class="{ rotate: isOpen }"
        >
          mdi-chevron-down
        </v-icon>
      </v-btn>
    </v-col>
  </v-row>

  <v-expand-transition>
    <div
      v-show="isOpen"
      :data-testid="`${props.testIdBase}-content`"
    >
      <slot />
    </div>
  </v-expand-transition>
</template>

<style scoped>
  .chevron {
    transition: transform 200ms ease;
  }
  .chevron.rotate {
    transform: rotate(180deg);
  }
</style>
