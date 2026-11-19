import { createStore } from 'vuex';
import { vi, describe, it, expect, beforeEach } from 'vitest';

vi.mock('@/store/api', () => ({
  default: {
    get: vi.fn(),
    patch: vi.fn(),
  },
}));

import api from '@/store/api';
import PoliciesStore from '@/store/modules/SecurityAndAccess/PoliciesStore';

function buildStore() {
  return createStore({
    modules: {
      global: {
        namespaced: true,
        actions: {
          getSystemPath: () => '/redfish/v1/Systems/system',
        },
      },
      policies: {
        ...PoliciesStore,
        state: () => ({ ...PoliciesStore.state }),
      },
    },
  });
}

describe('PoliciesStore – revert on failed save', () => {
  let store;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    store = buildStore();
  });

  it('reverts RTAD to Disabled when enabling fails', async () => {
    store.commit('policies/setRtadEnabled', 'Disabled');
    api.patch.mockRejectedValue(new Error('fail'));

    await expect(
      store.dispatch('policies/saveRtadState', 'Enabled'),
    ).rejects.toThrow();

    expect(store.getters['policies/rtadEnabled']).toBe('Disabled');
  });

  it('reverts RTAD to Enabled when disabling fails', async () => {
    store.commit('policies/setRtadEnabled', 'Enabled');
    api.patch.mockRejectedValue(new Error('fail'));

    await expect(
      store.dispatch('policies/saveRtadState', 'Disabled'),
    ).rejects.toThrow();

    expect(store.getters['policies/rtadEnabled']).toBe('Enabled');
  });

  it('reverts VTPM to Disabled when enabling fails', async () => {
    store.commit('policies/setVtpmEnabled', 'Disabled');
    api.patch.mockRejectedValue(new Error('fail'));

    await expect(
      store.dispatch('policies/saveVtpmState', 'Enabled'),
    ).rejects.toThrow();

    expect(store.getters['policies/vtpmEnabled']).toBe('Disabled');
  });

  it('reverts VTPM to Enabled when disabling fails', async () => {
    store.commit('policies/setVtpmEnabled', 'Enabled');
    api.patch.mockRejectedValue(new Error('fail'));

    await expect(
      store.dispatch('policies/saveVtpmState', 'Disabled'),
    ).rejects.toThrow();

    expect(store.getters['policies/vtpmEnabled']).toBe('Enabled');
  });

  it('keeps the new RTAD value when the save succeeds', async () => {
    store.commit('policies/setRtadEnabled', 'Disabled');
    api.patch.mockResolvedValue({});

    await store.dispatch('policies/saveRtadState', 'Enabled');

    expect(store.getters['policies/rtadEnabled']).toBe('Enabled');
  });

  it('re-reads the session timeout from the server when the save fails', async () => {
    store.commit('policies/setSessionTimeoutValue', 3600);
    api.patch.mockRejectedValue(new Error('fail'));
    api.get.mockResolvedValue({ data: { SessionTimeout: 1800 } });

    await expect(
      store.dispatch('policies/saveSessionTimeoutValue', 600),
    ).rejects.toThrow();

    expect(api.get).toHaveBeenCalledWith('/redfish/v1/SessionService');
    expect(store.getters['policies/getSessionTimeoutValue']).toBe(1800);
  });

  it('falls back to the previous session timeout when the re-read also fails', async () => {
    store.commit('policies/setSessionTimeoutValue', 3600);
    api.patch.mockRejectedValue(new Error('fail'));
    api.get.mockRejectedValue(new Error('fail'));

    await expect(
      store.dispatch('policies/saveSessionTimeoutValue', 600),
    ).rejects.toThrow();

    expect(store.getters['policies/getSessionTimeoutValue']).toBe(3600);
  });

  it('stores the server value after a successful session timeout save', async () => {
    store.commit('policies/setSessionTimeoutValue', 3600);
    api.patch.mockResolvedValue({});
    api.get.mockResolvedValue({ data: { SessionTimeout: 600 } });

    await store.dispatch('policies/saveSessionTimeoutValue', 600);

    expect(store.getters['policies/getSessionTimeoutValue']).toBe(600);
  });
});
