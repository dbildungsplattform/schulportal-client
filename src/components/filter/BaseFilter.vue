<script setup lang="ts" generic="Item extends object">
  import type { BaseFieldProps } from 'vee-validate';
  import { computed, type ComputedRef, type Ref } from 'vue';

  type Props = {
    allowMultipleSelect: boolean;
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
    (e: 'selectionChanged', value: Item[]): void;
  };

  const emits: Emits = defineEmits<Emits>();

  const props: Props = withDefaults(defineProps<Props>(), { highlightOnSelection: false, required: false });
  const selectedItems: Ref<Item[]> = defineModel<Item[]>({ required: true });
  const search: Ref<string> = defineModel<string>('search', { required: true });
  type VuetifySelection = Item | Item[] | null;
  const autocompleteSelection: ComputedRef<VuetifySelection> = computed(
    (): VuetifySelection => (props.allowMultipleSelect ? selectedItems.value : (selectedItems.value[0] ?? null)),
  );

  const handleSelectionChanged = (value: VuetifySelection): void => {
    let selection: Item[];
    if (Array.isArray(value)) {
      selection = value;
    } else if (value !== null) {
      selection = [value];
    } else {
      selection = [];
    }
    selectedItems.value = selection;
    emits('selectionChanged', selection);
  };

  const shouldHighlightSelection: ComputedRef<boolean> = computed(() => {
    if (
      props.highlightOnSelection &&
      Array.isArray(autocompleteSelection.value) &&
      autocompleteSelection.value.length > 0
    ) {
      return true;
    }
    return false;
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
