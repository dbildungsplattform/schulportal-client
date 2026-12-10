import type { PersonLandesbediensteterSearchResponse } from '@/stores/PersonStore';
import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils';
import { DoFactory } from 'test/DoFactory';
import type { ComponentInstance } from 'vue';
import LandesbediensteterAssignmentSuccessTemplate from './LandesbediensteterAssignmentSuccessTemplate.vue';

enableAutoUnmount(afterEach);

type Scenario = {
  wrapper: VueWrapper<ComponentInstance<typeof LandesbediensteterAssignmentSuccessTemplate>>;
  person: PersonLandesbediensteterSearchResponse;
};

const SUCCESS_MESSAGE: string = 'The assignment was successful.';

function setup(): Scenario {
  document.body.innerHTML = '<div id="app"></div>';
  const person: PersonLandesbediensteterSearchResponse = DoFactory.getPersonLandesbediensteterSearchResponse();
  const wrapper: Scenario['wrapper'] = mount(LandesbediensteterAssignmentSuccessTemplate, {
    attachTo: document.getElementById('app') || '',
    props: {
      successMessage: SUCCESS_MESSAGE,
      rows: [
        { id: 'vorname', label: 'First name', value: person.vorname },
        { id: 'familienname', label: 'Last name', value: person.familienname },
        { id: 'username', label: 'Username' },
      ],
    },
  });

  return { wrapper, person };
}

describe('LandesbediensteterAssignmentSuccessTemplate', (): void => {
  test('renders the success message and result rows, including a missing value', (): void => {
    const { wrapper, person }: Scenario = setup();

    expect(wrapper.get('[data-testid="state-employee-success-text"]').text()).toBe(SUCCESS_MESSAGE);
    expect(wrapper.get('[data-testid="added-state-employee-vorname-label"]').text()).toBe('First name:');
    expect(wrapper.get('[data-testid="added-state-employee-vorname"]').text()).toBe(person.vorname);
    expect(wrapper.get('[data-testid="added-state-employee-familienname-label"]').text()).toBe('Last name:');
    expect(wrapper.get('[data-testid="added-state-employee-familienname"]').text()).toBe(person.familienname);
    expect(wrapper.get('[data-testid="added-state-employee-username"]').text()).toBe('');
  });

  test.each([
    ['go-to-details-button', 'details'],
    ['back-to-list-button', 'back'],
    ['search-another-state-employee-button', 'searchAnother'],
  ])('emits the action for %s', async (testId: string, event: string): Promise<void> => {
    const { wrapper }: Scenario = setup();

    await wrapper.get(`[data-testid="${testId}"]`).trigger('click');

    expect(wrapper.emitted(event)).toEqual([[]]);
  });
});
