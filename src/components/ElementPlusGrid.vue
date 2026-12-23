<template>
    <div class="element-page bench-frame">
        <div class="grid-toolbar">
            <div class="grid-tips">
                <strong>{{ employees.length }} 行 / {{ columnMeta.length }} 列</strong>
                <span>内置分页，默认每页 50 条（可切换 1000 条压测）</span>
                <span>分页栏可切换每页条数</span>
                <span>点击列头排序箭头 / 漏斗过滤</span>
                <span>右键列头：排序 / 分组 / 固定</span>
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

        <div class="table-wrap">
            <el-table
                ref="tableRef"
                :data="pagedRows"
                :height="'100%'"
                border
                stripe
                size="small"
                row-key="id"
                show-summary
                :summary-method="summaryMethod"
                :span-method="spanMethod"
                :row-class-name="rowClassName"
                :default-sort="{ prop: '', order: '' }"
                @sort-change="onSortChange"
                @filter-change="onFilterChange"
                @header-contextmenu="onHeaderContextMenu"
                @cell-click="onCellClick"
            >
                <el-table-column
                    type="index"
                    label="行号"
                    column-key="__rowNo"
                    width="64"
                    fixed="left"
                    align="right"
                    :index="rowNumberIndex"
                />
                <el-table-column
                    v-for="col in columns"
                    :key="col.field"
                    :prop="col.field"
                    :label="col.title"
                    :column-key="col.field"
                    :width="col.width"
                    :fixed="col.fixed ? 'left' : false"
                    sortable="custom"
                    :filters="col.filters"
                    :filter-multiple="true"
                    :filter-method="keepAll"
                    :formatter="col.formatter"
                />
            </el-table>

            <div class="pagination-bar">
                <el-pagination
                    v-model:current-page="currentPage"
                    v-model:page-size="pageSize"
                    :page-sizes="[20, 50, 100, 200, 1000]"
                    layout="sizes, prev, pager, next, jumper, total"
                    :total="totalRows"
                    background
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
import { computed, onActivated, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { columnMeta, employees } from '../grid-data';

const tableRef = ref(null);
const currentPage = ref(1);
const pageSize = ref(50);
const groupFields = ref([]);
const expandedGroups = ref(new Set());
const sortState = ref({ prop: '', order: '' });
const filterState = ref({});
const contextMenu = ref({ visible: false, x: 0, y: 0, field: '' });

const numberFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });
const fieldTitles = Object.fromEntries(columnMeta.map((meta) => [meta.field, meta.title]));
const metaByField = Object.fromEntries(columnMeta.map((meta) => [meta.field, meta]));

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

function numericFilters(field) {
    const values = employees.map((row) => Number(row[field]));
    const min = Math.min(...values);
    const max = Math.max(...values);
    const step = Math.max(1, Math.ceil((max - min + 1) / 5));
    const result = [];

    for (let start = min; start <= max && result.length < 5; start += step) {
        const end = Math.min(start + step - 1, max);
        result.push({ text: `${start} - ${end}`, value: `${start}-${end}` });
    }

    return result;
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

function makeFormatter(col) {
    const meta = col.meta;
    return (row, _column, value) => {
        if (row.__group) return '';
        if (meta.type === 'number') return formatNumber(value, meta);
        if (meta.type === 'date') return formatDate(value);
        if (meta.type === 'boolean') return value ? '是' : '否';
        return value;
    };
}

// Element Plus 内置 type="index" 显示行号，:index 回调负责跨页连续；分组行返回汇总文本。
function rowNumberIndex(index) {
    const row = pagedRows.value[index];
    if (row?.__group) {
        const arrow = expandedGroups.value.has(row.__id) ? '▼' : '▶';
        return `${arrow} ${row.__label}  |  ${row.__count} 条  |  平均薪资 ¥${numberFormatter.format(row.__avg)}`;
    }
    return (currentPage.value - 1) * pageSize.value + index + 1;
}

const columns = ref(
    columnMeta.map((meta) => {
        const kind = makeFilterKind(meta);
        const col = {
            field: meta.field,
            title: meta.title,
            width: meta.width,
            fixed: Boolean(meta.fixed),
            meta,
            kind,
            filters: kind === 'number' ? numericFilters(meta.field) : kind === 'year' ? yearFilters() : valueFilters(meta.field),
        };
        col.formatter = makeFormatter(col);
        return col;
    })
);

function keepAll() {
    return true;
}

function matchesFilter(values, cellValue, kind) {
    if (!values || !values.length) return true;

    if (kind === 'number') {
        return values.some((value) => {
            const [min, max] = String(value).split('-').map(Number);
            const number = Number(cellValue);
            return number >= min && number <= max;
        });
    }

    if (kind === 'year') {
        return values.some((value) => formatDate(cellValue).startsWith(String(value)));
    }

    return values.some((value) => String(value) === formatGroupValue(cellValue));
}

const filteredRows = computed(() => {
    const active = Object.entries(filterState.value).filter(([, values]) => values && values.length);
    if (!active.length) return employees;

    return employees.filter((row) =>
        active.every(([field, values]) => matchesFilter(values, row[field], metaByField[field]?.type === 'number' ? 'number' : metaByField[field]?.type === 'date' ? 'year' : 'value'))
    );
});

function compareValues(a, b) {
    if (a instanceof Date || b instanceof Date) return new Date(a) - new Date(b);
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return formatGroupValue(a).localeCompare(formatGroupValue(b), 'zh-CN');
}

const sortedRows = computed(() => {
    const { prop, order } = sortState.value;
    if (!prop || !order) return filteredRows.value;

    const result = filteredRows.value.slice();
    result.sort((a, b) => {
        const compared = compareValues(a[prop], b[prop]);
        return order === 'ascending' ? compared : -compared;
    });
    return result;
});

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
    buildGroupRows(sortedRows.value, groupFields.value).filter((row) => isVisiblePath(row.__groupPath || []))
);
const totalRows = computed(() => groupedRows.value.length);
const pagedRows = computed(() => {
    const start = (currentPage.value - 1) * pageSize.value;
    return groupedRows.value.slice(start, start + pageSize.value);
});

watch(totalRows, () => {
    if ((currentPage.value - 1) * pageSize.value >= totalRows.value) currentPage.value = 1;
});

function onSortChange({ prop, order }) {
    sortState.value = { prop, order: order || '' };
    currentPage.value = 1;
}

function onFilterChange(filters) {
    filterState.value = filters;
    currentPage.value = 1;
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

function onCellClick(row, column) {
    if (row.__group && (column?.columnKey === '__rowNo' || column?.property === columns.value[0]?.field)) {
        toggleGroup(row);
    }
}

function onHeaderContextMenu(column, event) {
    if (!column?.property) return;
    event.preventDefault();
    openContextMenu(event, column.property);
}

function toggleFixed(field) {
    const col = columns.value.find((item) => item.field === field);
    if (col) col.fixed = !col.fixed;
}

function rowClassName({ row }) {
    return row.__group ? 'group-row' : '';
}

function spanMethod({ row, columnIndex }) {
    if (!row.__group) return;
    // 总列数 = 数据列 + 新增的行号列
    return { rowspan: 1, colspan: columnIndex === 0 ? columns.value.length + 1 : 0 };
}

const totalSalary = employees.reduce((sum, row) => sum + row.salary, 0);
const averageSalary = Math.round(totalSalary / employees.length);
const averagePerformance = (
    employees.reduce((sum, row) => sum + row.performance, 0) / employees.length
).toFixed(1);

function summaryMethod({ columns: summaryColumns }) {
    return summaryColumns.map((column) => {
        if (column.property === 'name') return `共 ${numberFormatter.format(employees.length)} 条`;
        if (column.property === 'salary') {
            return `平均 ¥${numberFormatter.format(averageSalary)} / 合计 ¥${numberFormatter.format(totalSalary)}`;
        }
        if (column.property === 'performance') return `平均 ${averagePerformance}`;
        return '';
    });
}

function openContextMenu(event, field) {
    contextMenu.value = { visible: true, x: event.clientX, y: event.clientY, field };
}

function closeContextMenu() {
    contextMenu.value.visible = false;
}

function menuSort(order) {
    if (!order) {
        tableRef.value?.clearSort();
        sortState.value = { prop: '', order: '' };
    } else {
        tableRef.value?.sort(contextMenu.value.field, order);
    }
    currentPage.value = 1;
    closeContextMenu();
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

onMounted(() => document.addEventListener('click', closeContextMenu));
onBeforeUnmount(() => document.removeEventListener('click', closeContextMenu));

// keep-alive 重新激活后重新计算布局，避免隐藏期间窗口尺寸变化导致列宽/高度错误。
onActivated(() => tableRef.value?.doLayout());
</script>

<style scoped>
.element-page {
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

.table-wrap {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    border: 1px solid #a8a8a8;
    background: #fff;
}

.pagination-bar {
    display: flex;
    flex: 0 0 auto;
    justify-content: flex-end;
    padding: 6px 10px;
    background: linear-gradient(180deg, #fff 0%, #f0f0f0 100%);
    border-top: 1px solid #a8a8a8;
}

.table-wrap :deep(.el-table__header-wrapper th .cell) {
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
