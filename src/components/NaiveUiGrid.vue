<template>
    <n-config-provider abstract :locale="zhCN" :date-locale="dateZhCN">
        <div class="naive-page bench-frame">
            <div class="grid-toolbar">
                <div class="grid-tips">
                    <strong>{{ employees.length }} 行 / {{ columnMeta.length }} 列</strong>
                    <span>列头点击排序</span>
                    <span>列头漏斗图标过滤</span>
                    <span>右键列头：排序 / 分组</span>
                    <span>拖列头 ▤ 到分组面板可多列分组</span>
                    <span>点列头 📌 固定 / 取消固定</span>
                    <label class="virtual-toggle" title="naive-ui 同时支持行虚拟滚动和列虚拟滚动">
                        <input type="checkbox" v-model="virtualScroll" />
                        虚拟滚动
                    </label>
                    <span v-if="virtualScroll" class="limit-hint">
                        开启虚拟滚动后表尾合计不显示（naive-ui 限制），取消勾选即可看到
                    </span>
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
                    右键列头，或把列头右侧的 ▤ 拖到这里进行多列分组（naive-ui 用树形数据实现，分组时虚拟滚动会自动关闭）
                </span>
                <div v-else class="group-chips">
                    <span v-for="field in groupFields" :key="field" class="group-chip">
                        {{ fieldTitles[field] || titleOf(field) }}
                        <button type="button" title="取消分组" @click="removeGroup(field)">×</button>
                    </span>
                    <button type="button" class="clear-groups" @click="clearGroups">清除分组</button>
                </div>
            </div>

            <div ref="wrapRef" class="table-wrap" @contextmenu="onWrapperContextMenu">
                <n-data-table
                    ref="tableRef"
                    :columns="columns"
                    :data="displayData"
                    :row-key="rowKey"
                    :summary="summary"
                    :pagination="pagination"
                    :expanded-row-keys="expandedRowKeys"
                    :scroll-x="totalColumnWidth"
                    :style="{ height: tableHeight + 'px' }"
                    flex-height
                    :virtual-scroll="effectiveVirtualScroll"
                    :single-line="false"
                    striped
                    size="small"
                    :default-expand-all="false"
                    @update:expanded-row-keys="onExpandedChange"
                />
            </div>

            <div
                v-if="contextMenu.visible"
                class="context-menu"
                :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
                @click.stop
            >
                <button type="button" @click="menuSort('ascend')">升序</button>
                <button type="button" @click="menuSort('descend')">降序</button>
                <button type="button" @click="menuSort(null)">不排序</button>
                <button type="button" @click="menuGroup">通过该列分组</button>
                <button type="button" @click="menuClearGroups">取消所有分组</button>
            </div>
        </div>
    </n-config-provider>
</template>

<script setup>
import { computed, h, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NConfigProvider, NDataTable, dateZhCN, zhCN } from 'naive-ui';
import { columnMeta, employees } from '../grid-data';
import {
    buildGroupTree,
    compareValues,
    fieldFromHeaderText,
    fieldTitle,
    formatDate,
    formatGroupValue,
    formatNumber,
    formatValue,
} from '../grid-grouping';

const wrapRef = ref(null);
const tableRef = ref(null);
const virtualScroll = ref(true);
const groupFields = ref([]);
const expandedRowKeys = ref([]);
const sortState = ref({ field: '', type: '' });
const contextMenu = ref({ visible: false, x: 0, y: 0, field: '' });
const currentPage = ref(1);
const pageSize = ref(1000);
const tableHeight = ref(400);
const frozenFields = ref(new Set(columnMeta.filter((meta) => meta.fixed).map((meta) => meta.field)));

const numberFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });
const fieldTitles = Object.fromEntries(columnMeta.map((meta) => [meta.field, meta.title]));

function titleOf(field) {
    return fieldTitles[field] || fieldTitle(field);
}

// 分组行没有业务字段，只有第一列渲染汇总文本
function isGroupRow(row) {
    return Boolean(row.__group);
}

function rowKey(row) {
    return row.__gk ?? row.id;
}

function valueFilterOptions(field) {
    return [...new Set(employees.map((row) => formatGroupValue(row[field])))].map((value) => ({
        label: value,
        value,
    }));
}

function numericFilterOptions(field) {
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

function yearFilterOptions() {
    return [...new Set(employees.map((row) => String(row.hireDate.getFullYear())))].map((year) => ({
        label: `${year} 年`,
        value: year,
    }));
}

function makeFilterOptions(meta) {
    if (meta.type === 'number') return numericFilterOptions(meta.field);
    if (meta.type === 'date') return yearFilterOptions();
    return valueFilterOptions(meta.field);
}

function makeFilter(meta) {
    return (optionValue, row) => {
        if (meta.type === 'number') {
            const [min, max] = String(optionValue).split('-').map(Number);
            const number = Number(row[meta.field]);
            return number >= min && number <= max;
        }
        if (meta.type === 'date') return formatDate(row[meta.field]).startsWith(String(optionValue));
        return formatGroupValue(row[meta.field]) === String(optionValue);
    };
}

function toggleSort(field) {
    const current = sortState.value;
    if (current.field !== field) {
        sortState.value = { field, type: 'asc' };
    } else if (current.type === 'asc') {
        sortState.value = { field, type: 'desc' };
    } else {
        sortState.value = { field: '', type: '' };
    }
}

function renderHeader(meta) {
    const grouped = groupFields.value.length > 0;
    const activeSort = grouped && sortState.value.field === meta.field ? sortState.value.type : '';
    return () =>
        h('div', { class: 'naive-header-cell' }, [
            h(
                'span',
                {
                    class: ['naive-col-title', { sortable: grouped }],
                    title: grouped ? '点击切换升序 / 降序 / 不排序' : '',
                    onClick: grouped
                        ? (event) => {
                              event.stopPropagation();
                              toggleSort(meta.field);
                          }
                        : undefined,
                },
                [
                    meta.title,
                    activeSort
                        ? h('span', { class: 'naive-sort-mark' }, activeSort === 'asc' ? '↑' : '↓')
                        : null,
                ]
            ),
            h(
                'span',
                { class: 'winforms-handles' },
                [
                    h(
                        'span',
                        {
                            class: 'group-handle',
                            draggable: true,
                            title: '拖到分组面板',
                            onDragstart: (event) => {
                                event.dataTransfer.setData('text/plain', meta.field);
                                event.dataTransfer.effectAllowed = 'copy';
                            },
                            onMousedown: (event) => event.stopPropagation(),
                        },
                        '▤'
                    ),
                    h(
                        'span',
                        {
                            class: 'pin-handle',
                            title: '固定 / 取消固定列',
                            onClick: (event) => {
                                event.stopPropagation();
                                toggleFrozen(meta.field);
                            },
                        },
                        '📌'
                    ),
                ]
            ),
        ]);
}

// 分组时按应用侧 sortState 对叶子数据排序后再建树，这样排序和分组可以叠加
const sortedEmployees = computed(() => {
    const { field, type } = sortState.value;
    if (!groupFields.value.length || !field || !type) return employees;
    const result = employees.slice();
    result.sort((a, b) => {
        const compared = compareValues(a[field], b[field]);
        return type === 'asc' ? compared : -compared;
    });
    return result;
});

const groupTree = computed(() =>
    groupFields.value.length ? buildGroupTree(sortedEmployees.value, groupFields.value) : []
);

const displayData = computed(() => (groupFields.value.length ? groupTree.value : employees));

const expandedSet = computed(() => new Set(expandedRowKeys.value));

// 按当前展开状态遍历树，计算每一行的行号（分组树里数据行不重复编号）
const rowNumberMap = computed(() => {
    const map = new Map();
    const visibleRows = [];
    const walk = (nodes) => {
        nodes.forEach((node) => {
            visibleRows.push(node);
            if (node.__group && expandedSet.value.has(node.id)) {
                walk(node.children || []);
            }
        });
    };
    if (groupFields.value.length) walk(groupTree.value);
    else visibleRows.push(...employees);

    visibleRows.forEach((row, index) => {
        if (!row.__group) map.set(row.id, index + 1);
    });
    return map;
});

// Naive UI 没有内置行号列（列 type 仅支持 selection / expand），只能自定义一列：
// 未分组时用页码 + 页内索引；分组时树形子节点共享父级索引，改用 rowNumberMap。
const columns = computed(() => {
    const grouped = groupFields.value.length > 0;
    const rowNumberColumn = {
        key: '__rowNo',
        title: '行号',
        // 分组标题渲染在首列，需预留足够宽度展示“部门 + 条数 + 平均薪资”和多级缩进
        width: grouped ? 380 : 64,
        align: 'right',
        fixed: 'left',
        render: (row, index) => {
            if (isGroupRow(row)) {
                const arrow = expandedSet.value.has(row.id) ? '▼' : '▶';
                const indent = '　'.repeat(row.__depth || 0);
                return h(
                    'span',
                    {
                        class: 'naive-group-label',
                        onClick: (event) => {
                            event.stopPropagation();
                            toggleGroup(row);
                        },
                    },
                    `${indent}${arrow} ${row.__label}  |  ${row.__count} 条  |  平均薪资 ¥${numberFormatter.format(row.__avg)}`
                );
            }
            if (grouped) return String(rowNumberMap.value.get(row.id) ?? '');
            return String((currentPage.value - 1) * pageSize.value + index + 1);
        },
    };
    // 树形展开箭头挂在第一列（行号列）
    if (grouped) rowNumberColumn.tree = true;

    return [
        rowNumberColumn,
        ...columnMeta.map((meta) => ({
            key: meta.field,
            title: renderHeader(meta),
            // 预留自定义分组/固定手柄和 Naive 内置排序过滤图标的空间，避免表头内容重叠
            width: meta.width + 50,
            align: meta.align || 'left',
            resizable: true,
            sorter: grouped ? false : (a, b) => compareValues(a[meta.field], b[meta.field]),
            filter: grouped ? undefined : makeFilter(meta),
            filterOptions: grouped ? undefined : makeFilterOptions(meta),
            fixed: frozenFields.value.has(meta.field) ? 'left' : undefined,
            render: (row) => {
                if (isGroupRow(row)) return '';
                return formatValue(row[meta.field], meta);
            },
        })),
    ];
});

const totalColumnWidth = computed(
    () =>
        (groupFields.value.length ? 380 : 64) +
        columnMeta.reduce((sum, meta) => sum + (meta.width || 100) + 50, 0)
);

// 树形分组与虚拟滚动同时开时行高不稳定，分组时强制关闭虚拟滚动
const effectiveVirtualScroll = computed(() => virtualScroll.value && !groupFields.value.length);

const pagination = computed(() => ({
    page: currentPage.value,
    pageSize: pageSize.value,
    pageSizeOptions: [20, 50, 100, 200, 1000],
    showSizePicker: true,
    onChange: (page) => {
        currentPage.value = page;
    },
    onUpdatePageSize: (size) => {
        pageSize.value = size;
        currentPage.value = 1;
    },
    prefix: ({ itemCount }) =>
        `共 ${numberFormatter.format(groupFields.value.length ? employees.length : itemCount || 0)} 条`,
}));

const totalSalary = employees.reduce((sum, row) => sum + row.salary, 0);
const averageSalary = Math.round(totalSalary / employees.length);
const averagePerformance = (
    employees.reduce((sum, row) => sum + row.performance, 0) / employees.length
).toFixed(1);

function summary() {
    return {
        name: { value: `共 ${numberFormatter.format(employees.length)} 条` },
        salary: {
            value: `平均 ¥${numberFormatter.format(averageSalary)} / 合计 ¥${numberFormatter.format(totalSalary)}`,
        },
        performance: { value: `平均 ${averagePerformance}` },
    };
}

function onExpandedChange(keys) {
    expandedRowKeys.value = keys;
}

function toggleGroup(row) {
    if (!row?.__group) return;
    const next = new Set(expandedRowKeys.value);
    if (next.has(row.id)) next.delete(row.id);
    else next.add(row.id);
    expandedRowKeys.value = [...next];
}

function addGroup(field) {
    if (!columnMeta.some((meta) => meta.field === field) || groupFields.value.includes(field)) return;
    groupFields.value.push(field);
    expandedRowKeys.value = [];
    sortState.value = { field: '', type: '' };
    currentPage.value = 1;
}

function removeGroup(field) {
    groupFields.value = groupFields.value.filter((item) => item !== field);
    expandedRowKeys.value = [];
    currentPage.value = 1;
}

function clearGroups() {
    groupFields.value = [];
    expandedRowKeys.value = [];
    sortState.value = { field: '', type: '' };
    currentPage.value = 1;
}

function onGroupDrop(event) {
    const field = event.dataTransfer.getData('text/plain');
    addGroup(field);
}

function toggleFrozen(field) {
    const next = new Set(frozenFields.value);
    if (next.has(field)) next.delete(field);
    else next.add(field);
    frozenFields.value = next;
}

function openContextMenu(event, field) {
    contextMenu.value = { visible: true, x: event.clientX, y: event.clientY, field };
}

function closeContextMenu() {
    contextMenu.value.visible = false;
}

function onWrapperContextMenu(event) {
    const headerCell = event.target.closest('th');
    if (!headerCell || !wrapRef.value?.contains(headerCell)) return;
    const field = fieldFromHeaderText(headerCell.textContent);
    if (!field) return;
    event.preventDefault();
    openContextMenu(event, field);
}

function menuSort(order) {
    const field = contextMenu.value.field;
    if (groupFields.value.length) {
        sortState.value = { field: order ? field : '', type: order || '' };
    } else if (!order) {
        tableRef.value?.clearSorter?.();
        sortState.value = { field: '', type: '' };
    } else {
        tableRef.value?.sort?.(field, order);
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

let resizeObserver;

function updateHeight() {
    const el = wrapRef.value;
    if (el && el.clientHeight > 0) tableHeight.value = el.clientHeight;
}

onMounted(() => {
    updateHeight();
    resizeObserver = new ResizeObserver(updateHeight);
    resizeObserver.observe(wrapRef.value);
    document.addEventListener('click', closeContextMenu);
});

onBeforeUnmount(() => {
    resizeObserver?.disconnect();
    document.removeEventListener('click', closeContextMenu);
});

watch(groupFields, () => {
    if (!groupFields.value.length) {
        expandedRowKeys.value = [];
    }
});
</script>

<style scoped>
.naive-page {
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
    color: var(--text);
}

.grid-tips strong {
    color: var(--text-h);
}

.virtual-toggle {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    cursor: pointer;
    font-size: 13px;
}

.limit-hint {
    color: #b26a00;
    font-size: 12px;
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

.table-wrap {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
}

:deep(.naive-header-cell) {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    white-space: nowrap;
}

:deep(.naive-col-title.sortable) {
    cursor: pointer;
}

:deep(.naive-sort-mark) {
    margin-left: 2px;
    color: #2b6cb0;
    font-weight: 600;
}

:deep(.n-data-table-th),
:deep(.n-data-table-th__title) {
    white-space: nowrap;
}

:deep(.winforms-handles) {
    display: inline-flex;
    align-items: center;
    gap: 2px;
}

:deep(.group-handle) {
    cursor: grab;
    color: #666;
    font-size: 11px;
}

:deep(.pin-handle) {
    cursor: pointer;
    color: #666;
    font-size: 11px;
}

:deep(.naive-group-label) {
    font-weight: 600;
    color: #244;
    white-space: nowrap;
    cursor: pointer;
}

/* 隐藏 naive 自带的树形展开箭头：它会在首列另起一行导致行高翻倍，统一用分组标题里的 ▶ / ▼ 展开 */
.naive-page :deep(.n-data-table-expand-trigger) {
    display: none !important;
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