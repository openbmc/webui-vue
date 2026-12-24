<template>
  <b-container fluid="xl">
    <page-title />
    <b-row>
      <b-col sm="6" lg="5" xl="4">
        <page-section :section-title="$t('pageDumps.initiateDump')">
          <dumps-form />
        </page-section>
      </b-col>
    </b-row>
    <b-row>
      <b-col xl="10">
        <page-section :section-title="$t('pageDumps.dumpsAvailableOnBmc')">
          <b-row class="align-items-start">
            <b-col sm="8" xl="6" class="d-sm-flex align-items-end">
              <search
                :placeholder="$t('pageDumps.table.searchDumps')"
                @change-search="onChangeSearchInput"
                @clear-search="onClearSearchInput"
              />
              <div class="ms-sm-4">
                <table-cell-count
                  :filtered-items-count="filteredRows"
                  :total-number-of-cells="allDumps.length"
                ></table-cell-count>
              </div>
            </b-col>
            <b-col sm="8" md="7" xl="6">
              <table-date-filter @change="onChangeDateTimeFilter" />
            </b-col>
          </b-row>
          <b-row>
            <b-col
              class="d-flex align-items-center justify-content-end flex-wrap"
            >
              <table-filter
                :filters="tableFilters"
                @filter-change="onFilterChange"
              />
              <b-button
                variant="link"
                :disabled="allDumps.length === 0"
                @click="deleteAllDumps"
              >
                <icon-delete /> {{ $t('global.action.deleteAll') }}
              </b-button>
            </b-col>
          </b-row>
          <table-toolbar
            :selected-items-count="
              Array.isArray(selectedRows) ? selectedRows.length : 0
            "
            :actions="batchActions"
            @clear-selected="clearSelectedRows($refs.table)"
            @batch-action="onTableBatchAction"
          />
          <b-table
            ref="table"
            show-empty
            hover
            sort-icon-left
            must-sort
            thead-class="table-light"
            :sort-desc="[true]"
            selectable
            no-select-on-click
            responsive="md"
            :sort-by="['dateTime']"
            :fields="fields"
            :items="filteredDumps"
            :empty-text="$t('global.table.emptyMessage')"
            :empty-filtered-text="$t('global.table.emptySearchMessage')"
            :filter="searchFilter"
            :busy="isBusy"
            @filtered="onFiltered"
            @row-selected="onRowSelected($event, filteredRows)"
          >
            <!-- Checkbox column -->
            <template #head(checkbox)>
              <b-form-checkbox
                v-model="tableHeaderCheckboxModel"
                :indeterminate="tableHeaderCheckboxIndeterminate"
                @change="onChangeHeaderCheckbox($refs.table, $event)"
              >
                <span class="visually-hidden-focusable">
                  {{ $t('global.table.selectAll') }}
                </span>
              </b-form-checkbox>
            </template>
            <template #cell(checkbox)="row">
              <b-form-checkbox
                v-model="row.rowSelected"
                @change="toggleSelectRow($refs.table, row.index)"
              >
                <span class="visually-hidden-focusable">
                  {{ $t('global.table.selectItem') }}
                </span>
              </b-form-checkbox>
            </template>

            <!-- Date and Time column -->
            <template #cell(dateTime)="{ value }">
              <p class="mb-0">{{ $filters.formatDate(value) }}</p>
              <p class="mb-0">{{ $filters.formatTime(value) }}</p>
            </template>

            <!-- Size column -->
            <template #cell(size)="{ value }">
              {{ formatSize(value) }}
            </template>

            <!-- Actions column -->
            <template #cell(actions)="row">
              <table-row-action
                v-for="(action, index) in row.item.actions"
                :key="index"
                :value="action.value"
                :title="action.title"
                :download-location="row.item.data"
                :export-name="exportFileName(row)"
                @click-table-action="onTableRowAction($event, row.item)"
              >
                <template #icon>
                  <icon-download v-if="action.value === 'download'" />
                  <icon-delete v-if="action.value === 'delete'" />
                </template>
              </table-row-action>
            </template>
          </b-table>
        </page-section>
      </b-col>
    </b-row>
    <!-- Table pagination -->
    <b-row>
      <b-col sm="6" xl="5">
        <b-form-group
          class="table-pagination-select"
          :label="$t('global.table.itemsPerPage')"
          label-for="pagination-items-per-page"
        >
          <b-form-select
            id="pagination-items-per-page"
            v-model="perPage"
            :options="itemsPerPageOptions"
          />
        </b-form-group>
      </b-col>
      <b-col sm="6" xl="5">
        <b-pagination
          v-model="currentPage"
          first-number
          last-number
          :per-page="perPage"
          :total-rows="getTotalRowCount(filteredRows)"
          aria-controls="table-dump-entries"
        />
      </b-col>
    </b-row>
  </b-container>
</template>

<script>
import IconDelete from '@carbon/icons-vue/es/trash-can/20';
import IconDownload from '@carbon/icons-vue/es/download/20';
import DumpsForm from './DumpsForm';
import PageSection from '@/components/Global/PageSection';
import PageTitle from '@/components/Global/PageTitle';
import Search from '@/components/Global/Search';
import TableCellCount from '@/components/Global/TableCellCount';
import TableDateFilter from '@/components/Global/TableDateFilter';
import TableRowAction from '@/components/Global/TableRowAction';
import TableToolbar from '@/components/Global/TableToolbar';
import BVTableSelectableMixin, {
  selectedRows,
  tableHeaderCheckboxModel,
  tableHeaderCheckboxIndeterminate,
} from '@/components/Mixins/BVTableSelectableMixin';
import BVToastMixin from '@/components/Mixins/BVToastMixin';
import BVPaginationMixin, {
  currentPage,
  perPage,
  itemsPerPageOptions,
} from '@/components/Mixins/BVPaginationMixin';
import LoadingBarMixin from '@/components/Mixins/LoadingBarMixin';
import SearchFilterMixin, {
  searchFilter,
} from '@/components/Mixins/SearchFilterMixin';
import TableFilter from '@/components/Global/TableFilter';
import TableFilterMixin from '@/components/Mixins/TableFilterMixin';
import i18n from '@/i18n';
import { useModal } from 'bootstrap-vue-next';

export default {
  components: {
    DumpsForm,
    IconDelete,
    IconDownload,
    PageSection,
    PageTitle,
    Search,
    TableCellCount,
    TableDateFilter,
    TableRowAction,
    TableToolbar,
    TableFilter,
  },
  mixins: [
    BVTableSelectableMixin,
    BVToastMixin,
    BVPaginationMixin,
    LoadingBarMixin,
    SearchFilterMixin,
    TableFilterMixin,
  ],
  beforeRouteLeave(to, from, next) {
    // Hide loader if the user navigates to another page
    // before request is fulfilled.
    this.hideLoader();
    next();
  },
  setup() {
    const bvModal = useModal();
    return { bvModal };
  },
  data() {
    return {
      isBusy: true,
      fields: [
        {
          key: 'checkbox',
          sortable: false,
        },
        {
          key: 'dateTime',
          label: i18n.global.t('pageDumps.table.dateAndTime'),
          sortable: true,
        },
        {
          key: 'dumpType',
          label: i18n.global.t('pageDumps.table.dumpType'),
          sortable: true,
        },
        {
          key: 'id',
          label: i18n.global.t('pageDumps.table.id'),
          sortable: true,
        },
        {
          key: 'size',
          label: i18n.global.t('pageDumps.table.size'),
          sortable: true,
        },
        {
          key: 'actions',
          sortable: false,
          label: '',
          tdClass: 'text-end text-nowrap',
        },
      ],
      batchActions: [
        {
          value: 'delete',
          label: i18n.global.t('global.action.delete'),
        },
      ],
      tableFilters: [
        {
          key: 'dumpType',
          label: i18n.global.t('pageDumps.table.dumpType'),
          values: [
            'BMC Dump Entry',
            'Hostboot Dump Entry',
            'Resource Dump Entry',
            'System Dump Entry',
          ],
        },
      ],
      activeFilters: [],
      currentPage: currentPage,
      filterEndDate: null,
      filterStartDate: null,
      itemsPerPageOptions: itemsPerPageOptions,
      perPage: perPage,
      searchFilter,
      searchTotalFilteredRows: 0,
      selectedRows,
      tableHeaderCheckboxIndeterminate,
      tableHeaderCheckboxModel,
    };
  },
  computed: {
    filteredRows() {
      return this.searchFilter
        ? this.searchTotalFilteredRows
        : this.filteredDumps.length;
    },
    allDumps() {
      return this.$store.getters['dumps/allDumps'].map((item) => {
        return {
          ...item,
          actions: [
            {
              value: 'download',
              title: i18n.global.t('global.action.download'),
            },
            {
              value: 'delete',
              title: i18n.global.t('global.action.delete'),
            },
          ],
        };
      });
    },
    filteredDumpsByDate() {
      return this.getFilteredTableDataByDate(
        this.allDumps,
        this.filterStartDate,
        this.filterEndDate,
        'dateTime',
      );
    },
    filteredDumps() {
      return this.getFilteredTableData(
        this.filteredDumpsByDate,
        this.activeFilters,
      );
    },
  },
  created() {
    this.startLoader();
    this.$store.dispatch('dumps/getAllDumps').finally(() => {
      this.endLoader();
      this.isBusy = false;
    });
  },
  methods: {
    formatSize(bytes) {
      const units = ['B', 'KB', 'MB', 'GB'];
      let value = Number(bytes) || 0;
      let unitIndex = 0;
      // Promote to the next unit once the rounded value reaches 1024, so
      // values never display as "1024 KB" or "1024 MB".
      while (
        unitIndex < units.length - 1 &&
        parseFloat(value.toFixed(2)) >= 1024
      ) {
        value /= 1024;
        unitIndex++;
      }
      return `${parseFloat(value.toFixed(2))} ${units[unitIndex]}`;
    },
    onFilterChange({ activeFilters }) {
      this.activeFilters = activeFilters;
    },
    onFiltered(filteredItems) {
      this.searchTotalFilteredRows = filteredItems.length;
    },
    onChangeDateTimeFilter({ fromDate, toDate }) {
      this.filterStartDate = fromDate;
      this.filterEndDate = toDate;
    },
    async onTableRowAction(action, item) {
      if (action === 'delete') {
        const ok = await this.confirmDialog(
          i18n.global.t('pageDumps.modal.deleteDumpConfirmation', 1),
          {
            title: i18n.global.t('pageDumps.modal.deleteDump', 1),
            okTitle: i18n.global.t('pageDumps.modal.deleteDump', 1),
            cancelTitle: i18n.global.t('global.action.cancel'),
          },
        );
        if (ok)
          this.$store.dispatch('dumps/deleteDumps', [item]).then((messages) => {
            messages.forEach(({ type, message }) => {
              if (type === 'success') {
                this.successToast(message);
              } else if (type === 'error') {
                this.errorToast(message);
              }
            });
          });
      }
    },
    async onTableBatchAction(action) {
      if (action === 'delete') {
        const ids = (this.selectedRows || []).map((r) => r.Id);
        const count = ids.length;
        const ok = await this.confirmDialog(
          i18n.global.t('pageDumps.modal.deleteDumpConfirmation', count),
          {
            title: i18n.global.t('pageDumps.modal.deleteDump', count),
            okTitle: i18n.global.t('pageDumps.modal.deleteDump', count),
            cancelTitle: i18n.global.t('global.action.cancel'),
          },
        );
        if (ok) {
          if (this.selectedRows.length === this.allDumps.length) {
            this.$store
              .dispatch('dumps/deleteAllDumps')
              .then((success) => this.successToast(success))
              .catch(({ message }) => this.errorToast(message));
          } else {
            this.$store
              .dispatch('dumps/deleteDumps', this.selectedRows)
              .then((messages) => {
                messages.forEach(({ type, message }) => {
                  if (type === 'success') {
                    this.successToast(message);
                  } else if (type === 'error') {
                    this.errorToast(message);
                  }
                });
              });
          }
        }
      }
    },
    async deleteAllDumps() {
      const count = this.allDumps.length;
      const ok = await this.confirmDialog(
        i18n.global.t('pageDumps.modal.deleteDumpConfirmation', count),
        {
          title: i18n.global.t('pageDumps.modal.deleteDump', count),
          okTitle: i18n.global.t('global.action.delete'),
          okVariant: 'danger',
          cancelTitle: i18n.global.t('global.action.cancel'),
          autoFocusButton: 'cancel',
        },
      );
      if (ok) {
        this.$store
          .dispatch('dumps/deleteAllDumps')
          .then((success) => this.successToast(success))
          .catch(({ message }) => this.errorToast(message));
      }
    },
    exportFileName(row) {
      let filename = row.item.dumpType + '_' + row.item.id + '.tar.xz';
      filename = filename.replace(RegExp(' ', 'g'), '_');
      return filename;
    },
    confirmDialog(message, options = {}) {
      return this.$confirm({ message, ...options });
    },
  },
};
</script>
