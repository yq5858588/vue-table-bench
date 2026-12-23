<template>
    <div class="tdesign-page bench-frame">
        <div class="grid-toolbar">
            <div class="grid-tips">
                <strong>{{ employees.length }} 行 / {{ columnMeta.length }} 列</strong>
                <span>内置虚拟滚动，1000 行只渲染可视区域</span>
                <span>点击列头排序箭头 / 漏斗过滤</span>
                <span>右键列头：固定 / 分组</span>
                <span>分组后点 ▶ 展开 / ▼ 折叠</span>
            </div>
        </div>

        <div class="group-panel" :class="{ 'has-groups': groupFields.length > 0 }">
            <span class="group-panel-label">分组面板</span>
            <span v-if="groupFields.length === 0" class="group-panel-empty">
                右键列头，选择“通过该列分组”
            </span>
            <div v-else class="group-chips">
                <span v-for="field in groupFields" :key="field" class="group-chip">
                    {{ fieldTitles[field] }}
                    <button type="button" title="取消分组" @click="removeGroup(field)">×</button>
                </span>
                <button type="button" class="clear-groups" @click="clearGroups">清除分组</button>
            </div>
        </div>

        <div ref="tableWrapRef" class="table-wrap">
            <t-table
                :columns="columns"
                :data="pagedRows"
                :disable-data-page="true"
                :height="scrollHeight"
                :scroll="tableScroll"
                :rowspan-and-colspan="rowspanAndColspan"
                :foot-data="footData"
                row-key="id"
                size="small"
                bordered
                stripe
                @cell-click="onCellClick"
            />
        </div>

        <div class="pagination-bar">
            <t-pagination
                :current="currentPage"
                :page-size="pageSize"
                :total="totalRows"
                :page-size-options="[20, 50, 100, 200, 1000]"
                size="small"
                show-jumper
                show-page-size
                @current-change="onPageChange"
                @page-size-change="onPageSizeChange"
            />
        </div>

        <div
            v-if="contextMenu.visible"
            class="context-menu"
            :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
        >
            <button type="button" @click="menuGroup">通过该列分组</button>
            <button type="button" @click="menuClearGroups">取消所有分组</button>
            <button type="button" @click="menuFix">固定 / 取消固定</button>
        </div>
    </div>
</template>

<script setup>
import { computed, h, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { columnMeta, employees } from '../grid-data';

const tableWrapRef = ref(null);
const scrollHeight = ref(400);
const currentPage = ref(1);
const pageSize = ref(50);
const groupFields = ref([]);
const expandedGroups = ref(new Set());
const contextMenu = ref({ visible: false, x: 0, y: 0, field: '' });
// TDesign 内置虚拟滚动：只渲染视口内行，1000 行也能秒开；分组时存在合并单元格，退回普通渲染。
const tableScroll = computed(() =>
    groupFields.value.length ? undefined : { type: 'virtual', rowHeight: 42, bufferSize: 10, threshold: 20 }
);

const numberFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });
const fieldTitles = Object.fromEntries(columnMeta.map((meta) => [meta.field, meta.title]));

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

function formatGroupValue(value) {
    if (value instanceof Date) return formatDate(value);
    if (typeof value === 'boolean') return value ? '是' : '否';
    return String(value);
}

function valueFilters(field) {
    return [...new Set(employees.map((row) => formatGroupValue(row[field])))].map((value) => ({
        label: value,
        value,
    }));
}

const numericRanges = {};
columnMeta.filter((meta) => meta.type === 'number').forEach((meta) => {
    const values = employees.map((row) => Number(row[meta.field]));
    const min = Math.min(...values);
    const max = Math.max(...values);
    const step = Math.max(1, Math.ceil((max - min + 1) / 5));
    const ranges = [];

    for (let start = min; start <= max && ranges.length < 5; start += step) {
        const end = Math.min(start + step - 1, max);
        ranges.push({ text: `${start} - ${end}`, value: `${start}-${end}`, min: start, max: end });
    }
    numericRanges[meta.field] = ranges;
});

function numericFilters(field) {
    return numericRanges[field].map(({ text, value }) => ({ label: text, value }));
}

function yearFilters() {
    return [...new Set(employees.map((row) => String(row.hireDate.getFullYear())))].map((year) => ({
        label: `${year} 年`,
        value: year,
    }));
}

function makeFilterKind(meta) {
    if (meta.type === 'number') return 'number';
    if (meta.type === 'date') return 'year';
    return 'value';
}

function makeFilters(meta, kind) {
    if (kind === 'number') return numericFilters(meta.field);
    if (kind === 'year') return yearFilters();
    return valueFilters(meta.field);
}

function rangeText(field, value) {
    const number = Number(value);
    const range = numericRanges[field].find((item) => number >= item.min && number <= item.max);
    return range ? range.value : '';
}

const tableRows = employees.map((row) => {
    const next = { ...row, activeText: row.active ? '是' : '否', hireYear: String(row.hireDate.getFullYear()) };
    columnMeta.filter((meta) => meta.type === 'number').forEach((meta) => {
        next[`${meta.field}Range`] = rangeText(meta.field, row[meta.field]);
    });
    return next;
});

function compareValues(a, b) {
    if (a instanceof Date || b instanceof Date) return new Date(a) - new Date(b);
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return formatGroupValue(a).localeCompare(formatGroupValue(b), 'zh-CN');
}

function filterKey(meta) {
    if (meta.type === 'date') return 'hireYear';
    if (meta.type === 'boolean') return 'activeText';
    if (meta.type === 'number') return `${meta.field}Range`;
    return meta.field;
}

function renderCell(row, colIndex, meta) {
    if (row.__group) return '';
    const value = row[meta.field];
    if (meta.type === 'number') return formatNumber(value, meta);
    if (meta.type === 'date') return formatDate(value);
    if (meta.type === 'boolean') return value ? '是' : '否';
    return value;
}

// TDesign Vue Next 没有内置行号列，只能自定义一列；
// cell 回调自带 rowIndex（当前显示顺序的行索引），分组行用它承载合并后的汇总文本。
const rowNumberColumn = {
    colKey: '__rowNo',
    title: '行号',
    width: 64,
    fixed: 'left',
    align: 'right',
    meta: { field: '__rowNo' },
    cell: (h, { row, rowIndex }) => {
        if (row.__group) {
            const arrow = expandedGroups.value.has(row.__id) ? '▼' : '▶';
            return `${arrow} ${row.__label}  |  ${row.__count} 条  |  平均薪资 ¥${numberFormatter.format(row.__avg)}`;
        }
        return String((currentPage.value - 1) * pageSize.value + rowIndex + 1);
    },
};

const columns = ref([
    rowNumberColumn,
    ...columnMeta.map((meta) => {
        const kind = makeFilterKind(meta);
        return {
            colKey: filterKey(meta),
            width: meta.width,
            fixed: meta.fixed ? 'left' : undefined,
            sorter: (a, b) => compareValues(a[meta.field], b[meta.field]),
            filter: {
                type: 'multiple',
                list: makeFilters(meta, kind),
                showConfirmAndReset: true,
            },
            meta,
            kind,
            cell: (h, { row }) => renderCell(row, 0, meta),
            title: (h) => h('span', { onContextmenu: (event) => openContextMenu(event, meta.field) }, meta.title),
        };
    }),
]);

function groupPathId(path) {
    return path.map(({ field, key }) => `${field}:${key}`).join('/');
}

function buildGroupRows(data, fields, parents = []) {
    if (!fields.length) return parents.length ? data.map((row) => ({ ...row, __groupPath: parents })) : data;

    const field = fields[0];
    const groups = new Map();

    data.forEach((row) => {
        const key = formatGroupValue(row[field]);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(row);
    });

    const result = [];
    groups.forEach((rows, key) => {
        const groupPath = [...parents, { field, key }];
        const id = groupPathId(groupPath);
        const total = rows.reduce((sum, row) => sum + row.salary, 0);
        result.push({
            __group: true,
            id,
            __id: id,
            __label: `${fieldTitles[field]}：${key}`,
            __count: rows.length,
            __avg: Math.round(total / rows.length),
            __groupPath: parents,
        });
        result.push(...buildGroupRows(rows, fields.slice(1), groupPath));
    });

    return result;
}

function isVisiblePath(path) {
    return path.every((_segment, index) => expandedGroups.value.has(groupPathId(path.slice(0, index + 1))));
}

const groupedRows = computed(() =>
    buildGroupRows(tableRows, groupFields.value).filter((row) => isVisiblePath(row.__groupPath || []))
);
const totalRows = computed(() => groupedRows.value.length);
const pagedRows = computed(() => {
    const start = (currentPage.value - 1) * pageSize.value;
    return groupedRows.value.slice(start, start + pageSize.value);
});

function onPageChange(page) {
    currentPage.value = page;
}

function onPageSizeChange(size) {
    pageSize.value = size;
    currentPage.value = 1;
}

const totalSalary = employees.reduce((sum, row) => sum + row.salary, 0);
const averageSalary = Math.round(totalSalary / employees.length);
const averagePerformance = (
    employees.reduce((sum, row) => sum + row.performance, 0) / employees.length
).toFixed(1);

const footData = [
    {
        name: `共 ${numberFormatter.format(employees.length)} 条`,
        salaryRange: `平均 ¥${numberFormatter.format(averageSalary)} / 合计 ¥${numberFormatter.format(totalSalary)}`,
        performanceRange: `平均 ${averagePerformance}`,
    },
];

function rowspanAndColspan({ row, colIndex }) {
    if (!row.__group) return {};
    return { colspan: colIndex === 0 ? columns.value.length : 0, rowspan: colIndex === 0 ? 1 : 0 };
}

function onCellClick({ row, colIndex }) {
    if (row.__group && colIndex === 0) toggleGroup(row);
}

function addGroup(field) {
    if (!fieldTitles[field] || groupFields.value.includes(field)) return;
    groupFields.value.push(field);
    expandedGroups.value = new Set();
}

function removeGroup(field) {
    groupFields.value = groupFields.value.filter((item) => item !== field);
    expandedGroups.value = new Set();
}

function clearGroups() {
    groupFields.value = [];
    expandedGroups.value = new Set();
}

function toggleGroup(row) {
    if (!row.__group) return;
    const next = new Set(expandedGroups.value);
    if (next.has(row.__id)) next.delete(row.__id);
    else next.add(row.__id);
    expandedGroups.value = next;
}

function toggleFixed(field) {
    const col = columns.value.find((item) => item.meta.field === field);
    if (col) col.fixed = col.fixed === 'left' ? undefined : 'left';
}

function openContextMenu(event, field) {
    event.preventDefault();
    contextMenu.value = { visible: true, x: event.clientX, y: event.clientY, field };
}

function closeContextMenu() {
    contextMenu.value.visible = false;
}

function menuGroup() {
    addGroup(contextMenu.value.field);
    closeContextMenu();
}

function menuClearGroups() {
    clearGroups();
    closeContextMenu();
}

function menuFix() {
    toggleFixed(contextMenu.value.field);
    closeContextMenu();
}

async function updateScrollHeight() {
    await nextTick();
    const el = tableWrapRef.value;
    // 隐藏状态下 clientHeight 为 0，此时保留上一次的值，避免被错误重置成 200。
    if (el && el.clientHeight > 0) scrollHeight.value = Math.max(200, el.clientHeight);
}

let resizeObserver;

onMounted(() => {
    updateScrollHeight();
    resizeObserver = new ResizeObserver(updateScrollHeight);
    resizeObserver.observe(tableWrapRef.value);
    document.addEventListener('click', closeContextMenu);
});

onBeforeUnmount(() => {
    resizeObserver?.disconnect();
    document.removeEventListener('click', closeContextMenu);
});
</script>

<style scoped>
.tdesign-page {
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
    margin-bottom: 8px;
}

.grid-tips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 18px;
    font-size: 14px;
}

.grid-tips strong {
    font-weight: 600;
}

.group-panel {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    min-height: 30px;
    margin-bottom: 8px;
    padding: 3px 8px;
    border: 1px dashed #b8b8b8;
    font-size: 13px;
}

.group-panel.has-groups {
    border-style: solid;
}

.group-panel-label {
    margin-right: 12px;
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
    cursor: pointer;
}

.clear-groups {
    margin-left: 4px;
    text-decoration: underline;
}

.table-wrap {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
}

.pagination-bar {
    display: flex;
    flex: 0 0 auto;
    justify-content: flex-start;
    padding-top: 8px;
}

:deep(.t-table__th-cell-inner),
:deep(.t-table__th-cell-inner .t-table__cell--title),
:deep(.t-table__th-cell-inner .t-table__cell--title > div) {
    white-space: nowrap;
}

.context-menu {
    position: fixed;
    z-index: 3000;
    display: flex;
    flex-direction: column;
    min-width: 140px;
    padding: 4px;
    border: 1px solid #bcbcbc;
    background: #fff;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.18);
}

.context-menu button {
    padding: 5px 8px;
    border: 0;
    background: transparent;
    text-align: left;
    font-size: 12px;
    cursor: pointer;
}

.context-menu button:hover {
    background: #e8f0fb;
}
</style>
