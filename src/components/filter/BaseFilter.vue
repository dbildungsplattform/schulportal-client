<script setup lang="ts" generic="Item extends object">
  import type { BaseFieldProps } from 'vee-validate';
  import { computed, type ComputedRef, type Ref } from 'vue';

  type Props = {
    id: string;
    allowMultipleSelect: boolean;
    selectedItemsProps?: BaseFieldProps & { error: boolean; 'error-messages': Array<string> };
    testId: string;
    items: Array<Item>;
    itemValue: string;
    itemTitle: string;
    placeholder: string;
    hideDetails?: boolean;
    filterStyle?: boolean;
  };
  type Emits = {
    (e: 'clearSelectedItems'): void;
    (e: 'update:focused', value: boolean): void;
    (e: 'selectionChanged', value: Item[]): void;
  };

  const emits: Emits = defineEmits<Emits>();

  const props: Props = withDefaults(defineProps<Props>(), { filterStyle: true });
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
</script>

<template>
  <v-autocomplete
    :id="props.id"
    v-bind="props.selectedItemsProps"
    :model-value="autocompleteSelection"
    v-model:search="search"
    :class="{
      'filter-dropdown': props.filterStyle,
      selected: props.filterStyle &&
        autocompleteSelection && (Array.isArray(autocompleteSelection) ? autocompleteSelection.length > 0 : true),
    }"
    autocomplete="off"
    clearable
    :data-testid="props.testId"
    density="compact"
    :items="props.items"
    :return-object="true"
    :item-value="props.itemValue"
    :item-title="props.itemTitle"
    :multiple="props.allowMultipleSelect"
    :no-data-text="$t('noDataFound')"
    :placeholder="props.placeholder"
    required="true"
    variant="outlined"
    :hide-details="props.hideDetails"
    @clear="emits('clearSelectedItems')"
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
