<script setup lang="ts">
  import LayoutCard from '@/components/cards/LayoutCard.vue';
  import type { ModelRef } from 'vue';

  type Props = {
    titleId: string;
    hideCloseButton?: boolean;
  };
  const props: Props = defineProps<Props>();
  const isVisible: ModelRef<boolean> = defineModel<boolean>({ required: true });
</script>

<template>
  <v-dialog
    v-model="isVisible"
    :aria-labelledby="props.titleId"
    persistent
  >
    <LayoutCard
      :closable="!props.hideCloseButton"
      @on-close-clicked="isVisible = false"
    >
      <template #header>
        <span :id="props.titleId"><slot name="title" /></span>
      </template>
      <v-card-text>
        <slot name="message">
          <v-container>
            <v-row class="text-body bold justify-center">
              <v-col cols="9">
                <slot />
              </v-col>
            </v-row>
          </v-container>
        </slot>
      </v-card-text>
      <v-card-actions class="justify-center">
        <v-row class="flex-column flex-sm-row flex-nowrap flex-sm-wrap justify-center">
          <slot name="actions" />
        </v-row>
      </v-card-actions>
    </LayoutCard>
  </v-dialog>
</template>
