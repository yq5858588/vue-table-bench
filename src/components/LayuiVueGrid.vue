<template>
    <div class="layui-grid-page">
        <div class="grid-toolbar">
            <div class="grid-tips">
                <strong>{{ employees.length }} 行 / {{ columnMeta.length }} 列</strong>
                <span>内置分页，默认每页 50 条（可切换 1000 条压测）</span>
                <span>点击列头上下箭头排序</span>
                <span>右键列头：排序 / 分组</span>
                <span>分组后点 ▶ 展开 / ▼ 折叠</span>
                <span>拖动列头边缘调整列宽</span>
            </div>
        </div>

        <div class="group-panel" :class="{ 'has-groups': groupFields.length > 0 }">
            <span class="group-panel-label">分组面板</span>
            <span v-if="groupFields.length === 0" class="group-panel-empty">
                右键列头，选择“通过该列分组”
            </span>
            <div v-else class="group-chips">
                <span v-for="field in groupFields" :key="field" class="group-chip">
                    {{ titleOf(field) }}
                    <button type="button" title="取消分组" @click="removeGroup(field)">×</button>
                </span>
                <button type="button" class="clear-groups" @click="clearGroups">清除分组</button>
            </div>
        </div>

        <div class="table-wrap" @contextmenu="onWrapperContextMenu">
            <lay-table
                :columns="columns"
                :data-source="pagedRows"
                :page="pageConfig"
                :default-toolbar="['filter']"
                :resize="true"
                :even="true"
                :row-class-name="rowClassName"
                :span-method="spanMethod"
                :init-sort="layuiSort"
                height="100%"
                size="sm"
                skin="line"
                empty-description="暂无数据"
                @sort-change="onSortChange"
                @row="onRowClick"
            />
        </div>

        <div
            v-if="contextMenu.visible"
            class="context-menu"
            :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
            @click.stop
        >
            <button type="button" @click="menuSort('asc')">升序</button>
            <button type="button" @click="menuSort('desc')">降序</button>
            <button type="button" @click="menuSort('')">不排序</button>
            <button type="button" @click="menuGroup">通过该列分组</button>
            <button type="button" @click="menuClearGroups">取消所有分组</button>
        </div>
    </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { LayTable } from '@layui/layui-vue';
import '@layui/layui-vue/lib/index.css';
import { columnMeta, employees } from '../grid-data';
import {
    buildGroupRows,
    compareValues,
    fieldFromHeaderText,
    formatNumber,
    formatValue,
    groupRowText,
    visibleGroupRows,
} from '../grid-grouping';

const currentPage = ref(1);
const pageSize = ref(50);
const sortState = ref({ field: '', type: '' });
const groupFields = ref([]);
const expandedGroups = ref(new Set());
const contextMenu = ref({ visible: false, x: 0, y: 0, field: '' });

const numberFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });

function titleOf(field) {
    return columnMeta.find((meta) => meta.field === field)?.title || field;
}

function formatCell(row, meta) {
    return formatValue(row[meta.field], meta);
}

const totalSalary = employees.reduce((sum, row) => sum + row.salary, 0);
const averageSalary = Math.round(totalSalary / employees.length);
const averagePerformance = (
    employees.reduce((sum, row) => sum + row.performance, 0) / employees.length
).toFixed(1);

const summaryByField = {
    name: `共 ${numberFormatter.format(employees.length)} 条`,
    salary: `平均 ¥${numberFormatter.format(averageSalary)} / 合计 ¥${numberFormatter.format(totalSalary)}`,
    performance: `平均 ${averagePerformance}`,
};

const sortedRows = computed(() => {
    const { field, type } = sortState.value;
    if (!field || !type) return employees;

    const result = employees.slice();
    result.sort((a, b) => {
        const compared = compareValues(a[field], b[field]);
        return type === 'asc' ? compared : -compared;
    });
    return result;
});

const groupedRows = computed(() =>
    groupFields.value.length
        ? visibleGroupRows(buildGroupRows(sortedRows.value, groupFields.value), expandedGroups.value)
        : sortedRows.value
);

const totalRows = computed(() => groupedRows.value.length);

const pagedRows = computed(() => {
    const start = (currentPage.value - 1) * pageSize.value;
    return groupedRows.value.slice(start, start + pageSize.value);
});

// 行号与分组标题文本映射：分组行显示 ▶/▼ 标题，数据行显示跨页连续行号
const rowTextById = computed(() => {
    const map = new Map();
    const start = (currentPage.value - 1) * pageSize.value;
    pagedRows.value.forEach((row, index) => {
        map.set(row.id, row.__group ? groupRowText(row, expandedGroups.value) : start + index + 1);
    });
    return map;
});

const columns = computed(() => [
    // 不使用内置 type:'number'，改为普通列自定义渲染，以便分组行把标题合并显示在首列
    {
        key: '__rowNo',
        title: '行号',
        width: '64px',
        align: 'right',
        fixed: 'left',
        totalRow: '合计',
        customSlot: ({ data }) => {
            if (data?.__group) return groupRowText(data, expandedGroups.value);
            return rowTextById.value.get(data?.id) ?? '';
        },
    },
    ...columnMeta.map((meta) => ({
        key: meta.field,
        title: meta.title,
        width: `${meta.width}px`,
        align: meta.align || 'left',
        fixed: meta.fixed ? 'left' : undefined,
        // sort: 'custom' 关闭内置的纯数字比较（会把日期/字符串排错），改由 sort-change 事件在应用侧排序
        sort: 'custom',
        totalRow: summaryByField[meta.field] ?? '',
        customSlot: ({ data }) => (data?.__group ? '' : formatCell(data, meta)),
    })),
]);

const layuiSort = computed(() => ({ field: sortState.value.field, type: sortState.value.type }));

const pageConfig = computed(() => ({
    current: currentPage.value,
    limit: pageSize.value,
    total: totalRows.value,
    limits: [20, 50, 100, 200, 1000],
    layout: ['count', 'prev', 'page', 'next', 'limits', 'skip'],
    change: ({ current, limit }) => {
        if (limit !== pageSize.value) {
            pageSize.value = limit;
            currentPage.value = 1;
        } else {
            currentPage.value = current;
        }
    },
}));

function rowClassName(row) {
    return row?.__group ? 'group-row' : '';
}

function spanMethod(data, _column, _dataIndex, columnIndex) {
    if (!data?.__group) return { rowspan: 1, colspan: 1 };
    if (columnIndex === 0) return { rowspan: 1, colspan: columns.value.length };
    return { rowspan: 0, colspan: 0 };
}

function onSortChange(key, type) {
    sortState.value = { field: type ? key : '', type: type || '' };
    currentPage.value = 1;
}

function onRowClick(row) {
    if (row?.__group) toggleGroup(row);
}

function addGroup(field) {
    if (!columnMeta.some((meta) => meta.field === field) || groupFields.value.includes(field)) return;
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
    if (!row?.__group) return;
    const next = new Set(expandedGroups.value);
    if (next.has(row.__id)) next.delete(row.__id);
    else next.add(row.__id);
    expandedGroups.value = next;
    currentPage.value = 1;
}

function openContextMenu(event, field) {
    contextMenu.value = { visible: true, x: event.clientX, y: event.clientY, field };
}

function closeContextMenu() {
    contextMenu.value.visible = false;
}

function onWrapperContextMenu(event) {
    const headerCell = event.target.closest('th');
    if (!headerCell) return;
    const field = fieldFromHeaderText(headerCell.textContent);
    if (!field) return;
    event.preventDefault();
    openContextMenu(event, field);
}

function menuSort(type) {
    sortState.value = { field: type ? contextMenu.value.field : '', type };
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

watch(totalRows, () => {
    if ((currentPage.value - 1) * pageSize.value >= totalRows.value) currentPage.value = 1;
});

onMounted(() => document.addEventListener('click', closeContextMenu));
onBeforeUnmount(() => document.removeEventListener('click', closeContextMenu));
</script>

<style scoped>
.layui-grid-page {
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
    white-space: nowrap;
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
    overflow: hidden;
}

.table-wrap :deep(.layui-table-header th .layui-table-cell) {
    white-space: nowrap;
}

.table-wrap :deep(tr.group-row) {
    cursor: pointer;
}

.table-wrap :deep(tr.group-row td) {
    background: #eef3fb !important;
    color: #244;
    font-weight: 600;
}

.table-wrap :deep(tr.group-row .layui-table-cell),
.table-wrap :deep(tr.group-row .layui-table-cell-content) {
    justify-content: flex-start !important;
    text-align: left !important;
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