import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import { defineComponent, h } from 'vue';
import { mount } from '@vue/test-utils';
import api from '@/store/api';
import {
  useFactoryReset,
  factoryResetQueryKey,
} from '@/components/Composables/useFactoryReset';

vi.mock('@/store/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

function mountComposable(
  queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
      mutations: {
        retry: false,
      },
    },
  }),
) {
  let composableResult;
  const TestComponent = defineComponent({
    setup() {
      composableResult = useFactoryReset();
      return () => h('div');
    },
  });

  const wrapper = mount(TestComponent, {
    global: {
      plugins: [[VueQueryPlugin, { queryClient }]],
    },
  });

  return { wrapper, composableResult, queryClient };
}

describe('useFactoryReset', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exports factoryResetQueryKey', () => {
    expect(factoryResetQueryKey).toEqual(['redfish', 'factoryReset']);
  });

  it('fetches manager and system data and correctly computes isServerOff', async () => {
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
            Actions: {
              '#Manager.ResetToDefaults': {
                target:
                  '/redfish/v1/Managers/bmc/Actions/Manager.ResetToDefaults',
              },
            },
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
            Bios: { '@odata.id': '/redfish/v1/Systems/system/Bios' },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    const { composableResult } = mountComposable();

    await vi.waitFor(() => {
      expect(composableResult.isLoading.value).toBe(false);
    });

    expect(composableResult.isServerOff.value).toBe(true);
    expect(composableResult.isError.value).toBe(false);
  });

  it('computes isServerOff as false when power state is On', async () => {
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
            PowerState: 'On',
          },
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    const { composableResult } = mountComposable();

    await vi.waitFor(() => {
      expect(composableResult.isLoading.value).toBe(false);
    });

    expect(composableResult.isServerOff.value).toBe(false);
  });

  it('performs resetToDefaults mutation successfully', async () => {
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
            Actions: {
              '#Manager.ResetToDefaults': {
                target:
                  '/redfish/v1/Managers/bmc/Actions/Manager.ResetToDefaults',
              },
            },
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
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    api.post.mockResolvedValue({ data: {} });

    const { composableResult, queryClient } = mountComposable();

    await vi.waitFor(() => {
      expect(composableResult.isLoading.value).toBe(false);
    });

    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    await composableResult.resetToDefaults();

    expect(api.post).toHaveBeenCalledWith(
      '/redfish/v1/Managers/bmc/Actions/Manager.ResetToDefaults',
      { ResetType: 'ResetAll' },
    );
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: factoryResetQueryKey,
    });
  });

  it('performs resetBios mutation successfully', async () => {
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
            Bios: { '@odata.id': '/redfish/v1/Systems/system/Bios' },
          },
        });
      }
      if (url === '/redfish/v1/Systems/system/Bios') {
        return Promise.resolve({
          data: {
            '@odata.id': '/redfish/v1/Systems/system/Bios',
            Actions: {
              '#Bios.ResetBios': {
                target: '/redfish/v1/Systems/system/Bios/Actions/Bios.Reset',
              },
            },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    api.post.mockResolvedValue({ data: {} });

    const { composableResult, queryClient } = mountComposable();

    await vi.waitFor(() => {
      expect(composableResult.isLoading.value).toBe(false);
    });

    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    await composableResult.resetBios();

    expect(api.post).toHaveBeenCalledWith(
      '/redfish/v1/Systems/system/Bios/Actions/Bios.Reset',
    );
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: factoryResetQueryKey,
    });
  });

  it('falls back to the conventional BIOS action target when none is advertised', async () => {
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
          data: { '@odata.id': '/redfish/v1/Managers/bmc' },
        });
      }
      if (url === '/redfish/v1/Systems') {
        return Promise.resolve({
          data: { Members: [{ '@odata.id': '/redfish/v1/Systems/system' }] },
        });
      }
      if (url === '/redfish/v1/Systems/system') {
        return Promise.resolve({
          data: { '@odata.id': '/redfish/v1/Systems/system', PowerState: 'On' },
        });
      }
      if (url === '/redfish/v1/Systems/system/Bios') {
        return Promise.resolve({
          data: { '@odata.id': '/redfish/v1/Systems/system/Bios' },
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
    api.post.mockResolvedValue({ data: {} });

    const { composableResult } = mountComposable();

    await vi.waitFor(() => {
      expect(composableResult.isLoading.value).toBe(false);
    });

    await composableResult.resetBios();

    expect(api.post).toHaveBeenCalledWith(
      '/redfish/v1/Systems/system/Bios/Actions/Bios.ResetBios',
    );
  });

  it('reports busy while a reset is in flight and not otherwise', async () => {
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
          data: { '@odata.id': '/redfish/v1/Managers/bmc' },
        });
      }
      if (url === '/redfish/v1/Systems') {
        return Promise.resolve({
          data: { Members: [{ '@odata.id': '/redfish/v1/Systems/system' }] },
        });
      }
      if (url === '/redfish/v1/Systems/system') {
        return Promise.resolve({
          data: { '@odata.id': '/redfish/v1/Systems/system', PowerState: 'On' },
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
    let resolvePost;
    api.post.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePost = resolve;
        }),
    );

    const { composableResult } = mountComposable();

    await vi.waitFor(() => {
      expect(composableResult.isLoading.value).toBe(false);
    });
    expect(composableResult.isBusy.value).toBe(false);

    const pending = composableResult.resetToDefaults();
    await vi.waitFor(() => {
      expect(composableResult.isBusy.value).toBe(true);
    });

    await vi.waitFor(() => {
      expect(api.post).toHaveBeenCalled();
    });
    resolvePost({ data: {} });
    await pending;
    await vi.waitFor(() => {
      expect(composableResult.isBusy.value).toBe(false);
    });
  });

  it('rejects the mutations when no target can be resolved', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/redfish/v1/') return Promise.resolve({ data: {} });
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    const { composableResult } = mountComposable();

    await vi.waitFor(() => {
      expect(composableResult.isLoading.value).toBe(false);
    });

    await expect(composableResult.resetToDefaults()).rejects.toThrow(
      'Manager collection not available',
    );
    await expect(composableResult.resetBios()).rejects.toThrow(
      'System collection not available',
    );
    expect(api.post).not.toHaveBeenCalled();
  });

  it('uses the conventional target when the Manager GET fails', async () => {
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
        return Promise.reject(new Error('500 Internal Server Error'));
      }
      if (url === '/redfish/v1/Systems') {
        return Promise.resolve({
          data: { Members: [{ '@odata.id': '/redfish/v1/Systems/system' }] },
        });
      }
      if (url === '/redfish/v1/Systems/system') {
        return Promise.resolve({
          data: { '@odata.id': '/redfish/v1/Systems/system', PowerState: 'On' },
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
    api.post.mockResolvedValue({ data: {} });

    const { composableResult } = mountComposable();

    await vi.waitFor(() => {
      expect(composableResult.isLoading.value).toBe(false);
    });
    expect(composableResult.isError.value).toBe(false);

    await composableResult.resetToDefaults();

    expect(api.post).toHaveBeenCalledWith(
      '/redfish/v1/Managers/bmc/Actions/Manager.ResetToDefaults',
      { ResetType: 'ResetAll' },
    );
  });

  it('re-reads the power state when the page is mounted again', async () => {
    let powerState = 'Off';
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
      if (url === '/redfish/v1/Systems') {
        return Promise.resolve({
          data: { Members: [{ '@odata.id': '/redfish/v1/Systems/system' }] },
        });
      }
      if (url === '/redfish/v1/Systems/system') {
        return Promise.resolve({
          data: {
            '@odata.id': '/redfish/v1/Systems/system',
            PowerState: powerState,
          },
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const first = mountComposable(queryClient);
    await vi.waitFor(() => {
      expect(first.composableResult.isServerOff.value).toBe(true);
    });
    first.wrapper.unmount();

    // Host is powered on elsewhere while this page is not mounted
    powerState = 'On';

    const second = mountComposable(queryClient);
    await vi.waitFor(() => {
      expect(second.composableResult.isServerOff.value).toBe(false);
    });
  });

  it('falls back to Managers collection when ManagerProvidingService is missing', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/redfish/v1/') {
        return Promise.resolve({
          data: {
            Managers: { '@odata.id': '/redfish/v1/Managers' },
            Systems: { '@odata.id': '/redfish/v1/Systems' },
          },
        });
      }
      if (url === '/redfish/v1/Managers') {
        return Promise.resolve({
          data: {
            Members: [{ '@odata.id': '/redfish/v1/Managers/bmc1' }],
          },
        });
      }
      if (url === '/redfish/v1/Managers/bmc1') {
        return Promise.resolve({
          data: {
            '@odata.id': '/redfish/v1/Managers/bmc1',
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
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    api.post.mockResolvedValue({ data: {} });

    const { composableResult } = mountComposable();

    await vi.waitFor(() => {
      expect(composableResult.isLoading.value).toBe(false);
    });

    await composableResult.resetToDefaults();

    expect(api.post).toHaveBeenCalledWith(
      '/redfish/v1/Managers/bmc1/Actions/Manager.ResetToDefaults',
      { ResetType: 'ResetAll' },
    );
  });
});
