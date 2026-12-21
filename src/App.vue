<script setup>
import { ref } from 'vue';
import DevExtremeGrid from './components/DevExtremeGrid.vue';
import TabulatorGrid from './components/TabulatorGrid.vue';
import VxeTableGrid from './components/VxeTableGrid.vue';
import ElementPlusGrid from './components/ElementPlusGrid.vue';
import ArcoDesignGrid from './components/ArcoDesignGrid.vue';
import AntDesignGrid from './components/AntDesignGrid.vue';
import EasyUIGrid from './components/EasyUIGrid.vue';
import NaiveUiGrid from './components/NaiveUiGrid.vue';
import TDesignGrid from './components/TDesignGrid.vue';
import LayuiVueGrid from './components/LayuiVueGrid.vue';
import TinyVueGrid from './components/TinyVueGrid.vue';
import PrimeVueGrid from './components/PrimeVueGrid.vue';
import QuasarGrid from './components/QuasarGrid.vue';

const activePage = ref('devextreme');
</script>

<template>
    <div class="app-shell">
        <aside class="side-nav">
            <div class="side-nav-title">表格组件对比</div>

            <button type="button" class="nav-item" :class="{ active: activePage === 'devextreme' }" @click="activePage = 'devextreme'">
                <span class="nav-name">DevExtremeGrid</span>
                <span class="nav-meta"><span class="nav-version">v24.2.6</span><span class="nav-badge paid">收费</span></span>
            </button>
            <button type="button" class="nav-item" :class="{ active: activePage === 'tabulator' }" @click="activePage = 'tabulator'">
                <span class="nav-name">Tabulator</span>
                <span class="nav-meta"><span class="nav-version">v6.7.1</span><span class="nav-badge free">免费</span></span>
            </button>
            <button type="button" class="nav-item" :class="{ active: activePage === 'vxe' }" @click="activePage = 'vxe'">
                <span class="nav-name">VXE Table</span>
                <span class="nav-meta"><span class="nav-version">v4.24.5</span><span class="nav-badge free">免费</span></span>
            </button>
            <button type="button" class="nav-item" :class="{ active: activePage === 'elementplus' }" @click="activePage = 'elementplus'">
                <span class="nav-name">Element Plus</span>
                <span class="nav-meta"><span class="nav-version">v2.14.8</span><span class="nav-badge free">免费</span></span>
            </button>
            <button type="button" class="nav-item" :class="{ active: activePage === 'arco' }" @click="activePage = 'arco'">
                <span class="nav-name">Arco Design Vue</span>
                <span class="nav-meta"><span class="nav-version">v2.59.0</span><span class="nav-badge free">免费</span></span>
            </button>
            <button type="button" class="nav-item" :class="{ active: activePage === 'antd' }" @click="activePage = 'antd'">
                <span class="nav-name">Ant Design Vue</span>
                <span class="nav-meta"><span class="nav-version">v4.2.6</span><span class="nav-badge free">免费</span></span>
            </button>
            <button type="button" class="nav-item" :class="{ active: activePage === 'easyui' }" @click="activePage = 'easyui'">
                <span class="nav-name">EasyUI for Vue</span>
                <span class="nav-meta"><span class="nav-version">v3.0.16</span><span class="nav-badge paid">收费</span></span>
            </button>
            <button type="button" class="nav-item" :class="{ active: activePage === 'tdesign' }" @click="activePage = 'tdesign'">
                <span class="nav-name">TDesign Vue Next</span>
                <span class="nav-meta"><span class="nav-version">v1.20.11</span><span class="nav-badge free">免费</span></span>
            </button>
            <button type="button" class="nav-item" :class="{ active: activePage === 'naive' }" @click="activePage = 'naive'">
                <span class="nav-name">Naive UI</span>
                <span class="nav-meta"><span class="nav-version">v2.45.3</span><span class="nav-badge free">免费</span></span>
            </button>
            <button type="button" class="nav-item" :class="{ active: activePage === 'layui' }" @click="activePage = 'layui'">
                <span class="nav-name">Layui-Vue</span>
                <span class="nav-meta"><span class="nav-version">v2.23.3</span><span class="nav-badge free">免费</span></span>
            </button>
            <button type="button" class="nav-item" :class="{ active: activePage === 'tinyvue' }" @click="activePage = 'tinyvue'">
                <span class="nav-name">TinyVue</span>
                <span class="nav-meta"><span class="nav-version">v3.32.0</span><span class="nav-badge free">免费</span></span>
            </button>
            <button type="button" class="nav-item" :class="{ active: activePage === 'primevue' }" @click="activePage = 'primevue'">
                <span class="nav-name">PrimeVue</span>
                <span class="nav-meta"><span class="nav-version">v4.5.5</span><span class="nav-badge free">免费</span></span>
            </button>
            <button type="button" class="nav-item" :class="{ active: activePage === 'quasar' }" @click="activePage = 'quasar'">
                <span class="nav-name">Quasar</span>
                <span class="nav-meta"><span class="nav-version">v2.36.0</span><span class="nav-badge free">免费</span></span>
            </button>
        </aside>

        <main class="workspace">
            <KeepAlive>
                <DevExtremeGrid v-if="activePage === 'devextreme'" />
                <TabulatorGrid v-else-if="activePage === 'tabulator'" />
                <VxeTableGrid v-else-if="activePage === 'vxe'" />
                <ElementPlusGrid v-else-if="activePage === 'elementplus'" />
                <ArcoDesignGrid v-else-if="activePage === 'arco'" />
                <AntDesignGrid v-else-if="activePage === 'antd'" />
                <EasyUIGrid v-else-if="activePage === 'easyui'" />
                <TDesignGrid v-else-if="activePage === 'tdesign'" />
                <NaiveUiGrid v-else-if="activePage === 'naive'" />
                <LayuiVueGrid v-else-if="activePage === 'layui'" />
                <TinyVueGrid v-else-if="activePage === 'tinyvue'" />
                <PrimeVueGrid v-else-if="activePage === 'primevue'" />
                <QuasarGrid v-else-if="activePage === 'quasar'" />
            </KeepAlive>
        </main>
    </div>
</template>

<style scoped>
.app-shell {
    display: flex;
    flex: 1 1 auto;
    flex-direction: row;
    width: 100%;
    height: 100%;
    min-height: 0;
    overflow: hidden;
}

.side-nav {
    display: flex;
    flex: 0 0 196px;
    flex-direction: column;
    gap: 4px;
    padding: 10px 8px;
    border-right: 1px solid var(--border);
    box-sizing: border-box;
    overflow-y: auto;
    text-align: left;
}

.side-nav-title {
    padding: 4px 12px 8px;
    color: var(--text-h);
    font-size: 14px;
    font-weight: 600;
}

.nav-item {
    display: flex;
    flex: 0 0 auto;
    flex-direction: column;
    gap: 2px;
    width: 100%;
    padding: 6px 10px;
    border: 1px solid transparent;
    border-radius: 4px;
    background: transparent;
    color: var(--text);
    font: inherit;
    font-size: 13px;
    text-align: left;
    white-space: nowrap;
    cursor: pointer;
    box-sizing: border-box;
}

.nav-item:hover {
    background: var(--accent-bg);
}

.nav-item.active {
    border-color: var(--accent-border);
    background: var(--accent-bg);
    color: var(--text-h);
}

.nav-item.active .nav-name {
    font-weight: 600;
}

.nav-name {
    line-height: 1.35;
}

.nav-meta {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    line-height: 1.3;
}

.nav-version {
    color: var(--text);
    opacity: 0.72;
}

.nav-badge {
    display: inline-block;
    padding: 0 5px;
    border: 1px solid transparent;
    border-radius: 3px;
    font-size: 10px;
    line-height: 16px;
}

.nav-badge.free {
    border-color: #9fd3b2;
    background: #eaf7ef;
    color: #237a48;
}

.nav-badge.paid {
    border-color: #e7b48a;
    background: #fff3e6;
    color: #b45309;
}

.workspace {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
}
</style>