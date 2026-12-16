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
    itemTitle: string;
    itemValue: string;
    placeholder: string;
    required?: boolean;
    selectedItemsProps?: BaseFieldProps & { error: boolean; 'error-messages': Array<string> };
    testId: string;
  };
  type Emits = {
    (e: 'clearSelectedItems'): void;
    (e: 'update:focused', value: boolean): void;
    (e: 'selectionChanged', value: M extends true ? Item[] : Item | undefined): void;
  };

  const emits: Emits = defineEmits<Emits>();

  const props: Props = withDefaults(defineProps<Props>(), { highlightOnSelection: false, required: false });
  type Selection = M extends true ? Item[] : Item | undefined;
  const selectedItems: Ref<Selection> = defineModel<Selection>({ required: true });
  const search: Ref<string> = defineModel<string>('search', { required: true });
  type VuetifySelection = M extends true ? readonly Item[] : Item | null;
  const autocompleteSelection: ComputedRef<VuetifySelection> = computed((): VuetifySelection => {
    const selection: unknown = selectedItems.value;
    const normalizedSelection: unknown = props.allowMultipleSelect
      ? Array.isArray(selection)
        ? selection
        : selection
          ? [selection]
          : []
      : Array.isArray(selection)
        ? (selection[0] ?? null)
        : (selection ?? null);
    return normalizedSelection as VuetifySelection;
  });

  const handleSelectionChanged = (value: VuetifySelection): void => {
    const updatedSelection: unknown = value;
    const normalizedSelection: unknown = props.allowMultipleSelect
      ? Array.isArray(updatedSelection)
        ? Array.from(updatedSelection)
        : updatedSelection !== null
          ? [updatedSelection]
          : []
      : Array.isArray(updatedSelection)
        ? (updatedSelection[0] ?? undefined)
        : (updatedSelection ?? undefined);
    const selection: Selection = normalizedSelection as Selection;
    selectedItems.value = selection;
    emits('selectionChanged', selection);
  };

  const shouldHighlightSelection: ComputedRef<boolean> = computed(() => {
    if (!props.highlightOnSelection) {
      return false;
    }
    const selection: unknown = selectedItems.value;
    return Array.isArray(selection) ? selection.length > 0 : selection !== undefined && selection !== null;
  });
</script>

<template>
  <v-autocomplete
    :id="props.id"
    v-bind="props.selectedItemsProps"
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
    :item-value="props.itemValue"
    :item-title="props.itemTitle"
    :multiple="props.allowMultipleSelect"
    :no-data-text="$t('noDataFound')"
    :placeholder="props.placeholder"
    :required="props.required"
    variant="outlined"
    :hide-details="props.hideDetails"
    @click:clear="emits('clearSelectedItems')"
    @update:focused="emits('update:focused', $event)"
    @update:model-value="handleSelectionChanged"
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
