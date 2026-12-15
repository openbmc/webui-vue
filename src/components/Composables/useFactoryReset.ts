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
  isError: ComputedRef<boolean>;
  isLoading: ComputedRef<boolean>;
}

/**
 * Composable for Factory Reset operations (Reset BIOS and Reset to Defaults).
 *
 * Query cache settings (System query):
 * - staleTime: 0 and refetchOnMount: 'always' because PowerState changes
 *   outside this page (e.g. Server power operations) and isServerOff decides
 *   whether the confirmation checkbox is required. It must be re-read every
 *   time the page is mounted, not once per browser session.
 * - refetchOnReconnect: true to refresh after a connection loss.
 * - refetchOnWindowFocus: false to avoid unnecessary traffic.
 *
 * Mutation strategy:
 * - Like the original Vuex actions, the mutations resolve their target when the
 *   user confirms, using the cached service root. The button is only disabled
 *   while a reset is in flight, so an unhealthy BMC (where a resource GET may
 *   return 500) can still be reset.
 * - Advertised action targets are used when the resource can be read, with the
 *   conventional path as the fallback.
 * - The System query exists only to show the power state in the modal.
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
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    retry: shouldRetry,
    retryDelay: (attemptIndex: number) =>
      Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  async function firstMemberUri(
    collectionUri: string | null,
    label: string,
  ): Promise<string> {
    if (!collectionUri) throw new Error(`${label} collection not available`);
    const { data } = await api.get<{ Members?: { '@odata.id': string }[] }>(
      collectionUri,
    );
    const uri = data.Members?.[0]?.['@odata.id'];
    if (!uri) throw new Error(`No ${label} members found`);
    return uri;
  }

  // Returns the service-advertised action target, or the fallback when the
  // resource cannot be read or does not advertise the action.
  async function advertisedTarget<T>(
    resourceUri: string,
    getTarget: (resource: T) => string | undefined,
    fallback: string,
  ): Promise<string> {
    try {
      const { data } = await api.get<T>(resourceUri);
      return getTarget(data) ?? fallback;
    } catch (_error) {
      return fallback;
    }
  }

  const resetToDefaultsMutation = useMutation<void, unknown, void, unknown>({
    mutationFn: async () => {
      const managerUri =
        managerProvidingServiceUri.value ??
        (await firstMemberUri(managersCollectionUri.value, 'Manager'));
      const resetTarget = await advertisedTarget(
        managerUri,
        (manager: Manager) =>
          manager.Actions?.['#Manager.ResetToDefaults']?.target,
        `${managerUri}/Actions/Manager.ResetToDefaults`,
      );
      await api.post(resetTarget, { ResetType: 'ResetAll' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: factoryResetQueryKey });
    },
  });

  const resetBiosMutation = useMutation<void, unknown, void, unknown>({
    mutationFn: async () => {
      const system = systemQuery.data.value;
      const systemUri =
        system?.['@odata.id'] ??
        (await firstMemberUri(systemsCollectionUri.value, 'System'));
      const biosUri = system?.Bios?.['@odata.id'] ?? `${systemUri}/Bios`;
      const resetTarget = await advertisedTarget(
        biosUri,
        (bios: Bios) => bios.Actions?.['#Bios.ResetBios']?.target,
        `${biosUri}/Actions/Bios.ResetBios`,
      );
      await api.post(resetTarget);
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
  const isError = computed<boolean>(() => systemQuery.isError.value);
  const isLoading = computed<boolean>(
    () => rootLoading.value || systemQuery.isLoading.value,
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
    isError,
    isLoading,
  };
}
