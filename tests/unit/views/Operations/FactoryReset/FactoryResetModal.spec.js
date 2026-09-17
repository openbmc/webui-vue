import { describe, it, expect, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import FactoryResetModal from '@/views/Operations/FactoryReset/FactoryResetModal.vue';
import { bootstrapStubs, createModalStub } from '../../../testUtils';

function createWrapper(props = {}) {
  return mount(FactoryResetModal, {
    props: {
      modelValue: true,
      resetType: 'resetBios',
      isServerOff: true,
      ...props,
    },
    global: {
      stubs: {
        ...bootstrapStubs,
        'b-modal': createModalStub(),
        StatusIcon: true,
      },
    },
  });
}

describe('FactoryResetModal.vue', () => {
  beforeEach(() => {});

  it('renders correctly for resetBios when server is off', () => {
    const wrapper = createWrapper({
      resetType: 'resetBios',
      isServerOff: true,
    });

    expect(wrapper.exists()).toBe(true);
    expect(
      wrapper.find('[data-test-id="factoryReset-button-confirm"]').exists(),
    ).toBe(true);
    expect(
      wrapper.find('[data-test-id="factoryReset-button-cancel"]').exists(),
    ).toBe(true);
    // Warning checkbox should not be rendered when server is off
    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(false);
  });

  it('shows warning and requires confirmation checkbox when server is on', async () => {
    const wrapper = createWrapper({
      resetType: 'resetBios',
      isServerOff: false,
    });

    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(true);

    // Clicking confirm without checking the warning should not emit okConfirm
    await wrapper
      .find('[data-test-id="factoryReset-button-confirm"]')
      .trigger('click');
    expect(wrapper.emitted('okConfirm')).toBeUndefined();

    // Checking the warning and clicking confirm should emit okConfirm
    const checkbox = wrapper.find('input[type="checkbox"]');
    await checkbox.setValue(true);

    await wrapper
      .find('[data-test-id="factoryReset-button-confirm"]')
      .trigger('click');
    expect(wrapper.emitted('okConfirm')).toBeDefined();
  });

  it('emits okConfirm immediately on confirm click when server is off', async () => {
    const wrapper = createWrapper({
      resetType: 'resetToDefaults',
      isServerOff: true,
    });

    await wrapper
      .find('[data-test-id="factoryReset-button-confirm"]')
      .trigger('click');
    expect(wrapper.emitted('okConfirm')).toBeDefined();
  });
});
