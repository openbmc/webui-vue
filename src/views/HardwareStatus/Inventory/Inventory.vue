<template>
  <b-container fluid="xl">
    <page-title />

    <!-- Service indicators -->
    <service-indicator />

    <!-- Quicklinks section -->
    <page-section :section-title="$t('pageInventory.quicklinkTitle')">
      <b-row class="w-75">
        <b-col v-for="column in quicklinkColumns" :key="column.id" xl="4">
          <div v-for="item in column" :key="item.id" class="no-underline-link">
            <b-link
              :href="item.href"
              :data-ref="item.dataRef"
              @click.prevent="scrollToOffset"
            >
              <jump-link /> {{ item.linkText }}
            </b-link>
          </div>
        </b-col>
      </b-row>
    </page-section>

    <!-- System table -->
    <table-system ref="system" />

    <!-- BMC manager table -->
    <table-bmc-manager ref="bmc" />

    <!-- Chassis table -->
    <table-chassis ref="chassis" />

    <!-- DIMM slot table -->
    <table-dimm-slot ref="dimms" />

    <!-- Fans table -->
    <table-fans ref="fans" />

    <!-- Power supplies table -->
    <table-power-supplies ref="powerSupply" />

    <!-- Processors table -->
    <table-processors ref="processors" />

    <!-- Assembly table -->
    <table-assembly ref="assembly" />
  </b-container>
</template>

<script>
import eventBus from '@/eventBus';
import PageTitle from '@/components/Global/PageTitle';
import ServiceIndicator from './InventoryServiceIndicator';
import TableSystem from './InventoryTableSystem';
import TablePowerSupplies from './InventoryTablePowerSupplies';
import TableDimmSlot from './InventoryTableDimmSlot';
import TableFans from './InventoryTableFans';
import TableBmcManager from './InventoryTableBmcManager';
import TableChassis from './InventoryTableChassis';
import TableProcessors from './InventoryTableProcessors';
import TableAssembly from './InventoryTableAssembly';
import LoadingBarMixin from '@/components/Mixins/LoadingBarMixin';
import PageSection from '@/components/Global/PageSection';
import JumpLink16 from '@carbon/icons-vue/es/jump-link/16';
import JumpLinkMixin from '@/components/Mixins/JumpLinkMixin';
import { chunk } from 'lodash';
import i18n from '@/i18n';

export default {
  components: {
    PageTitle,
    ServiceIndicator,
    TableDimmSlot,
    TablePowerSupplies,
    TableSystem,
    TableFans,
    TableBmcManager,
    TableChassis,
    TableProcessors,
    TableAssembly,
    PageSection,
    JumpLink: JumpLink16,
  },
  mixins: [LoadingBarMixin, JumpLinkMixin],
  beforeRouteLeave(to, from, next) {
    // Hide loader if user navigates away from page
    // before requests complete
    this.hideLoader();
    next();
  },
  data() {
    return {
      links: [
        {
          id: 'system',
          dataRef: 'system',
          href: '#system',
          linkText: i18n.global.t('pageInventory.system'),
        },
        {
          id: 'bmc',
          dataRef: 'bmc',
          href: '#bmc',
          linkText: i18n.global.t('pageInventory.bmcManager'),
        },
        {
          id: 'chassis',
          dataRef: 'chassis',
          href: '#chassis',
          linkText: i18n.global.t('pageInventory.chassis'),
        },
        {
          id: 'dimms',
          dataRef: 'dimms',
          href: '#dimms',
          linkText: i18n.global.t('pageInventory.dimmSlot'),
        },
        {
          id: 'fans',
          dataRef: 'fans',
          href: '#fans',
          linkText: i18n.global.t('pageInventory.fans'),
        },
        {
          id: 'powerSupply',
          dataRef: 'powerSupply',
          href: '#powerSupply',
          linkText: i18n.global.t('pageInventory.powerSupplies'),
        },
        {
          id: 'processors',
          dataRef: 'processors',
          href: '#processors',
          linkText: i18n.global.t('pageInventory.processors'),
        },
        {
          id: 'assembly',
          dataRef: 'assembly',
          href: '#assembly',
          linkText: i18n.global.t('pageInventory.assemblies'),
        },
      ],
    };
  },
  computed: {
    quicklinkColumns() {
      // Chunk links array to 3 array's to display 3 items per column
      return chunk(this.links, 3);
    },
  },
  created() {
    this.startLoader();
    const bmcManagerTablePromise = new Promise((resolve) => {
      eventBus.$once('hardware-status-bmc-manager-complete', resolve);
    });
    const chassisTablePromise = new Promise((resolve) => {
      eventBus.$once('hardware-status-chassis-complete', resolve);
    });
    const dimmSlotTablePromise = new Promise((resolve) => {
      eventBus.$once('hardware-status-dimm-slot-complete', resolve);
    });
    const fansTablePromise = new Promise((resolve) => {
      eventBus.$once('hardware-status-fans-complete', resolve);
    });
    const powerSuppliesTablePromise = new Promise((resolve) => {
      eventBus.$once('hardware-status-power-supplies-complete', resolve);
    });
    const processorsTablePromise = new Promise((resolve) => {
      eventBus.$once('hardware-status-processors-complete', resolve);
    });
    const serviceIndicatorPromise = new Promise((resolve) => {
      eventBus.$once('hardware-status-service-complete', resolve);
    });
    const systemTablePromise = new Promise((resolve) => {
      eventBus.$once('hardware-status-system-complete', resolve);
    });
    const assemblyTablePromise = new Promise((resolve) => {
      eventBus.$once('hardware-status-assembly-complete', resolve);
    });
    // Combine all child component Promises to indicate
    // when page data load complete
    Promise.all([
      bmcManagerTablePromise,
      chassisTablePromise,
      dimmSlotTablePromise,
      fansTablePromise,
      powerSuppliesTablePromise,
      processorsTablePromise,
      serviceIndicatorPromise,
      systemTablePromise,
      assemblyTablePromise,
    ]).finally(() => this.endLoader());
  },
};
</script>

<style lang="scss" scoped>
// Shared column widths for all Inventory sub-tables (table-layout: fixed).
// Kept identical so columns line up vertically across sections.
// The expand column is 50px; data columns total 95% to leave room for it.
:deep(.inventory-col-expand) {
  width: 50px;
}

:deep(.inventory-col-name) {
  width: 32%;
}

:deep(.inventory-col-standard) {
  width: 16%;
}

:deep(.inventory-col-wide) {
  width: 32%;
}

:deep(.inventory-col-narrow) {
  width: 15%;
}
</style>
