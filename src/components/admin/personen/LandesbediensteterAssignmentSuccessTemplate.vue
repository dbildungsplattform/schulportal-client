<script setup lang="ts">
  import SuccessIcon from '@/components/icons/SuccessIcon.vue';
  import SuccessTemplatePrimaryButton from '@/components/layout/success/button/SuccessTemplatePrimaryButton.vue';
  import SuccessTemplateSecondaryButton from '@/components/layout/success/button/SuccessTemplateSecondaryButton.vue';
  import SuccessTemplate from '@/components/layout/success/SuccessTemplate.vue';
  import { useI18n, type Composer } from 'vue-i18n';

  type Props = {
    successMessage: string;
    rows: readonly { id: string; label: string; value?: string }[];
  };
  const props: Props = defineProps<Props>();

  type Emits = {
    (event: 'details'): void;
    (event: 'back'): void;
    (event: 'searchAnother'): void;
  };
  const emit: Emits = defineEmits<Emits>();
  const { t }: Composer = useI18n({ useScope: 'global' });
</script>

<template>
  <SuccessTemplate>
    <template #message>
      <span data-testid="state-employee-success-text">{{ props.successMessage }}</span>
    </template>
    <template #icon>
      <SuccessIcon
        aria-hidden="true"
        data-testid="state-employee-success-icon"
      />
    </template>
    <template #description>
      <span data-testid="following-data-added-text">{{ t('admin.followingDataCreated') }}</span>
    </template>
    <template #default>
      <v-row
        v-for="row in props.rows"
        :key="row.id"
      >
        <v-col
          class="text-body bold text-right"
          :data-testid="`added-state-employee-${row.id}-label`"
        >
          {{ row.label }}:
        </v-col>
        <v-col class="text-body">
          <span :data-testid="`added-state-employee-${row.id}`">{{ row.value }}</span>
        </v-col>
      </v-row>
    </template>
    <template #actions>
      <SuccessTemplateSecondaryButton
        test-id="go-to-details-button"
        @click="emit('details')"
      >
        {{ t('nav.toDetails') }}
      </SuccessTemplateSecondaryButton>
      <SuccessTemplateSecondaryButton
        test-id="back-to-list-button"
        @click="emit('back')"
      >
        {{ t('nav.backToList') }}
      </SuccessTemplateSecondaryButton>
      <SuccessTemplatePrimaryButton
        test-id="search-another-state-employee-button"
        @click="emit('searchAnother')"
      >
        {{ t('admin.person.stateEmployeeSearch.searchAnotherStateEmployee') }}
      </SuccessTemplatePrimaryButton>
    </template>
  </SuccessTemplate>
</template>
