import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import FactoryReset from '@/views/Operations/FactoryReset/FactoryReset.vue';
import api from '@/store/api';
import { bootstrapStubs } from '../../../testUtils';

vi.mock('@/store/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const mockSuccessToast = vi.fn();
const mockErrorToast = vi.fn();

vi.mock('@/components/Composables/useToast', () => ({
  useToast: () => ({
    successToast: mockSuccessToast,
    errorToast: mockErrorToast,
  }),
}));

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return mount(FactoryReset, {
    global: {
      plugins: [[VueQueryPlugin, { queryClient }]],
      stubs: {
        ...bootstrapStubs,
        'b-form-radio-group': {
          template: '<div><slot /></div>',
          props: ['modelValue'],
          emits: ['update:modelValue'],
          provide() {
            return {
              setRadioGroupValue: (val) => this.$emit('update:modelValue', val),
            };
          },
        },
        'b-form-radio': {
          template:
            '<label class="form-check"><input type="radio" :value="value" @change="setRadioGroupValue?.(value)" /><slot /></label>',
          props: ['value'],
          inject: {
            setRadioGroupValue: { default: null },
          },
        },
        PageTitle: true,
        ModalReset: {
          name: 'ModalReset',
          props: ['modelValue', 'resetType', 'isServerOff'],
          emits: ['update:modelValue', 'okConfirm'],
          template:
            '<div v-if="modelValue" data-test-id="mock-modal"><slot /></div>',
        },
      },
    },
  });
}

describe('FactoryReset.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    api.get.mockImplementation((url) => {
      if (url === '/redfish/v1/') {
        return Promise.resolve({
          data: {
            ManagerProvidingService: {
              '@odata.id': '/redfish/v1/Managers/bmc',
            },
            Systems: { '@odata.id': '/redfish/v1/Systems' },
          },
        });
      }
      if (url === '/redfish/v1/Managers/bmc') {
        return Promise.resolve({
          data: {
            '@odata.id': '/redfish/v1/Managers/bmc',
          },
        });
      }
      if (url === '/redfish/v1/Systems') {
        return Promise.resolve({
          data: {
            Members: [{ '@odata.id': '/redfish/v1/Systems/system' }],
          },
        });
      }
      if (url === '/redfish/v1/Systems/system') {
        return Promise.resolve({
          data: {
            '@odata.id': '/redfish/v1/Systems/system',
            PowerState: 'Off',
          },
        });
      }
      if (url === '/redfish/v1/Systems/system/Bios') {
        return Promise.resolve({
          data: { '@odata.id': '/redfish/v1/Systems/system/Bios' },
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
  });

  it('renders the reset options and submit button', async () => {
    const wrapper = createWrapper();

    expect(
      wrapper.find('[data-test-id="factoryReset-radio-resetBios"]').exists(),
    ).toBe(true);
    expect(
      wrapper
        .find('[data-test-id="factoryReset-radio-resetToDefaults"]')
        .exists(),
    ).toBe(true);
    expect(
      wrapper.find('[data-test-id="factoryReset-button-submit"]').exists(),
    ).toBe(true);
  });

  it('opens modal on form submit and handles resetBios confirmation', async () => {
    api.post.mockResolvedValue({ data: {} });
    const wrapper = createWrapper();

    expect(wrapper.find('[data-test-id="mock-modal"]').exists()).toBe(false);

    await wrapper.find('form').trigger('submit');

    expect(wrapper.find('[data-test-id="mock-modal"]').exists()).toBe(true);

    const modal = wrapper.findComponent({ name: 'ModalReset' });
    expect(modal.props('resetType')).toBe('resetBios');

    await vi.waitFor(() => {
      expect(modal.props('isServerOff')).toBe(true);
    });

    await modal.vm.$emit('okConfirm');

    await vi.waitFor(() => {
      expect(mockSuccessToast).toHaveBeenCalled();
    });
  });

  it('handles resetToDefaults confirmation when selected', async () => {
    api.post.mockResolvedValue({ data: {} });
    const wrapper = createWrapper();

    const defaultsRadio = wrapper.find(
      '[data-test-id="factoryReset-radio-resetToDefaults"] input',
    );
    await defaultsRadio.trigger('change');

    await wrapper.find('form').trigger('submit');

    const modal = wrapper.findComponent({ name: 'ModalReset' });
    expect(modal.props('resetType')).toBe('resetToDefaults');

    await modal.vm.$emit('okConfirm');

    await vi.waitFor(() => {
      expect(mockSuccessToast).toHaveBeenCalled();
    });
  });

  it('handles resetBios failure with error toast', async () => {
    api.post.mockRejectedValue(new Error('Reset failed'));
    const wrapper = createWrapper();

    await wrapper.find('form').trigger('submit');

    const modal = wrapper.findComponent({ name: 'ModalReset' });
    await modal.vm.$emit('okConfirm');

    await vi.waitFor(() => {
      expect(mockErrorToast).toHaveBeenCalled();
    });
  });
});
