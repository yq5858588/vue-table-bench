<template>
    <div class="home-page">
        <template v-if="!isRunning">
            <header class="hero">
                <div class="hero-main">
                    <div class="hero-eyebrow">
                        <span class="eyebrow-dot"></span>
                        BENCHMARK DASHBOARD
                    </div>
                    <h1>表格性能测试台</h1>
                    <p>
                        真实挂载 11 个 Vue 表格组件，统一数据规模与交互动作，同机采集渲染、排序、筛选、切换与内存数据。
                    </p>
                </div>
                <div class="hero-side">
                    <div class="hero-stat">
                        <span>测试组件</span>
                        <strong>{{ GRID_CATALOG.length }}</strong>
                    </div>
                    <div class="hero-stat">
                        <span>上次运行</span>
                        <strong>{{ lastRunLabel }}</strong>
                    </div>
                </div>
            </header>

            <section class="control-bar card">
                <div class="control-group">
                    <span class="control-label">数据行数</span>
                    <div class="segmented">
                        <button
                            v-for="rowCount in BENCHMARK_ROW_OPTIONS"
                            :key="rowCount"
                            type="button"
                            :class="{ active: rowsPerTest === rowCount }"
                            @click="rowsPerTest = rowCount"
                        >
                            {{ rowCount }} 行
                        </button>
                    </div>
                </div>

                <div class="control-group">
                    <span class="control-label">字段列数</span>
                    <div class="segmented">
                        <button
                            v-for="columnCount in BENCHMARK_COLUMN_OPTIONS"
                            :key="columnCount"
                            type="button"
                            :class="{ active: columnsPerTest === columnCount }"
                            @click="columnsPerTest = columnCount"
                        >
                            {{ columnCount }} 列
                        </button>
                    </div>
                </div>

                <div class="control-actions">
                    <span v-if="configChanged" class="config-hint">配置已变更，重新测试后刷新结果</span>
                    <button type="button" class="run-btn" @click="startBenchmark">
                        <span class="run-icon">▶</span>
                        开始测试
                    </button>
                </div>
            </section>

            <section class="summary-grid">
                <article v-for="card in summaryCards" :key="card.key" class="summary-card">
                    <div class="summary-head">
                        <span class="summary-label">{{ card.label }}</span>
                        <span class="summary-dot" :style="{ background: card.color || '#c9c2d8' }"></span>
                    </div>
                    <div class="summary-value">
                        {{ card.value }}
                        <span v-if="card.value !== '—'" class="summary-unit">{{ card.unit }}</span>
                    </div>
                    <div class="summary-comp">{{ card.name }}</div>
                </article>
            </section>

            <section class="results-card card">
                <div class="results-head">
                    <div>
                        <h2>测试结果</h2>
                        <p v-if="lastRun">
                            {{ lastRun.rows }} 行 × {{ lastRun.columns }} 列 · {{ lastRun.total }} 个组件 ·
                            总耗时 {{ formatSeconds(lastRun.duration) }}s
                            <span v-if="lastRun.partial" class="partial-tag">已中止</span>
                        </p>
                        <p v-else>点击“开始测试”采集各组件在当前配置下的真实表现。</p>
                    </div>
                    <div class="results-legend">
                        <span class="legend-item"><i class="legend-best"></i>该指标最优</span>
                        <span class="legend-item">点击表头切换排序</span>
                    </div>
                </div>

                <div class="table-scroll">
                    <table class="result-table">
                        <thead>
                            <tr>
                                <th class="col-name">组件</th>
                                <th
                                    v-for="column in metricColumns"
                                    :key="column.key"
                                    class="metric-th"
                                    :class="{ active: sortKey === column.key }"
                                    @click="setSort(column.key)"
                                >
                                    <span>{{ column.label }}</span>
                                    <span class="sort-mark">{{ sortKey === column.key ? (sortDir === 'asc' ? '↑' : '↓') : '↕' }}</span>
                                </th>
                                <th class="col-action">查看</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr
                                v-for="result in sortedResults"
                                :key="result.id"
                                :class="{ 'is-best-row': isRowBest(result), 'is-error-row': result.status === 'error' }"
                            >
                                <td class="cell-name">
                                    <span class="comp-dot" :style="{ background: result.color }"></span>
                                    <div class="comp-info">
                                        <span class="comp-name">{{ result.name }}</span>
                                        <span class="comp-version">{{ result.version }}</span>
                                    </div>
                                </td>
                                <td
                                    v-for="column in metricColumns"
                                    :key="column.key"
                                    class="cell-metric"
                                    :class="{ best: isBest(result, column.key), muted: result[column.key] == null }"
                                >
                                    <template v-if="result.status === 'done' && result[column.key] != null">
                                        <div class="metric-line">
                                            <strong>{{ formatMetric(result[column.key], column.key) }}</strong>
                                            <span class="metric-unit">{{ column.unit }}</span>
                                            <span v-if="isBest(result, column.key)" class="best-tag">最优</span>
                                        </div>
                                        <div class="metric-bar">
                                            <span
                                                :style="{
                                                    width: barWidth(result, column.key),
                                                    background: result.color,
                                                }"
                                            ></span>
                                        </div>
                                    </template>
                                    <template v-else-if="result.status === 'pending'">
                                        <span class="state-pending">待测试</span>
                                    </template>
                                    <template v-else-if="result.status === 'running'">
                                        <span class="state-running"><i class="mini-spinner"></i>测试中</span>
                                    </template>
                                    <template v-else-if="result.status === 'error'">
                                        <span class="state-error" :title="result.note">失败</span>
                                    </template>
                                    <template v-else>
                                        <span class="state-na" :title="naReason(column.key, result)">—</span>
                                    </template>
                                </td>
                                <td class="cell-action">
                                    <button type="button" class="view-btn" @click="openComponent(result.id)">进入</button>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </section>

            <p class="footnote">
                测试口径：渲染为从挂载组件到表格数据行可见并完成首帧绘制；排序为点击“薪资”表头；筛选为按姓名筛选“李洋”；
                切换为离开当前组件后重新进入并渲染完成；内存为挂载前后 JS 堆增量（仅支持 performance.memory 的浏览器）。
            </p>
        </template>

        <div v-else class="stage-shell">
            <div class="stage-progress"><span :style="{ width: `${progress}%` }"></span></div>
            <div ref="stageHostRef" class="stage-host">
                <component :is="stageComponent" v-if="stageComponent" :key="stageKey" />
            </div>
            <div class="live-card">
                <span class="live-spinner"></span>
                <div class="live-text">
                    <strong>{{ currentTest?.name || '准备中' }}</strong>
                    <span>{{ currentTest?.step || '初始化' }} · {{ (currentTest?.index ?? 0) + 1 }} / {{ currentTest?.total || GRID_CATALOG.length }}</span>
                </div>
                <button type="button" class="stop-btn" @click="cancelBenchmark">停止</button>
            </div>
        </div>
    </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import {
    BENCHMARK_COLUMN_OPTIONS,
    BENCHMARK_ROW_OPTIONS,
    DEFAULT_COLUMN_COUNT,
    DEFAULT_ROW_COUNT,
    setGridSize,
} from '../grid-data';
import { GRID_CATALOG } from '../grid-catalog';
import TabulatorGrid from './TabulatorGrid.vue';
import VxeTableGrid from './VxeTableGrid.vue';
import ElementPlusGrid from './ElementPlusGrid.vue';
import ArcoDesignGrid from './ArcoDesignGrid.vue';
import AntDesignGrid from './AntDesignGrid.vue';
import TDesignGrid from './TDesignGrid.vue';
import NaiveUiGrid from './NaiveUiGrid.vue';
import LayuiVueGrid from './LayuiVueGrid.vue';
import TinyVueGrid from './TinyVueGrid.vue';
import PrimeVueGrid from './PrimeVueGrid.vue';
import QuasarGrid from './QuasarGrid.vue';

const emit = defineEmits(['select']);

const COMPONENT_MAP = {
    tabulator: TabulatorGrid,
    vxe: VxeTableGrid,
    elementplus: ElementPlusGrid,
    arco: ArcoDesignGrid,
    antd: AntDesignGrid,
    tdesign: TDesignGrid,
    naive: NaiveUiGrid,
    layui: LayuiVueGrid,
    tinyvue: TinyVueGrid,
    primevue: PrimeVueGrid,
    quasar: QuasarGrid,
};

const STORAGE_KEY = 'vue-table-bench-results-v1';
const memorySupported = typeof performance !== 'undefined' && 'memory' in performance;

const metricColumns = [
    { key: 'render', label: '渲染耗时', unit: 'ms' },
    { key: 'sort', label: '排序耗时', unit: 'ms' },
    { key: 'filter', label: '筛选耗时', unit: 'ms' },
    { key: 'switchTime', label: '切换耗时', unit: 'ms' },
    { key: 'memory', label: '内存增量', unit: 'MB' },
];

const rowsPerTest = ref(DEFAULT_ROW_COUNT);
const columnsPerTest = ref(DEFAULT_COLUMN_COUNT);
const results = ref([]);
const lastRun = ref(null);
const isRunning = ref(false);
const isCanceling = ref(false);
const progress = ref(0);
const stageComponent = shallowRef(null);
const stageKey = ref(0);
const stageHostRef = ref(null);
const currentTest = ref(null);
const sortKey = ref('render');
const sortDir = ref('asc');

let abortRun = false;

function createEmptyResults() {
    return GRID_CATALOG.map((item) => ({
        ...item,
        status: 'pending',
        render: null,
        sort: null,
        filter: null,
        switchTime: null,
        memory: null,
        note: '',
    }));
}

function loadSavedResults() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
        if (!saved || !Array.isArray(saved.results) || !saved.results.length) return false;
        results.value = saved.results;
        lastRun.value = saved.lastRun || null;
        if (saved.lastRun?.rows) rowsPerTest.value = saved.lastRun.rows;
        if (saved.lastRun?.columns) columnsPerTest.value = saved.lastRun.columns;
        return true;
    } catch {
        return false;
    }
}

function saveResults() {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
                results: results.value,
                lastRun: lastRun.value,
            })
        );
    } catch {
        // localStorage 不可用时忽略，不影响本次测试。
    }
}

function readHeap() {
    if (!memorySupported) return null;
    const value = performance.memory.usedJSHeapSize;
    return Number.isFinite(value) ? value : null;
}

function round(value, digits = 1) {
    if (value == null || !Number.isFinite(value)) return null;
    const factor = 10 ** digits;
    return Math.round(value * factor) / factor;
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function nextFrame() {
    return new Promise((resolve) => {
        let settled = false;
        let timer = null;
        const finish = () => {
            if (settled) return;
            settled = true;
            if (timer) clearTimeout(timer);
            resolve();
        };
        requestAnimationFrame(finish);
        timer = setTimeout(finish, 50);
    });
}

async function waitFrames(count = 1) {
    for (let i = 0; i < count; i++) await nextFrame();
}

function checkCanceled() {
    if (abortRun) throw new Error('__BENCH_CANCELED__');
}

function isVisible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
}

function dataRowSelector() {
    return [
        '.tabulator-row',
        '.vxe-body--row',
        '.el-table__body tbody tr',
        '.ant-table-tbody tr.ant-table-row',
        '.arco-table-tbody .arco-table-tr',
        '.t-table__body tr',
        '.n-data-table-tbody tr',
        '.layui-table-body tbody tr',
        '.tiny-grid-body tbody tr',
        '.tiny-grid__body tbody tr',
        '.p-datatable-tbody tr',
        '.q-table tbody tr',
        'tbody tr',
    ].join(', ');
}

function getDataRows(host) {
    if (!host) return [];
    const rows = [];
    const seen = new Set();
    for (const row of host.querySelectorAll(dataRowSelector())) {
        if (seen.has(row) || !isVisible(row)) continue;
        const text = (row.innerText || row.textContent || '').trim();
        if (text.length > 8) {
            seen.add(row);
            rows.push(row);
        }
    }
    return rows;
}

function getSignature(host) {
    const row = getDataRows(host)[0];
    if (!row) return '';
    return (row.innerText || row.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 180);
}

async function waitForReady(host, timeout = 25000) {
    const started = performance.now();
    while (performance.now() - started < timeout) {
        checkCanceled();
        if (getDataRows(host).length > 0) {
            await nextFrame();
            return;
        }
        await sleep(24);
    }
    throw new Error('渲染超时');
}

async function waitForChange(host, beforeSignature, beforeCount, timeout) {
    const started = performance.now();
    while (performance.now() - started < timeout) {
        checkCanceled();
        const rows = getDataRows(host);
        if (rows.length !== beforeCount) return true;
        if (rows.length > 0) {
            const signature = (rows[0].innerText || rows[0].textContent || '').replace(/\s+/g, ' ').trim().slice(0, 180);
            if (signature && signature !== beforeSignature) return true;
        }
        await sleep(16);
    }
    return false;
}

function findHeader(host, title) {
    const candidates = host.querySelectorAll('th, [role="columnheader"], .tabulator-col, .vxe-header--column');
    for (const el of candidates) {
        if (!isVisible(el)) continue;
        const text = (el.innerText || el.textContent || '').replace(/\s+/g, '');
        if (text.includes(title)) return el;
    }
    return null;
}

const sortSelectors = {
    tabulator: '.tabulator-col-title',
    vxe: '.vxe-sort--asc-btn',
    elementplus: '.caret-wrapper .sort-caret.ascending',
    arco: '.arco-table-sorter-icon',
    antd: '.ant-table-column-sorter-up',
    tdesign: '.t-table-sort-asc',
    naive: '.n-data-table-sorter',
    layui: '.layui-table-sort-asc',
    tinyvue: '.tiny-grid-sort__btn',
    primevue: '.p-datatable-sort-icon',
    quasar: '',
};

function clickElement(el) {
    if (!el) return false;
    if (typeof el.click === 'function') {
        el.click();
        return true;
    }
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
    return true;
}

async function measureSort(host, id) {
    const header = findHeader(host, '薪资');
    if (!header) return null;
    const beforeSignature = getSignature(host);
    const beforeCount = getDataRows(host).length;
    const started = performance.now();

    let firstTarget = null;
    const selector = sortSelectors[id];
    if (selector) {
        firstTarget = header.querySelector(selector);
        if (!isVisible(firstTarget)) firstTarget = null;
    }
    clickElement(firstTarget || header);
    let changed = await waitForChange(host, beforeSignature, beforeCount, 2200);

    if (!changed) {
        const fallbacks = [
            header,
            ...header.querySelectorAll(
                '.tabulator-col-title, .caret-wrapper, .vxe-cell--sort, .ant-table-column-sorters, .arco-table-sorter, .t-table__cell--sort-trigger, [class*="sort"]'
            ),
        ];
        for (const target of fallbacks.slice(0, 6)) {
            if (target === firstTarget || !isVisible(target)) continue;
            clickElement(target);
            changed = await waitForChange(host, beforeSignature, beforeCount, 1400);
            if (changed) break;
        }
    }

    if (!changed) return null;
    const elapsed = performance.now() - started;
    await nextFrame();
    return round(elapsed);
}

function findVisiblePanel(selectors, host) {
    for (const selector of selectors) {
        const nodes = [...host.ownerDocument.querySelectorAll(selector)].filter(isVisible);
        if (nodes.length) return nodes[nodes.length - 1];
    }
    return null;
}

async function waitForPanel(selectors, host, timeout = 1200) {
    const started = performance.now();
    while (performance.now() - started < timeout) {
        checkCanceled();
        const panel = findVisiblePanel(selectors, host);
        if (panel) return panel;
        await sleep(30);
    }
    return null;
}

function clickByExactText(root, text) {
    const nodes = [...root.querySelectorAll('button, [role="button"], label, li, span, div')];
    const matches = nodes
        .filter((el) => isVisible(el) && (el.innerText || '').trim() === text)
        .sort((a, b) => (a.innerText || '').length - (b.innerText || '').length);
    if (matches[0]) return clickElement(matches[0]);
    return false;
}

function clickCheckboxByText(root, text) {
    const labels = [...root.querySelectorAll('label, .n-checkbox, .vxe-table--filter-option')].filter(
        (el) => isVisible(el) && (el.innerText || '').trim() === text
    );
    if (labels[0]) return clickElement(labels[0]);
    const inputs = [...root.querySelectorAll('input[type="checkbox"]')].filter(
        (input) => input.value === text
    );
    if (inputs[0]) return clickElement(inputs[0].closest('label') || inputs[0]);
    return false;
}

async function openFilterPanel(header, triggerSelector, host, panelSelectors) {
    const trigger = header.querySelector(triggerSelector);
    if (!trigger) return null;
    clickElement(trigger);
    return waitForPanel(panelSelectors, host);
}

function closeOverlays() {
    try {
        document.activeElement?.blur?.();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    } catch {
        // 忽略关闭弹层时的异常。
    }
}

async function performFilter(host, id) {
    const header = findHeader(host, '姓名');
    if (!header) return false;

    if (id === 'tabulator') {
        const input = header.querySelector('.tabulator-header-filter input') || host.querySelector('.tabulator-header-filter input');
        if (!input) return false;
        input.value = '李洋';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
    }

    if (id === 'vxe') {
        const panel = await openFilterPanel(header, '.vxe-filter--btn', host, ['.vxe-table--filter-wrapper']);
        if (!panel) return false;
        if (!clickCheckboxByText(panel, '李洋')) return false;
        await sleep(110);
        clickByExactText(panel, '筛选');
        return true;
    }

    if (id === 'elementplus') {
        const panel = await openFilterPanel(header, '.el-table__column-filter-trigger', host, ['.el-table-filter']);
        if (!panel) return false;
        if (!clickCheckboxByText(panel, '李洋')) return false;
        await sleep(110);
        clickByExactText(panel, '筛选');
        return true;
    }

    if (id === 'arco') {
        const trigger = header.querySelector('.arco-table-filters');
        if (!trigger) return false;
        clickElement(trigger);
        let panel = null;
        const started = performance.now();
        while (performance.now() - started < 1500) {
            checkCanceled();
            const panels = [...host.ownerDocument.querySelectorAll('.arco-trigger-popup')]
                .filter(isVisible)
                .filter((node) => node.querySelector('input[value="李洋"]'));
            if (panels.length) {
                panel = panels[panels.length - 1];
                break;
            }
            await sleep(30);
        }
        if (!panel) return false;
        if (!clickCheckboxByText(panel, '李洋')) return false;
        await sleep(110);
        clickByExactText(panel, '确定');
        return true;
    }

    if (id === 'antd') {
        const panel = await openFilterPanel(header, '.ant-table-filter-trigger', host, ['.ant-dropdown-menu']);
        if (!panel) return false;
        const item = panel.querySelector('li[data-menu-id="李洋"]');
        const picked = item ? clickElement(item) : clickCheckboxByText(panel, '李洋');
        if (!picked) return false;
        await sleep(110);
        const confirm = [...document.querySelectorAll('button')].find(
            (btn) => isVisible(btn) && ['确定', '确认', 'OK'].includes((btn.innerText || '').trim())
        );
        if (confirm) clickElement(confirm);
        return true;
    }

    if (id === 'tdesign') {
        const panel = await openFilterPanel(header, '.t-table__filter-icon', host, ['.t-table__filter-pop']);
        if (!panel) return false;
        if (!clickCheckboxByText(panel, '李洋')) return false;
        await sleep(110);
        clickByExactText(panel, '确认');
        return true;
    }

    if (id === 'naive') {
        const panel = await openFilterPanel(header, '.n-data-table-filter', host, ['.n-data-table-filter-menu']);
        if (!panel) return false;
        if (!clickCheckboxByText(panel, '李洋')) return false;
        await sleep(110);
        clickByExactText(panel, '确认');
        return true;
    }

    return false;
}

async function measureFilter(host, id, filterSupport) {
    if (!filterSupport) return null;
    const beforeSignature = getSignature(host);
    const beforeCount = getDataRows(host).length;
    const started = performance.now();
    let triggered = false;
    try {
        triggered = await performFilter(host, id);
    } catch {
        triggered = false;
    }
    if (!triggered) {
        closeOverlays();
        return null;
    }
    const changed = await waitForChange(host, beforeSignature, beforeCount, 2600);
    if (!changed) {
        closeOverlays();
        return null;
    }
    const elapsed = performance.now() - started;
    await nextFrame();
    closeOverlays();
    return round(elapsed);
}

async function measureComponent(meta) {
    stageComponent.value = null;
    stageKey.value++;
    await nextTick();
    await waitFrames(1);
    checkCanceled();

    const memoryBefore = readHeap();
    const renderStarted = performance.now();
    stageComponent.value = COMPONENT_MAP[meta.id];
    stageKey.value++;
    await nextTick();
    const host = stageHostRef.value;
    if (!host) throw new Error('测试舞台未就绪');
    await waitForReady(host);
    await nextFrame();
    const render = round(performance.now() - renderStarted);
    const memoryAfter = readHeap();
    const memory = memoryBefore != null && memoryAfter != null
        ? round(Math.max(0, (memoryAfter - memoryBefore) / 1048576), 2)
        : null;

    currentTest.value = { ...currentTest.value, step: '排序' };
    const sort = await measureSort(host, meta.id);

    currentTest.value = { ...currentTest.value, step: '筛选' };
    const filter = await measureFilter(host, meta.id, meta.filterSupport);

    currentTest.value = { ...currentTest.value, step: '切换' };
    await nextTick();
    document.body.click();
    await waitFrames(1);
    checkCanceled();
    const switchStarted = performance.now();
    stageComponent.value = null;
    stageKey.value++;
    await nextTick();
    await nextFrame();
    checkCanceled();
    stageComponent.value = COMPONENT_MAP[meta.id];
    stageKey.value++;
    await nextTick();
    await waitForReady(stageHostRef.value);
    await nextFrame();
    const switchTime = round(performance.now() - switchStarted);

    stageComponent.value = null;
    stageKey.value++;
    await nextTick();
    await waitFrames(1);
    checkCanceled();

    return { render, sort, filter, switchTime, memory };
}

async function startBenchmark() {
    if (isRunning.value) return;
    abortRun = false;
    isCanceling.value = false;
    isRunning.value = true;
    progress.value = 0;
    results.value = createEmptyResults();
    const rows = rowsPerTest.value;
    const columns = columnsPerTest.value;
    const runStarted = performance.now();
    const total = results.value.length;
    let completed = 0;

    try {
        setGridSize(rows, columns);
        await nextTick();
        await waitFrames(1);

        for (let index = 0; index < total; index++) {
            checkCanceled();
            const meta = GRID_CATALOG[index];
            const result = results.value[index];
            result.status = 'running';
            currentTest.value = { index, total, id: meta.id, name: meta.name, step: '渲染' };
            progress.value = Math.round((index / total) * 100);

            try {
                const metrics = await measureComponent(meta);
                Object.assign(result, metrics, { status: 'done' });
                completed++;
            } catch (error) {
                if (error?.message === '__BENCH_CANCELED__') throw error;
                result.status = 'error';
                result.note = error?.message || '测试失败';
                stageComponent.value = null;
                stageKey.value++;
                await nextTick();
            }
            progress.value = Math.round(((index + 1) / total) * 100);
            await sleep(40);
        }

        lastRun.value = {
            rows,
            columns,
            total,
            duration: round(performance.now() - runStarted, 0),
            timestamp: Date.now(),
            partial: false,
        };
        saveResults();
    } catch (error) {
        if (error?.message === '__BENCH_CANCELED__') {
            lastRun.value = {
                rows,
                columns,
                total,
                duration: round(performance.now() - runStarted, 0),
                timestamp: Date.now(),
                partial: completed > 0,
            };
            results.value.forEach((item) => {
                if (item.status === 'running') item.status = 'pending';
            });
        } else {
            results.value.forEach((item) => {
                if (item.status === 'running') {
                    item.status = 'error';
                    item.note = error?.message || '测试失败';
                }
            });
        }
    } finally {
        stageComponent.value = null;
        stageKey.value++;
        await nextTick();
        setGridSize(DEFAULT_ROW_COUNT, DEFAULT_COLUMN_COUNT);
        isRunning.value = false;
        isCanceling.value = false;
        currentTest.value = null;
        progress.value = 0;
    }
}

function cancelBenchmark() {
    abortRun = true;
    isCanceling.value = true;
}

function openComponent(id) {
    if (isRunning.value) return;
    emit('select', id);
}

function setSort(key) {
    if (sortKey.value === key) {
        sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc';
    } else {
        sortKey.value = key;
        sortDir.value = 'asc';
    }
}

const sortedResults = computed(() => {
    const list = [...results.value];
    const key = sortKey.value;
    const direction = sortDir.value === 'asc' ? 1 : -1;
    list.sort((a, b) => {
        const av = a[key];
        const bv = b[key];
        const aValid = av != null && Number.isFinite(av);
        const bValid = bv != null && Number.isFinite(bv);
        if (aValid && bValid) return (av - bv) * direction;
        if (aValid) return -1;
        if (bValid) return 1;
        return 0;
    });
    return list;
});

const bestValues = computed(() => {
    const best = {};
    for (const column of metricColumns) {
        const values = results.value
            .filter((item) => item.status === 'done' && item[column.key] != null && Number.isFinite(item[column.key]))
            .map((item) => item[column.key]);
        best[column.key] = values.length ? Math.min(...values) : null;
    }
    return best;
});

const maxValues = computed(() => {
    const max = {};
    for (const column of metricColumns) {
        const values = results.value
            .filter((item) => item.status === 'done' && item[column.key] != null && Number.isFinite(item[column.key]))
            .map((item) => item[column.key]);
        max[column.key] = values.length ? Math.max(...values) : null;
    }
    return max;
});

const summaryCards = computed(() =>
    metricColumns.map((column) => {
        const best = results.value.find(
            (item) => item.status === 'done' && item[column.key] != null && item[column.key] === bestValues.value[column.key]
        );
        return {
            key: column.key,
            label: column.key === 'render' ? '最快渲染' : column.key === 'sort' ? '最快排序' : column.key === 'filter' ? '最快筛选' : column.key === 'switchTime' ? '最快切换' : '最低内存',
            value: best ? formatMetric(best[column.key], column.key) : '—',
            unit: column.unit,
            name: best ? best.name : column.key === 'filter' ? '暂无内置筛选数据' : '等待测试',
            color: best?.color,
        };
    })
);

const lastRunLabel = computed(() => {
    if (!lastRun.value?.timestamp) return '尚未运行';
    return new Date(lastRun.value.timestamp).toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    });
});

const configChanged = computed(() => {
    if (!lastRun.value) return false;
    return lastRun.value.rows !== rowsPerTest.value || lastRun.value.columns !== columnsPerTest.value;
});

function formatMetric(value, key) {
    if (value == null || !Number.isFinite(value)) return '—';
    if (key === 'memory') return value.toFixed(2);
    if (value >= 100) return value.toFixed(0);
    return value.toFixed(1);
}

function formatSeconds(value) {
    return (Number(value || 0) / 1000).toFixed(1);
}

function isBest(result, key) {
    if (result.status !== 'done' || result[key] == null) return false;
    const best = bestValues.value[key];
    return best != null && Math.abs(result[key] - best) < 1e-9;
}

function isRowBest(result) {
    return result.status === 'done' && metricColumns.some((column) => isBest(result, column.key));
}

function barWidth(result, key) {
    const max = maxValues.value[key] || 0;
    const value = result[key];
    if (!max || value == null) return '0%';
    return `${Math.max(8, Math.round((value / max) * 100))}%`;
}

function naReason(key, result) {
    if (key === 'memory' && !memorySupported) return '当前浏览器不支持 performance.memory';
    if (key === 'filter' && !result.filterSupport) return '该组件当前页面未启用行筛选';
    if (key === 'filter') return '未检测到筛选结果变化';
    return '本次未采集到有效数据';
}

onMounted(async () => {
    const loaded = loadSavedResults();
    if (!loaded) {
        await nextTick();
        startBenchmark();
    }
});

onBeforeUnmount(() => {
    abortRun = true;
    stageComponent.value = null;
    setGridSize(DEFAULT_ROW_COUNT, DEFAULT_COLUMN_COUNT);
});
</script>

<style scoped>
.home-page {
    position: relative;
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
    min-height: 0;
    padding: 12px 14px 12px;
    overflow: auto;
    box-sizing: border-box;
    text-align: left;
    scrollbar-width: thin;
    scrollbar-color: #d8d1e5 transparent;
}

.hero {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 2px 2px 0;
}

.hero-eyebrow {
    display: flex;
    align-items: center;
    gap: 6px;
    color: #8b7aa8;
    font-family: var(--mono);
    font-size: 9px;
    letter-spacing: 0.14em;
}

.eyebrow-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: linear-gradient(135deg, #c084fc, #7c5cff);
    box-shadow: 0 0 6px rgba(139, 92, 246, 0.55);
}

.hero h1 {
    margin: 2px 0 3px;
    color: #261b3a;
    font-size: 20px;
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: 0.01em;
}

.hero p {
    max-width: 760px;
    color: #81768f;
    font-size: 11px;
    line-height: 1.5;
}

.hero-side {
    display: flex;
    flex: 0 0 auto;
    gap: 8px;
}

.hero-stat {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 2px;
    min-width: 82px;
    padding: 6px 10px;
    border: 1px solid #ebe5f4;
    border-radius: 8px;
    background: linear-gradient(180deg, #ffffff 0%, #fbf9ff 100%);
    box-shadow: 0 5px 14px -12px rgba(55, 38, 95, 0.4);
}

.hero-stat span {
    color: #9a90aa;
    font-size: 9px;
    line-height: 1.2;
}

.hero-stat strong {
    color: #332348;
    font-size: 13px;
    font-weight: 650;
    line-height: 1.25;
    white-space: nowrap;
}

.card {
    border: 1px solid #ebe5f4;
    border-radius: 9px;
    background: #ffffff;
    box-shadow: 0 8px 20px -18px rgba(55, 38, 95, 0.35);
}

.control-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 18px;
    padding: 8px 10px;
}

.control-group {
    display: flex;
    align-items: center;
    gap: 7px;
}

.control-label {
    color: #746988;
    font-size: 10px;
    font-weight: 600;
    white-space: nowrap;
}

.segmented {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 2px;
    border: 1px solid #e7e0f2;
    border-radius: 7px;
    background: #f7f4fc;
}

.segmented button {
    position: relative;
    min-width: 46px;
    padding: 4px 7px;
    border: 0;
    border-radius: 5px;
    background: transparent;
    color: #756b83;
    font: inherit;
    font-size: 10px;
    line-height: 1.3;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
}

.segmented button:hover {
    color: #5b21b6;
}

.segmented button.active {
    background: #ffffff;
    color: #5b21b6;
    font-weight: 650;
    box-shadow: 0 2px 6px -3px rgba(91, 33, 182, 0.35), inset 0 0 0 1px rgba(139, 92, 246, 0.16);
}

.control-actions {
    display: flex;
    flex: 1 1 auto;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    min-width: 180px;
}

.config-hint {
    color: #b7791f;
    font-size: 9px;
    white-space: nowrap;
}

.run-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 6px 12px;
    border: 0;
    border-radius: 7px;
    background: linear-gradient(135deg, #8b5cf6 0%, #6d4aff 100%);
    color: #ffffff;
    font: inherit;
    font-size: 10px;
    font-weight: 650;
    line-height: 1.3;
    white-space: nowrap;
    cursor: pointer;
    box-shadow: 0 6px 14px -8px rgba(91, 33, 182, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.25);
    transition: transform 0.16s ease, box-shadow 0.16s ease;
}

.run-btn:hover {
    transform: translateY(-1px);
    box-shadow: 0 8px 16px -8px rgba(91, 33, 182, 0.7), inset 0 1px 0 rgba(255, 255, 255, 0.25);
}

.run-btn:active {
    transform: translateY(0) scale(0.985);
}

.run-icon {
    font-size: 8px;
}

.summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    gap: 8px;
}

.summary-card {
    min-width: 0;
    padding: 8px 10px;
    border: 1px solid #ebe5f4;
    border-radius: 8px;
    background: linear-gradient(180deg, #ffffff 0%, #fbf9ff 100%);
    box-shadow: 0 6px 16px -14px rgba(55, 38, 95, 0.4);
}

.summary-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
}

.summary-label {
    color: #8a7f9a;
    font-size: 9px;
    line-height: 1.2;
    white-space: nowrap;
}

.summary-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    opacity: 0.8;
}

.summary-value {
    margin-top: 2px;
    color: #2f2144;
    font-size: 17px;
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: -0.01em;
}

.summary-unit {
    margin-left: 2px;
    color: #9a90aa;
    font-size: 9px;
    font-weight: 500;
}

.summary-comp {
    margin-top: 1px;
    overflow: hidden;
    color: #9a90aa;
    font-size: 9px;
    line-height: 1.25;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.results-card {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 180px;
    overflow: hidden;
}

.results-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 9px 10px 8px;
    border-bottom: 1px solid #f0ebf7;
}

.results-head h2 {
    margin: 0;
    color: #2b213c;
    font-size: 12px;
    font-weight: 700;
    line-height: 1.35;
}

.results-head p {
    margin-top: 1px;
    color: #92879f;
    font-size: 9px;
    line-height: 1.4;
}

.partial-tag {
    margin-left: 5px;
    padding: 0 4px;
    border-radius: 999px;
    background: #fff4e6;
    color: #b45309;
    font-size: 8px;
}

.results-legend {
    display: flex;
    align-items: center;
    gap: 10px;
    color: #9a90aa;
    font-size: 9px;
    white-space: nowrap;
}

.legend-item {
    display: inline-flex;
    align-items: center;
    gap: 4px;
}

.legend-best {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #22a06b;
    box-shadow: 0 0 0 2px rgba(34, 160, 107, 0.14);
}

.table-scroll {
    flex: 1 1 auto;
    min-height: 0;
    overflow: auto;
    scrollbar-width: thin;
    scrollbar-color: #d8d1e5 transparent;
}

.result-table {
    width: 100%;
    min-width: 760px;
    border-collapse: collapse;
    table-layout: fixed;
    font-size: 10px;
}

.result-table th,
.result-table td {
    padding: 6px 9px;
    border-bottom: 1px solid #f2eef8;
    text-align: left;
    vertical-align: middle;
}

.result-table thead th {
    position: sticky;
    top: 0;
    z-index: 2;
    background: #fbf9fe;
    color: #7f748f;
    font-size: 9px;
    font-weight: 600;
    line-height: 1.3;
    white-space: nowrap;
}

.result-table tbody tr {
    transition: background-color 0.14s ease;
}

.result-table tbody tr:hover {
    background: #fcfaff;
}

.result-table tbody tr.is-best-row {
    background: linear-gradient(90deg, rgba(34, 160, 107, 0.045), transparent 70%);
}

.result-table tbody tr.is-error-row {
    background: #fff9f7;
}

.col-name {
    width: 150px;
}

.col-action {
    width: 54px;
    text-align: center !important;
}

.metric-th {
    width: 106px;
    cursor: pointer;
    user-select: none;
}

.metric-th:hover,
.metric-th.active {
    color: #5b21b6;
}

.sort-mark {
    margin-left: 3px;
    font-size: 9px;
    opacity: 0.75;
}

.cell-name {
    display: flex;
    align-items: center;
    gap: 7px;
}

.comp-dot {
    flex: 0 0 auto;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.9), 0 0 0 3px rgba(139, 92, 246, 0.08);
}

.comp-info {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 1px;
}

.comp-name {
    overflow: hidden;
    color: #34264a;
    font-size: 10px;
    font-weight: 600;
    line-height: 1.25;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.comp-version {
    color: #a39aae;
    font-family: var(--mono);
    font-size: 8px;
    line-height: 1.2;
}

.cell-metric {
    min-width: 0;
}

.metric-line {
    display: flex;
    align-items: baseline;
    gap: 2px;
    white-space: nowrap;
}

.metric-line strong {
    color: #3a2d4d;
    font-size: 11px;
    font-weight: 650;
    line-height: 1.2;
    font-variant-numeric: tabular-nums;
}

.metric-unit {
    color: #a29aad;
    font-size: 8px;
}

.best-tag {
    margin-left: 3px;
    padding: 0 4px;
    border-radius: 999px;
    background: #e9f7f0;
    color: #1b7a4e;
    font-size: 7.5px;
    font-weight: 600;
    line-height: 13px;
}

.cell-metric.best .metric-line strong {
    color: #177a4c;
}

.metric-bar {
    height: 3px;
    margin-top: 4px;
    overflow: hidden;
    border-radius: 999px;
    background: #f0edf6;
}

.metric-bar span {
    display: block;
    height: 100%;
    border-radius: inherit;
    opacity: 0.7;
    transition: width 0.3s ease;
}

.state-pending,
.state-na,
.state-error,
.state-running {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 9px;
    white-space: nowrap;
}

.state-pending,
.state-na {
    color: #b2a9be;
}

.state-error {
    color: #c2410c;
}

.state-running {
    color: #6d4aff;
}

.mini-spinner {
    display: inline-block;
    width: 8px;
    height: 8px;
    border: 1.5px solid rgba(109, 74, 255, 0.25);
    border-top-color: #6d4aff;
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
}

.view-btn {
    padding: 3px 7px;
    border: 1px solid #e4dcf2;
    border-radius: 5px;
    background: #ffffff;
    color: #67557f;
    font: inherit;
    font-size: 9px;
    line-height: 1.3;
    white-space: nowrap;
    cursor: pointer;
    transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;
}

.view-btn:hover {
    border-color: rgba(139, 92, 246, 0.4);
    background: #f7f2ff;
    color: #5b21b6;
}

.footnote {
    padding: 0 2px 1px;
    color: #a39aae;
    font-size: 9px;
    line-height: 1.55;
}

.stage-shell {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border-radius: inherit;
    background: #f6f4fb;
}

.stage-progress {
    position: absolute;
    top: 0;
    right: 0;
    left: 0;
    z-index: 3;
    height: 2px;
    background: rgba(139, 92, 246, 0.12);
}

.stage-progress span {
    display: block;
    height: 100%;
    border-radius: 0 999px 999px 0;
    background: linear-gradient(90deg, #8b5cf6, #6d4aff);
    transition: width 0.25s ease;
}

.stage-host {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    background: #ffffff;
}

.stage-host > :deep(*) {
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
}

.live-card {
    position: absolute;
    top: 12px;
    right: 12px;
    z-index: 4;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 9px;
    border: 1px solid rgba(139, 92, 246, 0.2);
    border-radius: 9px;
    background: rgba(255, 255, 255, 0.94);
    box-shadow: 0 10px 24px -10px rgba(55, 38, 95, 0.45);
    backdrop-filter: blur(8px);
}

.live-spinner {
    width: 12px;
    height: 12px;
    border: 2px solid rgba(109, 74, 255, 0.18);
    border-top-color: #6d4aff;
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
}

.live-text {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 100px;
}

.live-text strong {
    color: #332348;
    font-size: 10px;
    font-weight: 650;
    line-height: 1.2;
}

.live-text span {
    color: #8f849f;
    font-size: 9px;
    line-height: 1.2;
}

.stop-btn {
    padding: 4px 7px;
    border: 1px solid #f1d5c9;
    border-radius: 5px;
    background: #fff8f5;
    color: #b45309;
    font: inherit;
    font-size: 9px;
    line-height: 1.2;
    cursor: pointer;
}

.stop-btn:hover {
    background: #fff1ea;
}

@keyframes spin {
    to {
        transform: rotate(360deg);
    }
}

:global(:root.app-dark) .home-page {
    scrollbar-color: #414356 transparent;
}

:global(:root.app-dark) .hero h1 {
    color: #f1edf8;
}

:global(:root.app-dark) .hero p,
:global(:root.app-dark) .results-head p,
:global(:root.app-dark) .footnote {
    color: #9893aa;
}

:global(:root.app-dark) .card,
:global(:root.app-dark) .summary-card,
:global(:root.app-dark) .hero-stat {
    border-color: #343642;
    background: #1d1e29;
    box-shadow: 0 8px 20px -18px rgba(0, 0, 0, 0.8);
}

:global(:root.app-dark) .segmented {
    border-color: #343642;
    background: #151620;
}

:global(:root.app-dark) .segmented button.active {
    background: #292b3b;
    color: #d8c7ff;
}

:global(:root.app-dark) .summary-value,
:global(:root.app-dark) .hero-stat strong,
:global(:root.app-dark) .results-head h2,
:global(:root.app-dark) .comp-name,
:global(:root.app-dark) .metric-line strong {
    color: #f1edf8;
}

:global(:root.app-dark) .result-table thead th {
    background: #222431;
    color: #b4afc4;
}

:global(:root.app-dark) .result-table th,
:global(:root.app-dark) .result-table td {
    border-color: #2b2d3b;
}

:global(:root.app-dark) .result-table tbody tr:hover {
    background: #232533;
}

:global(:root.app-dark) .metric-bar {
    background: #2b2d3b;
}

:global(:root.app-dark) .view-btn {
    border-color: #3a3c4e;
    background: #222431;
    color: #cbc4dd;
}

:global(:root.app-dark) .live-card {
    border-color: #3a3c4e;
    background: rgba(29, 30, 41, 0.94);
    box-shadow: 0 10px 24px -10px rgba(0, 0, 0, 0.8);
}

:global(:root.app-dark) .live-text strong {
    color: #f1edf8;
}
</style>