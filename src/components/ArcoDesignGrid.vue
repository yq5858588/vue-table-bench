<template>
    <div class="arco-page bench-frame">
        <div class="grid-toolbar">
            <div class="grid-tips">
                <strong>{{ employees.length }} 行 / {{ columnMeta.length }} 列</strong>
                <span>独立分页，默认每页 50 条（可切换 1000 条压测）</span>
                <span>分页栏可切换每页条数</span>
                <span>点击列头排序箭头 / 漏斗过滤</span>
                <span>右键单元格：排序 / 分组 / 固定</span>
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
            <a-table
                :columns="columns"
                :data="pagedRows"
                :pagination="false"
                :scroll="{ x: totalColumnWidth, y: scrollHeight }"
                :virtual-list-props="virtualListProps"
                :span-method="groupFields.length ? spanMethod : undefined"
                :summary="summaryMethod"
                row-key="id"
                size="mini"
                bordered
                @cell-click="onCellClick"
                @cell-contextmenu="onCellContextMenu"
                @sorter-change="onSorterChange"
            />

            <div class="pagination-bar">
                <a-pagination
                    v-model:current="currentPage"
                    v-model:page-size="pageSize"
                    :total="totalRows"
                    :page-size-options="[20, 50, 100, 200, 1000]"
                    size="mini"
                    show-total
                    show-jumper
                    show-page-size
                />
            </div>
        </div>

        <div
            v-if="contextMenu.visible"
            class="context-menu"
            :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
        >
            <button type="button" @click="menuSort('ascending')">升序</button>
            <button type="button" @click="menuSort('descending')">降序</button>
            <button type="button" @click="menuSort(null)">不排序</button>
            <button type="button" @click="menuGroup">通过该列分组</button>
            <button type="button" @click="menuClearGroups">取消所有分组</button>
            <button type="button" @click="menuFix">固定 / 取消固定</button>
        </div>
    </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
// Arco 和 Ant Design Vue 都全局注册 a-table / a-pagination，main.js 里 Antd 注册在后会把
// Arco 的同名组件覆盖掉，导致这里实际渲染的是 Antd 表格（且不认 data 属性）→ No data。
// 局部导入优先级高于全局注册，显式绑定到 Arco 自己的组件。
import { Pagination as APagination, Table as ATable } from '@arco-design/web-vue';
import { columnMeta, employees } from '../grid-data';

const tableWrapRef = ref(null);
const currentPage = ref(1);
const pageSize = ref(50);
const scrollHeight = ref(400);
const groupFields = ref([]);
const expandedGroups = ref(new Set());
const sortState = ref({ field: '', order: '' });
const contextMenu = ref({ visible: false, x: 0, y: 0, field: '' });

const numberFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });
const fieldTitles = Object.fromEntries(columnMeta.map((meta) => [meta.field, meta.title]));
const fieldByKey = Object.fromEntries(columnMeta.map((meta) => [filterKey(meta), meta.field]));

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
        text: value,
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
    return numericRanges[field].map(({ text, value }) => ({ text, value }));
}

function yearFilters() {
    return [...new Set(employees.map((row) => String(row.hireDate.getFullYear())))].map((year) => ({
        text: `${year} 年`,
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

function filterKey(meta) {
    if (meta.type === 'date') return 'hireYear';
    if (meta.type === 'boolean') return 'activeText';
    if (meta.type === 'number') return `${meta.field}Range`;
    return meta.field;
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

function renderCell(record, column, meta) {
    // Arco 会把列的 render 也套用到表尾合计行上，合计值是按 dataIndex 存的，
    // 直接返回原始文本，否则会被当成数字/布尔格式化掉（薪资变空、在职变“否”）。
    if (record.__summary) return record[column.dataIndex] ?? '';
    if (record.__group) return '';
    const value = record[meta.field];
    if (meta.type === 'number') return formatNumber(value, meta);
    if (meta.type === 'date') return formatDate(value);
    if (meta.type === 'boolean') return value ? '是' : '否';
    return value;
}

function renderRowNumber(record) {
    if (record.__summary) return '';
    if (record.__group) {
        const arrow = expandedGroups.value.has(record.__id) ? '▼' : '▶';
        return `${arrow} ${record.__label}  |  ${record.__count} 条  |  平均薪资 ¥${numberFormatter.format(record.__avg)}`;
    }
    return record.__rowNo ?? '';
}

// Arco 2.59 虽声明了 rowNumber prop 但源码里并未实现，只能自定义一列：
// 分页时由 pagedRows 注入 __rowNo（跨页连续），固定在最左侧，分组行用它展示汇总文本。
const rowNumberColumn = {
    dataIndex: '__rowNo',
    title: '行号',
    width: 64,
    align: 'right',
    fixed: 'left',
    meta: { field: '__rowNo' },
    render: ({ record }) => renderRowNumber(record),
};

const columns = ref([
    rowNumberColumn,
    ...columnMeta.map((meta) => {
        const kind = makeFilterKind(meta);
        const key = filterKey(meta);
        const col = {
            dataIndex: key,
            title: meta.title,
            width: meta.width,
            fixed: meta.fixed ? 'left' : undefined,
            sortable: {
                sortDirections: ['ascend', 'descend'],
                sorter: (a, b) => compareValues(a[meta.field], b[meta.field]),
                sortOrder: '',
            },
            filterable: {
                filters: makeFilters(meta, kind),
                filter: (values, record) => values.some((value) => String(record[key]) === String(value)),
                multiple: true,
            },
            meta,
            kind,
        };
        col.render = ({ record, column }) => renderCell(record, column, meta);
        return col;
    }),
]);

const totalColumnWidth = computed(() => columns.value.reduce((sum, col) => sum + (col.width || 100), 0));

// 关闭 Arco 虚拟列表：实测开启后滚到底部只渲染到 997 行（最后 3 行渲染不出来），
// 导致永远看不到第 1000 行；关闭后 1000 行全部渲染，与 Element Plus / Antd 一致。
const virtualListProps = computed(() => undefined);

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

// sortable.sortOrder 是受控写法，Arco 不会自己排序，必须由应用侧落实排序结果。
const sortedRows = computed(() => {
    const { field, order } = sortState.value;
    if (!field || !order) return tableRows;

    const result = tableRows.slice();
    result.sort((a, b) => {
        const compared = compareValues(a[field], b[field]);
        return order === 'ascend' ? compared : -compared;
    });
    return result;
});

const groupedRows = computed(() =>
    buildGroupRows(sortedRows.value, groupFields.value).filter((row) => isVisiblePath(row.__groupPath || []))
);
const totalRows = computed(() => groupedRows.value.length);
const pagedRows = computed(() => {
    const start = (currentPage.value - 1) * pageSize.value;
    return groupedRows.value.slice(start, start + pageSize.value).map((row, index) => ({
        ...row,
        __rowNo: start + index + 1,
    }));
});

const totalSalary = employees.reduce((sum, row) => sum + row.salary, 0);
const averageSalary = Math.round(totalSalary / employees.length);
const averagePerformance = (
    employees.reduce((sum, row) => sum + row.performance, 0) / employees.length
).toFixed(1);

function summaryMethod({ columns: summaryColumns }) {
    const row = { __summary: true };
    summaryColumns.forEach((col) => {
        if (col.dataIndex === 'name') row[col.dataIndex] = `共 ${numberFormatter.format(employees.length)} 条`;
        if (col.dataIndex === 'salaryRange') {
            row[col.dataIndex] = `平均 ¥${numberFormatter.format(averageSalary)} / 合计 ¥${numberFormatter.format(totalSalary)}`;
        }
        if (col.dataIndex === 'performanceRange') row[col.dataIndex] = `平均 ${averagePerformance}`;
    });
    return [row];
}

function spanMethod({ record, columnIndex }) {
    if (!record.__group) return;
    return { rowspan: 1, colspan: columnIndex === 0 ? columns.value.length : 0 };
}

function onCellClick(record, column) {
    if (record.__group && column.dataIndex === columns.value[0]?.dataIndex) toggleGroup(record);
}

function onCellContextMenu(record, column, event) {
    event.preventDefault();
    if (!column?.dataIndex || column.dataIndex === '__rowNo') return;
    const field = fieldByKey[column.dataIndex] || column.dataIndex;
    contextMenu.value = { visible: true, x: event.clientX, y: event.clientY, field };
}

function addGroup(field) {
    if (!fieldTitles[field] || groupFields.value.includes(field)) return;
    groupFields.value.push(field);
    expandedGroups.value = new Set();
    currentPage.value = 1;
}

function removeGroup(field) {
    groupFields.value = groupFields.value.filter((item) => item !== field);
    expandedGroups.value = new Set();
    currentPage.value = 1;
}

function clearGroups() {
    groupFields.value = [];
    expandedGroups.value = new Set();
    currentPage.value = 1;
}

function toggleGroup(row) {
    if (!row.__group) return;
    const next = new Set(expandedGroups.value);
    if (next.has(row.__id)) next.delete(row.__id);
    else next.add(row.__id);
    expandedGroups.value = next;
    currentPage.value = 1;
}

function toggleFixed(field) {
    const col = columns.value.find((item) => item.meta.field === field);
    if (col) col.fixed = col.fixed === 'left' ? undefined : 'left';
}

function closeContextMenu() {
    contextMenu.value.visible = false;
}

function menuSort(order) {
    const direction = order === 'ascending' ? 'ascend' : order === 'descending' ? 'descend' : '';
    columns.value.forEach((col) => {
        if (!col.sortable) return;
        col.sortable.sortOrder = col.meta.field === contextMenu.value.field ? direction : '';
    });
    const target = columns.value.find((col) => col.meta.field === contextMenu.value.field);
    sortState.value =
        direction && target ? { field: target.meta.field, order: direction } : { field: '', order: '' };
    currentPage.value = 1;
    closeContextMenu();
}

// 点击列头排序箭头：同步受控的 sortOrder 与应用侧排序状态。
// 注意 dataIndex 可能是派生字段（如 salaryRange），必须映射回真实字段再排序。
function onSorterChange(dataIndex, direction) {
    columns.value.forEach((col) => {
        if (!col.sortable) return;
        col.sortable.sortOrder = col.dataIndex === dataIndex ? direction : '';
    });
    const field = dataIndex ? (fieldByKey[dataIndex] || dataIndex) : '';
    sortState.value = direction && field ? { field, order: direction } : { field: '', order: '' };
    currentPage.value = 1;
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
    if (!el || el.clientHeight <= 0) return;
    const headerHeight = el.querySelector('.arco-table-header')?.offsetHeight || 0;
    const footerHeight = el.querySelector('.arco-table-tfoot')?.offsetHeight || 0;
    const paginationHeight = el.querySelector('.pagination-bar')?.offsetHeight || 0;
    scrollHeight.value = Math.max(200, el.clientHeight - headerHeight - footerHeight - paginationHeight - 8);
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
.arco-page {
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
}

.pagination-bar {
    display: flex;
    flex: 0 0 auto;
    justify-content: flex-end;
    padding-top: 8px;
}

:deep(.arco-table-th-item-title) {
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
