<script setup>
import { ref } from 'vue';
import TabulatorGrid from './components/TabulatorGrid.vue';
import VxeTableGrid from './components/VxeTableGrid.vue';
import ElementPlusGrid from './components/ElementPlusGrid.vue';
import ArcoDesignGrid from './components/ArcoDesignGrid.vue';
import AntDesignGrid from './components/AntDesignGrid.vue';
import NaiveUiGrid from './components/NaiveUiGrid.vue';
import TDesignGrid from './components/TDesignGrid.vue';
import LayuiVueGrid from './components/LayuiVueGrid.vue';
import TinyVueGrid from './components/TinyVueGrid.vue';
import PrimeVueGrid from './components/PrimeVueGrid.vue';
import QuasarGrid from './components/QuasarGrid.vue';

const activePage = ref('tabulator');
</script>

<template>
    <div class="app-shell">
        <aside class="side-nav">
            <div class="side-nav-head">
                <div class="side-nav-title">表格组件对比</div>
                <div class="side-nav-subtitle">Vue Table Bench</div>
            </div>

            <div class="nav-list">
                <button type="button" class="nav-item" :class="{ active: activePage === 'tabulator' }" @click="activePage = 'tabulator'">
                    <span class="nav-name">Tabulator</span>
                    <span class="nav-meta"><span class="nav-version">v6.7.1</span><span class="nav-badge free">免费</span></span>
                </button>
                <button type="button" class="nav-item" :class="{ active: activePage === 'vxe' }" @click="activePage = 'vxe'">
                    <span class="nav-name">VXE Table</span>
                    <span class="nav-meta"><span class="nav-version">v4.24.17</span><span class="nav-badge free">免费</span></span>
                </button>
                <button type="button" class="nav-item" :class="{ active: activePage === 'elementplus' }" @click="activePage = 'elementplus'">
                    <span class="nav-name">Element Plus</span>
                    <span class="nav-meta"><span class="nav-version">v2.14.10</span><span class="nav-badge free">免费</span></span>
                </button>
                <button type="button" class="nav-item" :class="{ active: activePage === 'arco' }" @click="activePage = 'arco'">
                    <span class="nav-name">Arco Design Vue</span>
                    <span class="nav-meta"><span class="nav-version">v2.59.0</span><span class="nav-badge free">免费</span></span>
                </button>
                <button type="button" class="nav-item" :class="{ active: activePage === 'antd' }" @click="activePage = 'antd'">
                    <span class="nav-name">Ant Design Vue</span>
                    <span class="nav-meta"><span class="nav-version">v4.2.6</span><span class="nav-badge free">免费</span></span>
                </button>
                <button type="button" class="nav-item" :class="{ active: activePage === 'tdesign' }" @click="activePage = 'tdesign'">
                    <span class="nav-name">TDesign Vue Next</span>
                    <span class="nav-meta"><span class="nav-version">v1.21.1</span><span class="nav-badge free">免费</span></span>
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
                    <span class="nav-meta"><span class="nav-version">v2.37.0</span><span class="nav-badge free">免费</span></span>
                </button>
            </div>
        </aside>

        <main class="workspace">
            <KeepAlive>
                <TabulatorGrid v-if="activePage === 'tabulator'" />
                <VxeTableGrid v-else-if="activePage === 'vxe'" />
                <ElementPlusGrid v-else-if="activePage === 'elementplus'" />
                <ArcoDesignGrid v-else-if="activePage === 'arco'" />
                <AntDesignGrid v-else-if="activePage === 'antd'" />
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
    --nav-bg-start: #fdfcff;
    --nav-bg-end: #f6f4fa;
    --nav-border: #ebe7f2;
    --nav-divider: rgba(122, 92, 170, 0.12);
    --nav-title: #2b2438;
    --nav-subtitle: #9b93aa;
    --nav-text: #423b53;
    --nav-muted: #877e97;
    --nav-hover-bg: rgba(255, 255, 255, 0.86);
    --nav-hover-border: rgba(139, 92, 246, 0.14);
    --nav-active-text: #5b21b6;
    --nav-active-border: rgba(139, 92, 246, 0.32);
    --nav-active-bg: linear-gradient(135deg, rgba(170, 59, 255, 0.14) 0%, rgba(124, 92, 255, 0.07) 52%, rgba(255, 255, 255, 0.82) 100%);
    --nav-active-shadow: 0 5px 14px -8px rgba(109, 40, 217, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.72);
    --nav-scroll-thumb: #d8d1e5;

    position: relative;
    display: flex;
    flex: 0 0 135px;
    flex-direction: column;
    width: 135px;
    min-width: 135px;
    max-width: 135px;
    border-right: 1px solid var(--nav-border);
    background:
        radial-gradient(120px 90px at 0% 0%, rgba(170, 59, 255, 0.09), transparent 72%),
        radial-gradient(100px 100px at 100% 100%, rgba(99, 102, 241, 0.06), transparent 72%),
        linear-gradient(180deg, var(--nav-bg-start) 0%, var(--nav-bg-end) 100%);
    box-shadow: 8px 0 24px -20px rgba(35, 20, 64, 0.38);
    box-sizing: border-box;
    overflow: hidden;
    text-align: left;
}

.side-nav-head {
    flex: 0 0 auto;
    padding: 14px 10px 10px 11px;
    border-bottom: 1px solid var(--nav-divider);
    background: linear-gradient(180deg, rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0));
}

.side-nav-title {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--nav-title);
    font-size: 12px;
    font-weight: 650;
    line-height: 1.35;
    letter-spacing: 0.02em;
}

.side-nav-title::before {
    content: '';
    flex: 0 0 auto;
    width: 3px;
    height: 12px;
    border-radius: 999px;
    background: linear-gradient(180deg, #c084fc 0%, #7c5cff 100%);
    box-shadow: 0 0 8px rgba(168, 85, 247, 0.4);
}

.side-nav-subtitle {
    margin: 3px 0 0 9px;
    color: var(--nav-subtitle);
    font-family: var(--mono);
    font-size: 8px;
    font-weight: 500;
    line-height: 1.2;
    letter-spacing: 0.13em;
    text-transform: uppercase;
}

.nav-list {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    gap: 3px;
    min-height: 0;
    padding: 8px 6px 12px;
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: var(--nav-scroll-thumb) transparent;
}

.nav-list::-webkit-scrollbar {
    width: 4px;
}

.nav-list::-webkit-scrollbar-track {
    background: transparent;
}

.nav-list::-webkit-scrollbar-thumb {
    border-radius: 999px;
    background: var(--nav-scroll-thumb);
}

.nav-list::-webkit-scrollbar-thumb:hover {
    background: #bdb3d2;
}

.nav-item {
    position: relative;
    display: flex;
    flex: 0 0 auto;
    flex-direction: column;
    gap: 2px;
    width: 100%;
    padding: 6px 7px 5px 9px;
    border: 1px solid transparent;
    border-radius: 7px;
    background: transparent;
    color: var(--nav-text);
    font: inherit;
    text-align: left;
    white-space: nowrap;
    cursor: pointer;
    box-sizing: border-box;
    overflow: hidden;
    transition:
        background-color 0.18s ease,
        border-color 0.18s ease,
        box-shadow 0.18s ease,
        transform 0.18s ease;
}

.nav-item:hover {
    border-color: var(--nav-hover-border);
    background: var(--nav-hover-bg);
    box-shadow: 0 3px 8px -5px rgba(36, 24, 58, 0.24);
    transform: translateY(-1px);
}

.nav-item:active {
    transform: translateY(0) scale(0.985);
}

.nav-item:focus-visible {
    outline: 2px solid rgba(139, 92, 246, 0.55);
    outline-offset: -1px;
}

.nav-item.active {
    border-color: var(--nav-active-border);
    background: var(--nav-active-bg);
    box-shadow: var(--nav-active-shadow);
}

.nav-item.active::before {
    content: '';
    position: absolute;
    top: 7px;
    bottom: 7px;
    left: 0;
    width: 2px;
    border-radius: 0 3px 3px 0;
    background: linear-gradient(180deg, #c084fc 0%, #7c5cff 100%);
}

.nav-name {
    max-width: 100%;
    overflow: hidden;
    font-size: 11.5px;
    font-weight: 550;
    line-height: 1.3;
    letter-spacing: 0.005em;
    text-overflow: ellipsis;
}

.nav-item.active .nav-name {
    color: var(--nav-active-text);
    font-weight: 650;
}

.nav-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    width: 100%;
    color: var(--nav-muted);
    font-size: 9px;
    line-height: 1.2;
}

.nav-version {
    font-family: var(--mono);
    font-size: 8.5px;
    letter-spacing: 0.01em;
    opacity: 0.78;
}

.nav-badge {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    gap: 3px;
    padding: 0 4px;
    border: 1px solid transparent;
    border-radius: 999px;
    font-size: 8px;
    font-weight: 600;
    line-height: 14px;
    letter-spacing: 0.02em;
}

.nav-badge::before {
    content: '';
    width: 3px;
    height: 3px;
    border-radius: 50%;
    background: currentColor;
    opacity: 0.7;
}

.nav-badge.free {
    border-color: rgba(34, 148, 92, 0.16);
    background: #ecf8f1;
    color: #217a4d;
}

.nav-badge.paid {
    border-color: rgba(217, 119, 6, 0.18);
    background: #fff4e6;
    color: #b45309;
}

:global(:root.app-dark) .side-nav {
    --nav-bg-start: #1d1e29;
    --nav-bg-end: #191a23;
    --nav-border: #303240;
    --nav-divider: rgba(255, 255, 255, 0.08);
    --nav-title: #f1edf8;
    --nav-subtitle: #7f8497;
    --nav-text: #d3d0e0;
    --nav-muted: #9893aa;
    --nav-hover-bg: rgba(255, 255, 255, 0.055);
    --nav-hover-border: rgba(139, 92, 246, 0.25);
    --nav-active-text: #d8c7ff;
    --nav-active-border: rgba(139, 92, 246, 0.42);
    --nav-active-bg: linear-gradient(135deg, rgba(139, 92, 246, 0.22) 0%, rgba(99, 102, 241, 0.1) 100%);
    --nav-active-shadow: 0 5px 14px -8px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.06);
    --nav-scroll-thumb: #414356;
    box-shadow: 8px 0 24px -20px rgba(0, 0, 0, 0.8);
}

:global(:root.app-dark) .side-nav-head {
    background: linear-gradient(180deg, rgba(255, 255, 255, 0.035), rgba(255, 255, 255, 0));
}

:global(:root.app-dark) .nav-badge.free {
    border-color: rgba(52, 211, 153, 0.22);
    background: rgba(16, 185, 129, 0.13);
    color: #6ee7b7;
}

:global(:root.app-dark) .nav-badge.paid {
    border-color: rgba(251, 191, 36, 0.22);
    background: rgba(245, 158, 11, 0.13);
    color: #fcd34d;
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