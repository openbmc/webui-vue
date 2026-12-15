import api, { getResponseCount } from '@/store/api';
import i18n from '@/i18n';

const DumpsStore = {
  namespaced: true,
  state: {
    allDumps: [],
  },
  getters: {
    allDumps: (state) => state.allDumps,
  },
  mutations: {
    setAllDumps: (state, dumps) => {
      state.allDumps = dumps.map((dump) => ({
        data: dump.AdditionalDataURI,
        dateTime: new Date(dump.Created),
        dumpType: dump.Name,
        id: dump.Id,
        location: dump['@odata.id'],
        size: dump.AdditionalDataSizeBytes,
      }));
    },
  },
  actions: {
    async getBmcDumpEntries() {
      return api
        .get(`${await this.dispatch('global/getBmcPath')}`)
        .then((response) => api.get(response.data.LogServices['@odata.id']))
        .then((response) => api.get(`${response.data['@odata.id']}/Dump`))
        .then((response) => api.get(response.data.Entries['@odata.id']))
        .catch((error) => console.log(error));
    },
    async getSystemDumpEntries() {
      return api
        .get(`${await this.dispatch('global/getSystemPath')}`)
        .then((response) => api.get(response.data.LogServices['@odata.id']))
        .then((response) => api.get(`${response.data['@odata.id']}/Dump`))
        .then((response) => api.get(response.data.Entries['@odata.id']))
        .catch((error) => console.log(error));
    },
    async getAllDumps({ commit, dispatch }) {
      return await api
        .all([dispatch('getBmcDumpEntries'), dispatch('getSystemDumpEntries')])
        .then((response) => {
          const bmcDumpEntries = response[0].data?.Members || [];
          const systemDumpEntries = response[1].data?.Members || [];
          const allDumps = [...bmcDumpEntries, ...systemDumpEntries];
          commit('setAllDumps', allDumps);
        })
        .catch((error) => console.log(error));
    },
    async createBmcDump() {
      return await api
        .post(
          `${await this.dispatch('global/getBmcPath')}/LogServices/Dump/Actions/LogService.CollectDiagnosticData`,
          {
            DiagnosticDataType: 'Manager',
            OEMDiagnosticDataType: '',
          },
        )
        .catch((error) => {
          console.log(error);
          throw new Error(i18n.global.t('pageDumps.toast.errorStartBmcDump'));
        });
    },
    async createSystemDump() {
      return await api
        .post(
          `${await this.dispatch('global/getSystemPath')}/LogServices/Dump/Actions/LogService.CollectDiagnosticData`,
          {
            DiagnosticDataType: 'OEM',
            OEMDiagnosticDataType: 'System',
          },
        )
        .catch((error) => {
          console.log(error);
          throw new Error(
            i18n.global.t('pageDumps.toast.errorStartSystemDump'),
          );
        });
    },
    async deleteDumps({ dispatch }, dumps) {
      const promises = dumps.map(({ location }) =>
        api.delete(location).catch((error) => {
          console.log(error);
          return error;
        }),
      );
      return await api
        .all(promises)
        .then((response) => {
          dispatch('getAllDumps');
          return response;
        })
        .then(
          api.spread((...responses) => {
            const { successCount, errorCount } = getResponseCount(responses);
            const toastMessages = [];

            if (successCount) {
              const message = i18n.global.t(
                'pageDumps.toast.successDeleteDump',
                successCount,
              );
              toastMessages.push({ type: 'success', message });
            }

            if (errorCount) {
              const message = i18n.global.t(
                'pageDumps.toast.errorDeleteDump',
                errorCount,
              );
              toastMessages.push({ type: 'error', message });
            }

            return toastMessages;
          }),
        );
    },
    async deleteAllDumps({ dispatch, state }) {
      const totalDumpCount = state.allDumps.length;
      const clearLogAction = 'LogServices/Dump/Actions/LogService.ClearLog';
      let results;
      try {
        // Resolve both paths before issuing any POST so a path failure
        // cannot leave one request in flight with an unhandled rejection
        const [bmcPath, systemPath] = await Promise.all([
          this.dispatch('global/getBmcPath'),
          this.dispatch('global/getSystemPath'),
        ]);
        results = await Promise.allSettled([
          api.post(`${bmcPath}/${clearLogAction}`),
          api.post(`${systemPath}/${clearLogAction}`),
        ]);
      } catch (error) {
        console.log(error);
        throw new Error(
          i18n.global.t('pageDumps.toast.errorDeleteDump', totalDumpCount),
        );
      }

      results
        .filter((result) => result.status === 'rejected')
        .forEach((result) => console.log(result.reason));

      // Refetch so the table reflects what the BMC actually cleared, even if
      // only one of the services succeeded
      await dispatch('getAllDumps');
      const remainingCount = state.allDumps.length;
      if (remainingCount > 0) {
        throw new Error(
          i18n.global.t('pageDumps.toast.errorDeleteDump', remainingCount),
        );
      }
      return i18n.global.t(
        'pageDumps.toast.successDeleteDump',
        totalDumpCount - remainingCount,
      );
    },
  },
};

export default DumpsStore;
