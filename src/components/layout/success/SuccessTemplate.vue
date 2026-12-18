<script setup lang="ts">
  import SuccessIcon from '@/components/icons/SuccessIcon.vue';
  import Divider from '@/components/ui/Divider.vue';
  import { type VNode } from 'vue';

  defineSlots<{
    message(): VNode[];
    icon?(): VNode[];
    description(): VNode[];
    default(): VNode[];
    actions(): VNode[];
  }>();
</script>

<template>
  <v-container>
    <v-row class="justify-center">
      <v-col
        class="subtitle-1"
        cols="auto"
      >
        <slot name="message" />
      </v-col>
    </v-row>
    <v-row class="justify-center">
      <v-col cols="auto">
        <slot name="icon">
          <SuccessIcon />
        </slot>
      </v-col>
    </v-row>
    <v-row class="justify-center">
      <v-col
        class="subtitle-2"
        cols="auto"
      >
        <slot name="description" />
      </v-col>
    </v-row>
    <v-row class="justify-center">
      <v-col cols="auto">
        <slot />
      </v-col>
    </v-row>
    <Divider />
    <v-row class="justify-end">
      <v-col
        class="success-actions text-center"
        cols="auto"
      >
        <slot name="actions" />
      </v-col>
    </v-row>
  </v-container>
</template>

<style scoped lang="scss">
  @use '@/styles/variables';

  .success-actions {
    width: max-content;
    max-width: 100%;
  }
</style>
