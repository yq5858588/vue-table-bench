<template>
    <div class="tabulator-page bench-frame">
        <div class="grid-toolbar">
            <div class="grid-tips">
                <strong>{{ employees.length }} 行 / {{ columnMeta.length }} 列</strong>
                <span>列头点击排序</span>
                <span>列头输入框过滤</span>
                <span>拖动列头调整顺序</span>
                <span>点列头 📌 固定 / 取消固定</span>
            </div>
        </div>

        <div
            class="group-panel"
            :class="{ 'has-groups': groupFields.length > 0 }"
            @dragover.prevent
            @drop.prevent="onGroupDrop"
        >
            <span class="group-panel-label">分组面板</span>
            <span v-if="groupFields.length === 0" class="group-panel-empty">
                把列头右侧的 ▤ 拖到这里进行分组
            </span>
            <div v-else class="group-chips">
                <span v-for="field in groupFields" :key="field" class="group-chip">
                    {{ fieldTitles[field] }}
                    <button type="button" title="取消分组" @click="removeGroup(field)">×</button>
                </span>
                <button type="button" class="clear-groups" @click="clearGroups">清除分组</button>
            </div>
        </div>

        <div ref="tableEl" class="tabulator-table"></div>
    </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { TabulatorFull as Tabulator } from 'tabulator-tables';
import 'tabulator-tables/dist/css/tabulator.css';
import { columnMeta, employees } from '../grid-data';

const tableEl = ref(null);
const groupFields = ref([]);
const frozenFields = ref(columnMeta.filter((meta) => meta.fixed).map((meta) => meta.field));
const fieldTitles = Object.fromEntries(columnMeta.map((meta) => [meta.field, meta.title]));

let table;
let tableBuilt = false;
let resizeObserver;

const numberFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });

function formatNumber(value, meta) {
    if (value === null || typeof value === 'undefined' || value === '') return '';
    if (meta.format === 'currency') return `¥${numberFormatter.format(Number(value))}`;
    return numberFormatter.format(Number(value));
}

function formatDate(value) {
    if (!value) return '';
    const date = value instanceof Date ? value : new Date(value);
    const pad = (part) => String(part).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function getRowData(row) {
    return row && typeof row.getData === 'function' ? row.getData() : row;
}

function groupHeader(value, count, data) {
    const rows = (data || []).map(getRowData);
    const total = rows.reduce((sum, row) => sum + Number(row.salary || 0), 0);
    const average = rows.length ? Math.round(total / rows.length) : 0;

    return `<span class="group-title">${String(value)}</span>
        <span class="group-summary">共 ${count} 条 · 平均薪资 ¥${numberFormatter.format(average)}</span>`;
}

function buildColumn(meta) {
    const column = {
        title: meta.title,
        field: meta.field,
        width: meta.width,
        frozen: Boolean(meta.fixed),
        headerSort: true,
        resizable: true,
        headerFilter: 'input',
        headerFilterPlaceholder: '过滤…',
        headerFilterFunc: 'like',
        hozAlign: meta.align || 'left',
        vertAlign: 'middle',
    };

    if (meta.type === 'number') {
        column.sorter = 'number';
        column.formatter = (cell) => formatNumber(cell.getValue(), meta);
    }

    if (meta.type === 'date') {
        column.sorter = (a, b) => new Date(a) - new Date(b);
        column.formatter = (cell) => formatDate(cell.getValue());
        column.headerFilterFunc = (filterValue, cellValue) =>
            formatDate(cellValue).includes(String(filterValue));
    }

    if (meta.type === 'boolean') {
        column.formatter = (cell) => (cell.getValue() ? '是' : '否');
        column.headerFilter = 'select';
        column.headerFilterParams = {
            values: [
                { label: '全部', value: '' },
                { label: '是', value: 'true' },
                { label: '否', value: 'false' },
            ],
        };
        column.headerFilterFunc = (filterValue, cellValue) =>
            filterValue === '' || String(Boolean(cellValue)) === String(filterValue);
    }

    if (meta.field === 'name') {
        column.bottomCalc = 'count';
        column.bottomCalcFormatter = (cell) => `共 ${cell.getValue()} 条`;
    }

    if (meta.field === 'salary') {
        column.bottomCalc = 'avg';
        column.bottomCalcParams = { precision: 0 };
        column.bottomCalcFormatter = (cell) => `平均 ¥${numberFormatter.format(Number(cell.getValue()))}`;
    }

    if (meta.field === 'performance') {
        column.bottomCalc = 'avg';
        column.bottomCalcParams = { precision: 0 };
        column.bottomCalcFormatter = (cell) => `平均 ${cell.getValue()}`;
    }

    return column;
}

// 行号列：Tabulator 内置 rownum 格式化器，relativeToPage 让分页后的行号连续（第 2 页从 51 开始）。
const rowNumberColumn = {
    title: '行号',
    field: '__rowNo',
    width: 64,
    frozen: true,
    resizable: false,
    headerSort: false,
    headerFilter: false,
    hozAlign: 'right',
    vertAlign: 'middle',
    formatter: 'rownum',
    formatterParams: { relativeToPage: true },
};

const tabulatorColumns = [rowNumberColumn, ...columnMeta.map(buildColumn)];

function addGroup(field) {
    if (!fieldTitles[field] || groupFields.value.includes(field)) return;
    groupFields.value.push(field);
    table.setGroupBy([...groupFields.value]);
}

function removeGroup(field) {
    groupFields.value = groupFields.value.filter((item) => item !== field);
    table.setGroupBy(groupFields.value.length ? [...groupFields.value] : false);
}

function clearGroups() {
    groupFields.value = [];
    table.setGroupBy(false);
}

function onGroupDrop(event) {
    addGroup(event.dataTransfer.getData('text/plain'));
}

function toggleFrozen(field) {
    const column = table.getColumn(field);
    const isFrozen = Boolean(column.getDefinition().frozen);

    column.updateDefinition({ frozen: !isFrozen });
    frozenFields.value = isFrozen
        ? frozenFields.value.filter((item) => item !== field)
        : [...frozenFields.value, field];
}

function addHeaderHandles() {
    table.element.querySelectorAll('.tabulator-col[tabulator-field]').forEach((colEl) => {
        if (colEl.querySelector('.winforms-handles')) return;

        const field = colEl.getAttribute('tabulator-field');
        if (!fieldTitles[field]) return;
        const handles = document.createElement('span');
        handles.className = 'winforms-handles';

        const groupHandle = document.createElement('span');
        groupHandle.className = 'group-handle';
        groupHandle.textContent = '▤';
        groupHandle.title = '拖到分组面板';
        groupHandle.draggable = true;
        groupHandle.addEventListener('mousedown', (event) => event.stopPropagation());
        groupHandle.addEventListener('dragstart', (event) => {
            event.dataTransfer.setData('text/plain', field);
            event.dataTransfer.effectAllowed = 'copy';
        });

        const pinHandle = document.createElement('span');
        pinHandle.className = 'pin-handle';
        pinHandle.textContent = '📌';
        pinHandle.title = '固定 / 取消固定列';
        pinHandle.addEventListener('mousedown', (event) => event.stopPropagation());
        pinHandle.addEventListener('click', (event) => {
            event.stopPropagation();
            toggleFrozen(field);
        });

        handles.append(groupHandle, pinHandle);

        const titleEl = colEl.querySelector('.tabulator-col-title') || colEl;
        titleEl.appendChild(handles);
    });
}

function buildFooter() {
    const footer = document.createElement('div');
    const totalSalary = employees.reduce((sum, row) => sum + row.salary, 0);
    const averageSalary = Math.round(totalSalary / employees.length);

    footer.className = 'tabulator-footer-summary';
    footer.innerHTML = `
        <span>共 ${numberFormatter.format(employees.length)} 条（每页 50 条）</span>
        <span>薪资合计 ¥${numberFormatter.format(totalSalary)}</span>
        <span>平均薪资 ¥${numberFormatter.format(averageSalary)}</span>
    `;

    return footer;
}

const tabulatorLangs = {
    'zh-cn': {
        data: { loading: '加载中', error: '加载失败' },
        headerFilters: { default: '过滤…' },
        pagination: {
            page_size: '每页行数',
            page_title: '显示第',
            first: '首页',
            first_title: '首页',
            last: '末页',
            last_title: '末页',
            prev: '上一页',
            prev_title: '上一页',
            next: '下一页',
            next_title: '下一页',
            all: '全部',
            counter: { showing: '显示', of: '/', rows: '条', pages: '页' },
        },
    },
};

onMounted(() => {
    table = new Tabulator(tableEl.value, {
        data: employees,
        columns: tabulatorColumns,
        height: '100%',
        layout: 'fitData',
        renderVertical: 'basic',
        renderHorizontal: 'virtual',
        movableColumns: true,
        resizableColumns: true,
        columnHeaderSortMulti: true,
        placeholder: '暂无数据',
        locale: 'zh-cn',
        langs: tabulatorLangs,
        pagination: true,
        paginationMode: 'local',
        paginationSize: 50,
        paginationInitialPage: 1,
        paginationSizeSelector: [50, 100],
        paginationButtonCount: 5,
        paginationCounter: 'rows',
        groupBy: false,
        groupHeader,
        columnDefaults: {
            headerSort: true,
            resizable: true,
            headerFilter: 'input',
            headerFilterPlaceholder: '过滤…',
            headerFilterFunc: 'like',
        },
    });

    table.on('tableBuilt', () => {
        tableBuilt = true;
        addHeaderHandles();
        // 不能直接把 buildFooter() 作为 footerElement 传入：那会顶掉 Tabulator 自带的分页栏，
        // 导致永远停在第 1 页（每页 50 条）。这里在默认分页栏前面追加汇总条。
        const footer = tableEl.value?.querySelector('.tabulator-footer');
        if (footer && !footer.querySelector('.tabulator-footer-summary')) {
            footer.insertBefore(buildFooter(), footer.firstChild);
            // 插入汇总条后 footer 变高，需要重算表格高度，避免初始分页栏被裁切
            table.redraw(true);
        }
    });

    // keep-alive 重新激活时容器尺寸从 0 变为真实值，Tabulator 不会自动重算虚拟渲染，需要手动 redraw。
    let lastHeight = 0;
    resizeObserver = new ResizeObserver(() => {
        const height = tableEl.value?.clientHeight ?? 0;
        if (tableBuilt && height > 0 && lastHeight === 0) {
            table.redraw(true);
            addHeaderHandles();
        }
        lastHeight = height;
    });
    resizeObserver.observe(tableEl.value);
});

onBeforeUnmount(() => {
    resizeObserver?.disconnect();
    if (table) {
        table.destroy();
        table = null;
    }
});
</script>

<style scoped>
.tabulator-page {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
    padding: 12px 16px 16px;
    box-sizing: border-box;
    text-align: left;
}

.grid-toolbar {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
}

.grid-tips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 18px;
    font-size: 14px;
    color: var(--text);
}

.grid-tips strong {
    color: var(--text-h);
}

.group-panel {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    min-height: 30px;
    margin-bottom: 8px;
    padding: 3px 8px;
    border: 1px dashed #b8b8b8;
    background: linear-gradient(180deg, #fff 0%, #f2f2f2 100%);
    font-size: 13px;
}

.group-panel.has-groups {
    border-style: solid;
}

.group-panel-label {
    margin-right: 12px;
    color: #555;
    font-weight: 600;
}

.group-panel-empty {
    color: #999;
}

.group-chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
}

.group-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 1px 6px;
    border: 1px solid #b8c7d9;
    background: #e8f0fb;
    color: #244;
}

.group-chip button,
.clear-groups {
    border: 0;
    background: transparent;
    color: #466;
    cursor: pointer;
}

.clear-groups {
    margin-left: 4px;
    text-decoration: underline;
}

.tabulator-table {
    flex: 1 1 auto;
    min-height: 0;
    border: 1px solid #a8a8a8;
    background: #fff;
}
</style>

<style>
.tabulator-table .tabulator-header {
    background: #e8e8e8;
}

.tabulator-table .tabulator-col {
    background: linear-gradient(180deg, #fff 0%, #f4f4f4 45%, #e6e6e6 100%);
    border-right: 1px solid #bcbcbc;
    border-bottom: 1px solid #a8a8a8;
    color: #2f2f2f;
    font-weight: 600;
    text-shadow: 0 1px 0 rgba(255, 255, 255, 0.85);
}

.tabulator-table .tabulator-col-title {
    display: flex;
    align-items: center;
    gap: 4px;
    white-space: nowrap;
}

.winforms-handles {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin-left: auto;
    font-weight: 400;
    text-shadow: none;
}

.group-handle,
.pin-handle {
    cursor: grab;
    color: #666;
    font-size: 12px;
    line-height: 14px;
}

.pin-handle {
    cursor: pointer;
}

.tabulator-table .tabulator-row {
    min-height: 20px;
}

.tabulator-table .tabulator-cell {
    height: 20px;
    min-height: 20px;
    line-height: 18px;
    padding-top: 1px;
    padding-bottom: 1px;
    border-right: 1px solid #e6e6e6;
    font-size: 12px;
}

.tabulator-table .tabulator-row.tabulator-row-even {
    background: #fafafa;
}

.tabulator-table .tabulator-footer {
    background: linear-gradient(180deg, #fff 0%, #f0f0f0 100%);
    border-top: 1px solid #a8a8a8;
}

.tabulator-table .tabulator-footer-summary {
    display: flex;
    gap: 24px;
    padding: 4px 10px;
    font-size: 12px;
    color: #333;
}

.tabulator-table .tabulator-group-header {
    background: #eef3f8;
    border-bottom: 1px solid #c8d4e0;
    font-size: 12px;
}

.tabulator-table .group-title {
    margin-right: 12px;
    font-weight: 600;
}

.tabulator-table .group-summary {
    color: #567;
}
</style>
