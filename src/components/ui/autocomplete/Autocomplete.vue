<script setup lang="ts" generic="Item extends object, M extends boolean = false">
  import type { BaseFieldProps } from 'vee-validate';
  import { computed, type ComputedRef, type Ref } from 'vue';
  defineOptions({ name: 'UiAutocomplete' });

  type Props = {
    allowMultipleSelect: M;
    disabled?: boolean;
    highlightOnSelection?: boolean;
    hideDetails?: boolean;
    id: string;
    items: Array<Item>;
    itemValue: string;
    itemTitle: string;
    placeholder: string;
    required?: boolean;
    selectedItemsProps?: BaseFieldProps & { error: boolean; 'error-messages': Array<string> };
    testId: string;
    chips?: boolean;
  };
  type Emits = {
    (e: 'clearSelectedItems'): void;
    (e: 'update:focused', value: boolean): void;
  };

  const emits: Emits = defineEmits<Emits>();

  const props: Props = withDefaults(defineProps<Props>(), {
    highlightOnSelection: false,
    required: false,
    chips: false,
  });
  const selectedItems: Ref<VuetifySelection> = defineModel<VuetifySelection>({ required: true });
  const search: Ref<string> = defineModel<string>('search', { required: true });
  type VuetifySelection = M extends true ? readonly Item[] : Item | null;

  const normalizeSelection = (selection: VuetifySelection, copyMultipleSelection: boolean = false): unknown => {
    if (props.allowMultipleSelect) {
      if (Array.isArray(selection)) {
        if (copyMultipleSelection) {
          return Array.from(selection);
        }
        return selection;
      }
      if (selection === null) {
        return [];
      }
      return [selection];
    }
    if (Array.isArray(selection)) {
      return selection[0] ?? null;
    }
    return selection ?? null;
  };

  const autocompleteSelection: ComputedRef<VuetifySelection> = computed((): VuetifySelection => {
    const normalizedSelection: unknown = normalizeSelection(selectedItems.value);
    return normalizedSelection as VuetifySelection;
  });

  const handleSelectionChanged = (value: VuetifySelection): void => {
    const normalizedSelection: unknown = normalizeSelection(value, true);
    const selection: VuetifySelection = normalizedSelection as VuetifySelection;
    selectedItems.value = selection;
  };

  const shouldHighlightSelection: ComputedRef<boolean> = computed(() => {
    if (!props.highlightOnSelection) {
      return false;
    }
    const selection: unknown = selectedItems.value;
    return Array.isArray(selection) ? selection.length > 0 : selection !== null;
  });
</script>

<template>
  <v-autocomplete
    :id="props.id"
    v-bind="{ ...props.selectedItemsProps, required: props.required }"
    :model-value="autocompleteSelection"
    v-model:search="search"
    :class="{
      selected: shouldHighlightSelection,
    }"
    autocomplete="off"
    clearable
    :data-testid="props.testId"
    density="compact"
    :disabled="props.disabled"
    :items="props.items"
    :return-object="true"
    :item-title="props.itemTitle"
    :item-value="props.itemValue"
    :multiple="props.allowMultipleSelect"
    :no-data-text="$t('noDataFound')"
    :placeholder="props.placeholder"
    variant="outlined"
    :hide-details="props.hideDetails"
    @click:clear="emits('clearSelectedItems')"
    @update:focused="emits('update:focused', $event)"
    @update:model-value="handleSelectionChanged"
    :chips="props.chips"
  >
    <template
      v-if="$slots['prepend-item']"
      #prepend-item
    >
      <slot name="prepend-item" />
    </template>
    <template
      v-if="$slots['selection']"
      #selection="slotProps"
    >
      <slot
        name="selection"
        v-bind="slotProps"
      />
    </template>
  </v-autocomplete>
</template>
<style scoped lang="scss">
  @use '@/styles/variables';

  .selected {
    background-color: variables.$filterDropdownSelectionColor;
  }
</style>
