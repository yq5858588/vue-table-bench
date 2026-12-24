<template>
    <div class="vxe-page bench-frame">
        <div class="grid-toolbar">
            <div class="grid-tips">
                <strong>{{ employees.length }} 行 / {{ columnMeta.length }} 列</strong>
                <span>内置分页，默认每页 50 条</span>
                <span>分页栏可切换每页条数</span>
                <span>点击列头排序 / 漏斗过滤</span>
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

        <div class="vxe-grid-wrap">
            <VxeGrid
                ref="gridRef"
                :columns="columns"
                :height="'100%'"
                :fit="false"
                :border="true"
                :stripe="true"
                size="mini"
                :show-footer="true"
                :footer-method="footerMethod"
                :column-config="columnConfig"
                :column-drag-config="columnDragConfig"
                :row-config="rowConfig"
                :cell-config="cellConfig"
                :header-cell-config="headerCellConfig"
                :sort-config="sortConfig"
                :filter-config="filterConfig"
                :aggregate-config="aggregateConfig"
                :scroll-x="scrollX"
                :scroll-y="scrollY"
                :pager-config="pagerConfig"
                :proxy-config="proxyConfig"
                @ready="onGridReady"
                @data-rendered="onGridDataRendered"
            />
        </div>
    </div>
</template>

<script setup>
import { computed, nextTick, onActivated, onBeforeUnmount, onMounted, ref } from 'vue';
import { columnMeta, employees } from '../grid-data';

const gridRef = ref(null);
const groupFields = ref([]);
const fieldTitles = Object.fromEntries(columnMeta.map((meta) => [meta.field, meta.title]));

const numberFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });

const columnConfig = { drag: true, resizable: true, useKey: true };
const columnDragConfig = { animation: false, showIcon: false, showGuidesStatus: false, showDragTip: false };
const rowConfig = { keyField: 'id' };
const cellConfig = { height: 20, padding: false };
const headerCellConfig = { height: 22, padding: false };
const sortConfig = { multiple: true };
// 每页仅 50 行、30 列，全量单元格约 1500 个：此规模下 VXE 虚拟滚动会在滚动过程中
// 持续做区间计算和单元格 diff，实测比浏览器原生滚动更卡。关闭虚拟滚动，交给原生合成器。
// 若未来改为不分页、单次渲染数千行，再重新评估开启 scrollX/scrollY。
const scrollX = { enabled: false };
const scrollY = { enabled: false };
const defaultFixed = columnMeta.length <= 10;

const pagerConfig = {
    enabled: true,
    pageSize: 50,
    pageSizes: [20, 50, 100, 200],
    layouts: ['PrevPage', 'JumpNumber', 'NextPage', 'Sizes', 'Total'],
    align: 'left',
    background: true,
};

const aggregateConfig = computed(() => {
    if (!groupFields.value.length) return null;

    return {
        groupFields: [...groupFields.value],
        mode: 'column',
        expandAll: false,
        showTotal: true,
        placement: 'left',
    };
});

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

function valueFilters(field) {
    return [...new Set(employees.map((row) => String(row[field])))].map((value) => ({
        label: value === 'true' ? '是' : value === 'false' ? '否' : value,
        value,
    }));
}

function numericFilters(field) {
    const values = employees.map((row) => Number(row[field]));
    const min = Math.min(...values);
    const max = Math.max(...values);
    const step = Math.max(1, Math.ceil((max - min + 1) / 5));
    const result = [];

    for (let start = min; start <= max && result.length < 5; start += step) {
        const end = Math.min(start + step - 1, max);
        result.push({ label: `${start} - ${end}`, value: `${start}-${end}` });
    }

    return result;
}

function yearFilters() {
    return [...new Set(employees.map((row) => String(row.hireDate.getFullYear())))].map((year) => ({
        label: `${year} 年`,
        value: year,
    }));
}

function buildColumn(meta) {
    const column = {
        field: meta.field,
        title: meta.title,
        width: meta.width,
        fixed: defaultFixed && meta.fixed ? 'left' : null,
        align: meta.align || 'left',
        sortable: true,
        filterMultiple: true,
        params: {},
    };

    if (meta.type === 'number') {
        column.filters = numericFilters(meta.field);
        column.params.numeric = true;
        column.formatter = ({ cellValue }) => formatNumber(cellValue, meta);
    } else if (meta.type === 'date') {
        column.filters = yearFilters();
        column.params.year = true;
        column.formatter = ({ cellValue }) => formatDate(cellValue);
    } else if (meta.type === 'boolean') {
        column.filters = valueFilters(meta.field);
    } else {
        column.filters = valueFilters(meta.field);
    }

    return column;
}

// 行号列：VXE 的 type: 'seq'，Grid 在分页时会自动把 seqConfig.startIndex 设为 (当前页-1)*每页条数，
// 所以第 2 页从 51 开始，最后一页最后一行即总条数。
const rowNumberColumn = {
    type: 'seq',
    field: '__seq',
    title: '行号',
    width: 64,
    fixed: defaultFixed ? 'left' : null,
    align: 'right',
    sortable: false,
};

const columns = [rowNumberColumn, ...columnMeta.map(buildColumn)];

function matchesFilter(values, cellValue, column) {
    if (!values || !values.length) return true;

    if (column && column.params && column.params.numeric) {
        return values.some((value) => {
            const [min, max] = String(value).split('-').map(Number);
            const number = Number(cellValue);
            return number >= min && number <= max;
        });
    }

    if (column && column.params && column.params.year) {
        return values.some((value) => formatDate(cellValue).startsWith(String(value)));
    }

    return values.some((value) => String(value) === String(cellValue));
}

function applyFilters(data, filters) {
    if (!filters || !filters.length) return data;

    return data.filter((row) =>
        filters.every((item) => matchesFilter(item.values, row[item.field], item.column))
    );
}

function compareValues(a, b) {
    if (a instanceof Date || b instanceof Date) return new Date(a) - new Date(b);
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return String(a).localeCompare(String(b), 'zh-CN');
}

function applySorts(data, sorts) {
    if (!sorts || !sorts.length) return data;

    const result = data.slice();
    sorts.slice().reverse().forEach((item) => {
        if (!item.order || item.order === 'null') return;
        result.sort((a, b) => {
            const compared = compareValues(a[item.field], b[item.field]);
            return item.order === 'asc' ? compared : -compared;
        });
    });
    return result;
}

const filterConfig = {
    multiple: true,
    showIcon: true,
};

const proxyConfig = {
    enabled: true,
    autoLoad: true,
    seq: true,
    sort: true,
    filter: true,
    showLoading: false,
    showResponseMsg: false,
    response: { result: 'result', total: 'total' },
    ajax: {
        query({ page, sorts, filters }) {
            const filtered = applyFilters(employees, filters);
            const sorted = applySorts(filtered, sorts);
            const start = (page.currentPage - 1) * page.pageSize;

            return Promise.resolve({
                result: sorted.slice(start, start + page.pageSize),
                total: sorted.length,
            });
        },
    },
};

const totalSalary = employees.reduce((sum, row) => sum + row.salary, 0);
const averageSalary = Math.round(totalSalary / employees.length);
const averagePerformance = (
    employees.reduce((sum, row) => sum + row.performance, 0) / employees.length
).toFixed(1);

function footerMethod({ columns: footerColumns }) {
    return [
        footerColumns.map((column) => {
            if (column.field === 'name') return `共 ${numberFormatter.format(employees.length)} 条`;
            if (column.field === 'salary') {
                return `平均 ¥${numberFormatter.format(averageSalary)} / 合计 ¥${numberFormatter.format(totalSalary)}`;
            }
            if (column.field === 'performance') return `平均 ${averagePerformance}`;
            return '';
        }),
    ];
}

function addGroup(field) {
    if (!fieldTitles[field] || groupFields.value.includes(field)) return;
    groupFields.value.push(field);
    nextTick(() => gridRef.value.setRowGroups([...groupFields.value]));
}

function removeGroup(field) {
    groupFields.value = groupFields.value.filter((item) => item !== field);
    nextTick(() => gridRef.value.setRowGroups([...groupFields.value]));
}

function clearGroups() {
    groupFields.value = [];
    nextTick(() => gridRef.value.setRowGroups([]));
}

function onGroupDrop(event) {
    addGroup(event.dataTransfer.getData('text/plain'));
}

function toggleFrozen(field) {
    const grid = gridRef.value;
    if (!grid) return;
    const column = grid.getColumns?.().find((item) => item.field === field);
    if (!column) return;
    grid.setColumnFixed?.(field, column.fixed ? null : 'left');
}

function addHeaderHandles() {
    const grid = gridRef.value;
    if (!grid || !grid.$el) return;

    const columnsById = grid.getColumns();

    grid.$el.querySelectorAll('.vxe-header--column[colid]').forEach((th) => {
        if (th.querySelector('.vxe-handles')) return;

        const column = columnsById.find((item) => item.id === th.getAttribute('colid'));
        if (!column || !column.field || !fieldTitles[column.field]) return;

        const field = column.field;
        const cell = th.querySelector('.vxe-cell') || th;
        const handles = document.createElement('span');
        handles.className = 'vxe-handles';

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
        cell.appendChild(handles);
    });
}

let handleTimer = null;

function scheduleHeaderHandles(delay = 30) {
    window.clearTimeout(handleTimer);
    handleTimer = window.setTimeout(addHeaderHandles, delay);
}

function onGridReady() {
    scheduleHeaderHandles(30);
}

function onGridDataRendered() {
    scheduleHeaderHandles(30);
}

onMounted(() => {
    nextTick(() => scheduleHeaderHandles(30));
});

// keep-alive 重新激活后做轻量高度重算，避免强制重算全部列宽造成卡顿。
onActivated(() => {
    gridRef.value?.recalculate?.();
    nextTick(() => scheduleHeaderHandles(30));
});

onBeforeUnmount(() => {
    window.clearTimeout(handleTimer);
});
</script>

<style scoped>
.vxe-page {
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

.vxe-grid-wrap {
    flex: 1 1 auto;
    min-height: 0;
    border: 1px solid #a8a8a8;
    background: #fff;
}
</style>

<style>
.vxe-grid-wrap .vxe-header--column {
    background: linear-gradient(180deg, #fff 0%, #f4f4f4 45%, #e6e6e6 100%);
    border-right: 1px solid #bcbcbc;
    border-bottom: 1px solid #a8a8a8;
    color: #2f2f2f;
    font-weight: 600;
    text-shadow: 0 1px 0 rgba(255, 255, 255, 0.85);
}

.vxe-grid-wrap .vxe-cell {
    font-size: 12px;
}

.vxe-grid-wrap .vxe-header--column .vxe-cell {
    white-space: nowrap;
}

.vxe-handles {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin-left: auto;
    font-weight: 400;
    text-shadow: none;
}

.group-handle,
.pin-handle {
    color: #666;
    font-size: 12px;
    line-height: 14px;
}

.group-handle {
    cursor: grab;
}

.pin-handle {
    cursor: pointer;
}

.vxe-grid-wrap .vxe-grid--pager {
    background: linear-gradient(180deg, #fff 0%, #f0f0f0 100%);
    border-top: 1px solid #a8a8a8;
}

.vxe-grid-wrap .vxe-footer--column {
    background: linear-gradient(180deg, #fff 0%, #f0f0f0 100%);
    border-top: 1px solid #a8a8a8;
    font-size: 12px;
}
</style>
