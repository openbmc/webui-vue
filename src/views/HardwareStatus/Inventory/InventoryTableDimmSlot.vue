<template>
  <page-section :section-title="$t('pageInventory.dimmSlot')">
    <b-row class="align-items-end">
      <b-col sm="6" md="5" xl="4">
        <search
          @change-search="onChangeSearchInput"
          @clear-search="onClearSearchInput"
        />
      </b-col>
      <b-col sm="6" md="3" xl="2">
        <table-cell-count
          :filtered-items-count="filteredRows"
          :total-number-of-cells="dimms.length"
        ></table-cell-count>
      </b-col>
    </b-row>
    <b-table
      sort-icon-left
      must-sort
      hover
      thead-class="table-light"
      fixed
      :sort-by="['health']"
      responsive="md"
      show-empty
      :items="dimms"
      :fields="fields"
      :sort-desc="[true]"
      :filter="searchFilter"
      :empty-text="$t('global.table.emptyMessage')"
      :empty-filtered-text="$t('global.table.emptySearchMessage')"
      :busy="isBusy"
      @filtered="onFiltered"
    >
      <!-- Expand chevron icon -->
      <template #cell(expandRow)="row">
        <b-button
          variant="link"
          data-test-id="hardwareStatus-button-expandDimmSlot"
          :title="expandRowLabel"
          class="btn-icon-only"
          :class="{ collapsed: !row.detailsShowing }"
          @click="toggleRowDetails(row)"
        >
          <icon-chevron />
          <span class="visually-hidden">{{ expandRowLabel }}</span>
        </b-button>
      </template>

      <!-- Health -->
      <template #cell(health)="{ value }">
        <status-icon :status="statusIcon(value)" />
        {{ value }}
      </template>

      <!-- StatusState -->
      <template #cell(statusState)="{ value }">
        <status-icon :status="statusStateIcon(value)" />
        {{ value }}
      </template>

      <!-- Toggle identify LED -->
      <template #cell(identifyLed)="row">
        <b-form-checkbox
          v-if="hasIdentifyLed(row.item.identifyLed)"
          v-model="row.item.identifyLed"
          name="switch"
          switch
          @change="toggleIdentifyLedValue(row.item)"
        >
          <span v-if="row.item.identifyLed">
            {{ $t('global.status.on') }}
          </span>
          <span v-else> {{ $t('global.status.off') }} </span>
        </b-form-checkbox>
        <div v-else>--</div>
      </template>
      <template #row-details="{ item }">
        <b-container fluid>
          <b-row>
            <b-col sm="6" xl="6">
              <dl>
                <!-- Manufacturer -->
                <dt>{{ $t('pageInventory.table.manufacturer') }}:</dt>
                <dd>{{ dataFormatter(item.manufacturer) }}</dd>
              </dl>
              <dl>
                <!-- Part Number -->
                <dt>{{ $t('pageInventory.table.partNumber') }}:</dt>
                <dd>{{ dataFormatter(item.partNumber) }}</dd>
              </dl>
              <dl>
                <!-- Serial Number -->
                <dt>{{ $t('pageInventory.table.serialNumber') }}:</dt>
                <dd>{{ dataFormatter(item.serialNumber) }}</dd>
              </dl>
              <dl>
                <!-- Spare Part Number -->
                <dt>{{ $t('pageInventory.table.sparePartNumber') }}:</dt>
                <dd>
                  {{ dataFormatter(item.sparePartNumber) }}
                </dd>
              </dl>
              <dl>
                <!-- Model -->
                <dt>{{ $t('pageInventory.table.model') }}:</dt>
                <dd>{{ dataFormatter(item.model) }}</dd>
              </dl>
            </b-col>
            <b-col sm="6" xl="6">
              <dl>
                <!-- Capacity MiB -->
                <dt>{{ $t('pageInventory.table.capacityMiB') }}:</dt>
                <dd>
                  {{ dataFormatter(item.capacityMiB) }}
                  {{ $t('unit.MiB') }}
                </dd>
              </dl>
              <dl>
                <!-- Rank Count -->
                <dt>{{ $t('pageInventory.table.rankCount') }}:</dt>
                <dd>{{ dataFormatter(item.rankCount) }}</dd>
              </dl>
              <dl>
                <!-- Status-->
                <dt>{{ $t('pageInventory.table.statusState') }}:</dt>
                <dd>{{ dataFormatter(item.statusState) }}</dd>
              </dl>
              <dl>
                <!-- Enabled-->
                <dt>{{ $t('pageInventory.table.enabled') }}:</dt>
                <dd>{{ dataFormatter(item.enabled) }}</dd>
              </dl>
            </b-col>
          </b-row>
          <div class="section-divider mb-3 mt-3"></div>
          <b-row>
            <b-col sm="6" xl="6">
              <dl>
                <!-- Description -->
                <dt>{{ $t('pageInventory.table.description') }}:</dt>
                <dd>{{ dataFormatter(item.description) }}</dd>
              </dl>
              <dl>
                <!-- Memory Type -->
                <dt>{{ $t('pageInventory.table.memoryType') }}:</dt>
                <dd>{{ dataFormatter(item.memoryType) }}</dd>
              </dl>
              <dl>
                <!-- Base Module Type -->
                <dt>{{ $t('pageInventory.table.baseModuleType') }}:</dt>
                <dd>
                  {{ dataFormatter(item.baseModuleType) }}
                </dd>
              </dl>
            </b-col>
            <b-col sm="6" xl="6">
              <dl>
                <!-- Bus Width Bits -->
                <dt>{{ $t('pageInventory.table.busWidthBits') }}:</dt>
                <dd>
                  {{ dataFormatter(item.busWidthBits) }}
                  {{ $t('unit.bit') }}
                </dd>
              </dl>
              <dl>
                <!-- Data Width Bits -->
                <dt>{{ $t('pageInventory.table.dataWidthBits') }}:</dt>
                <dd>
                  {{ dataFormatter(item.dataWidthBits) }}
                  {{ $t('unit.bit') }}
                </dd>
              </dl>
              <dl>
                <!-- Operating Speed Mhz -->
                <dt>{{ $t('pageInventory.table.operatingSpeedMhz') }}:</dt>
                <dd>
                  {{ dataFormatter(item.operatingSpeedMhz) }}
                  {{ $t('unit.MHz') }}
                </dd>
              </dl>
              <dl>
                <!-- Error Correction -->
                <dt>{{ $t('pageInventory.table.errorCorrection') }}:</dt>
                <dd>
                  {{ dataFormatter(item.errorCorrection) }}
                </dd>
              </dl>
            </b-col>
          </b-row>
        </b-container>
      </template>
    </b-table>
  </page-section>
</template>

<script>
import eventBus from '@/eventBus';
import PageSection from '@/components/Global/PageSection';
import IconChevron from '@carbon/icons-vue/es/chevron--down/20';

import StatusIcon from '@/components/Global/StatusIcon';
import TableCellCount from '@/components/Global/TableCellCount';

import BVToastMixin from '@/components/Mixins/BVToastMixin';
import DataFormatterMixin from '@/components/Mixins/DataFormatterMixin';
import TableSortMixin from '@/components/Mixins/TableSortMixin';
import Search from '@/components/Global/Search';
import SearchFilterMixin, {
  searchFilter,
} from '@/components/Mixins/SearchFilterMixin';
import TableRowExpandMixin, {
  expandRowLabel,
} from '@/components/Mixins/TableRowExpandMixin';
import i18n from '@/i18n';

export default {
  components: {
    IconChevron,
    PageSection,
    StatusIcon,
    Search,
    TableCellCount,
  },
  mixins: [
    BVToastMixin,
    TableRowExpandMixin,
    DataFormatterMixin,
    TableSortMixin,
    SearchFilterMixin,
  ],
  data() {
    return {
      isBusy: true,
      fields: [
        {
          key: 'expandRow',
          label: '',
          tdClass: 'table-row-expand',
          thClass: 'inventory-col-expand',
        },
        {
          key: 'id',
          label: i18n.global.t('pageInventory.table.id'),
          formatter: this.dataFormatter,
          thClass: 'inventory-col-standard',
        },
        {
          key: 'health',
          label: i18n.global.t('pageInventory.table.health'),
          formatter: this.dataFormatter,
          tdClass: 'text-nowrap',
          thClass: 'inventory-col-standard',
        },
        {
          key: 'statusState',
          label: i18n.global.t('pageInventory.table.state'),
          formatter: this.dataFormatter,
          tdClass: 'text-nowrap',
          thClass: 'inventory-col-standard',
        },
        {
          key: 'locationNumber',
          label: i18n.global.t('pageInventory.table.locationNumber'),
          formatter: this.dataFormatter,
          thClass: 'inventory-col-wide',
        },
        {
          key: 'identifyLed',
          label: i18n.global.t('pageInventory.table.identifyLed'),
          formatter: this.dataFormatter,
          thClass: 'inventory-col-narrow',
        },
      ],
      searchFilter: searchFilter,
      searchTotalFilteredRows: 0,
      expandRowLabel: expandRowLabel,
    };
  },
  computed: {
    filteredRows() {
      return this.searchFilter
        ? this.searchTotalFilteredRows
        : this.dimms.length;
    },
    dimms() {
      return this.$store.getters['memory/dimms'];
    },
  },
  created() {
    this.$store.dispatch('memory/getDimms').finally(() => {
      // Emit initial data fetch complete to parent component
      eventBus.$emit('hardware-status-dimm-slot-complete');
      this.isBusy = false;
    });
  },
  methods: {
    sortCompare(a, b, key) {
      if (key === 'health') {
        return this.sortStatus(a, b, key);
      } else if (key === 'statusState') {
        return this.sortStatusState(a, b, key);
      }
    },
    onFiltered(filteredItems) {
      this.searchTotalFilteredRows = filteredItems.length;
    },
    toggleIdentifyLedValue(row) {
      this.$store
        .dispatch('memory/updateIdentifyLedValue', {
          uri: row.uri,
          identifyLed: row.identifyLed,
        })
        .then((message) => this.successToast(message))
        .catch(({ message }) => this.errorToast(message));
    },
    hasIdentifyLed(identifyLed) {
      return typeof identifyLed === 'boolean';
    },
    statusStateIcon(status) {
      switch (status) {
        case 'Enabled':
          return 'success';
        case 'Absent':
          return 'warning';
        default:
          return '';
      }
    },
    sortStatusState(a, b, key) {
      const statusState = ['Enabled', 'Absent'];
      return statusState.indexOf(a[key]) - statusState.indexOf(b[key]);
    },
  },
};
</script>
