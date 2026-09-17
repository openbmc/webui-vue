import { useQuery, useMutation, useQueryClient } from '@tanstack/vue-query';
import { computed, type ComputedRef } from 'vue';
import api from '@/store/api';
import { useRedfishRoot } from '@/api/composables/useRedfishRoot';
import { shouldRetry } from '@/api/composables/useAllSubResources';
import type { Bios, Manager, System } from '@/api/types/redfish';

export const factoryResetQueryKey = ['redfish', 'factoryReset'] as const;

export interface UseFactoryResetReturn {
  isServerOff: ComputedRef<boolean>;
  resetToDefaults: () => Promise<void>;
  resetBios: () => Promise<void>;
  isBusy: ComputedRef<boolean>;
  isResetToDefaultsEnabled: ComputedRef<boolean>;
  isResetBiosEnabled: ComputedRef<boolean>;
  isError: ComputedRef<boolean>;
  isLoading: ComputedRef<boolean>;
}

/**
 * Composable for Factory Reset operations (Reset BIOS and Reset to Defaults).
 *
 * Query cache settings:
 * - staleTime: Infinity, gcTime: Infinity because system and manager action
 *   endpoints only change on BMC/System reconfiguration, not autonomously.
 * - refetchOnMount: true, refetchOnReconnect: true to show fresh status.
 * - refetchOnWindowFocus: false to avoid unnecessary traffic.
 *
 * Mutation strategy:
 * - Mutations read the manager/system resources from the query data. The
 *   isResetToDefaultsEnabled / isResetBiosEnabled flags stay false until that
 *   data is available, so the UI cannot submit before it is ready.
 */
export function useFactoryReset(): UseFactoryResetReturn {
  const queryClient = useQueryClient();
  const { data: serviceRoot, isLoading: rootLoading } = useRedfishRoot();

  const managerProvidingServiceUri = computed<string | null>(
    () => serviceRoot.value?.ManagerProvidingService?.['@odata.id'] ?? null,
  );
  const managersCollectionUri = computed<string | null>(
    () => serviceRoot.value?.Managers?.['@odata.id'] ?? null,
  );
  const systemsCollectionUri = computed<string | null>(
    () => serviceRoot.value?.Systems?.['@odata.id'] ?? null,
  );

  // Background queries used for display state (isServerOff, isLoading, isError)
  const managerQuery = useQuery<Manager | null, unknown>({
    queryKey: computed(() => [
      ...factoryResetQueryKey,
      'manager',
      managerProvidingServiceUri.value ?? managersCollectionUri.value,
    ]),
    queryFn: async ({ signal }) => {
      let managerUri = managerProvidingServiceUri.value;
      if (!managerUri) {
        const collectionUri = managersCollectionUri.value;
        if (!collectionUri) return null;
        const { data: collection } = await api.get<{
          Members?: { '@odata.id': string }[];
        }>(collectionUri, { signal });
        managerUri = collection.Members?.[0]?.['@odata.id'] ?? null;
      }
      if (!managerUri) return null;
      const { data } = await api.get<Manager>(managerUri, { signal });
      return data;
    },
    enabled: computed(
      () => !!managerProvidingServiceUri.value || !!managersCollectionUri.value,
    ),
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    retry: shouldRetry,
    retryDelay: (attemptIndex: number) =>
      Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  const systemQuery = useQuery<System | null, unknown>({
    queryKey: computed(() => [
      ...factoryResetQueryKey,
      'system',
      systemsCollectionUri.value,
    ]),
    queryFn: async ({ signal }) => {
      const collectionUri = systemsCollectionUri.value;
      if (!collectionUri) return null;
      const { data: collection } = await api.get<{
        Members?: { '@odata.id': string }[];
      }>(collectionUri, { signal });
      const systemUri = collection.Members?.[0]?.['@odata.id'] ?? null;
      if (!systemUri) return null;
      const { data } = await api.get<System>(systemUri, { signal });
      return data;
    },
    enabled: computed(() => !!systemsCollectionUri.value),
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    retry: shouldRetry,
    retryDelay: (attemptIndex: number) =>
      Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  const resetToDefaultsMutation = useMutation<void, unknown, void, unknown>({
    mutationFn: async () => {
      const manager = managerQuery.data.value;
      if (!manager) throw new Error('Manager resource not available');
      const resetTarget =
        manager.Actions?.['#Manager.ResetToDefaults']?.target ??
        `${manager['@odata.id']}/Actions/Manager.ResetToDefaults`;
      await api.post(resetTarget, { ResetType: 'ResetAll' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: factoryResetQueryKey });
    },
  });

  const resetBiosMutation = useMutation<void, unknown, void, unknown>({
    mutationFn: async () => {
      const system = systemQuery.data.value;
      if (!system) throw new Error('System resource not available');
      const biosUri =
        system.Bios?.['@odata.id'] ?? `${system['@odata.id']}/Bios`;
      const { data: bios } = await api.get<Bios>(biosUri);
      await api.post(
        bios.Actions?.['#Bios.ResetBios']?.target ??
          `${biosUri}/Actions/Bios.ResetBios`,
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: factoryResetQueryKey });
    },
  });

  const isServerOff = computed<boolean>(() => {
    const powerState = systemQuery.data.value?.PowerState;
    return powerState ? powerState.toLowerCase() === 'off' : false;
  });

  const isBusy = computed<boolean>(
    () =>
      resetToDefaultsMutation.isPending.value ||
      resetBiosMutation.isPending.value,
  );
  const isResetToDefaultsEnabled = computed<boolean>(
    () => !isBusy.value && !!managerQuery.data.value,
  );
  const isResetBiosEnabled = computed<boolean>(
    () => !isBusy.value && !!systemQuery.data.value,
  );
  const isError = computed<boolean>(
    () => managerQuery.isError.value || systemQuery.isError.value,
  );
  const isLoading = computed<boolean>(
    () =>
      rootLoading.value ||
      managerQuery.isLoading.value ||
      systemQuery.isLoading.value,
  );

  async function resetToDefaults(): Promise<void> {
    await resetToDefaultsMutation.mutateAsync();
  }

  async function resetBios(): Promise<void> {
    await resetBiosMutation.mutateAsync();
  }

  return {
    isServerOff,
    resetToDefaults,
    resetBios,
    isBusy,
    isResetToDefaultsEnabled,
    isResetBiosEnabled,
    isError,
    isLoading,
  };
}
