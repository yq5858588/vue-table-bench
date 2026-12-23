<template>
    <n-config-provider abstract :locale="zhCN" :date-locale="dateZhCN">
        <div class="naive-page bench-frame">
            <div class="grid-toolbar">
                <div class="grid-tips">
                    <strong>{{ employees.length }} 行 / {{ columnMeta.length }} 列</strong>
                    <span>列头点击排序</span>
                    <span>列头漏斗图标过滤</span>
                    <span>拖动列边界调整列宽</span>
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
                :class="{ 'has-groups': !!groupField }"
                @dragover.prevent
                @drop.prevent="onGroupDrop"
            >
                <span class="group-panel-label">分组面板</span>
                <span v-if="!groupField" class="group-panel-empty">
                    把列头右侧的 ▤ 拖到这里进行分组（naive-ui 用树形数据实现，分组时虚拟滚动会自动关闭）
                </span>
                <div v-else class="group-chips">
                    <span class="group-chip">
                        {{ fieldTitles[groupField] }}
                        <button type="button" title="取消分组" @click="clearGroup">×</button>
                    </span>
                    <button type="button" class="clear-groups" @click="clearGroup">清除分组</button>
                </div>
            </div>

            <div ref="wrapRef" class="table-wrap">
                <n-data-table
                    :columns="columns"
                    :data="displayData"
                    :row-key="rowKey"
                    :summary="summary"
                    :pagination="pagination"
                    :scroll-x="totalColumnWidth"
                    :style="{ height: tableHeight + 'px' }"
                    flex-height
                    :virtual-scroll="effectiveVirtualScroll"
                    :single-line="false"
                    striped
                    size="small"
                    :default-expand-all="false"
                />
            </div>
        </div>
    </n-config-provider>
</template>

<script setup>
import { computed, h, onBeforeUnmount, onMounted, ref } from 'vue';
import { NConfigProvider, NDataTable, dateZhCN, zhCN } from 'naive-ui';
import { columnMeta, employees } from '../grid-data';

const wrapRef = ref(null);
const virtualScroll = ref(true);
const groupField = ref('');
const currentPage = ref(1);
const pageSize = ref(1000);
const tableHeight = ref(400);
const frozenFields = ref(new Set(columnMeta.filter((meta) => meta.fixed).map((meta) => meta.field)));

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

// 分组行没有业务字段，只有第一列渲染汇总文本
function isGroupRow(row) {
    return Boolean(row.__group);
}

function rowKey(row) {
    return row.__gk ?? row.id;
}

function compareValues(a, b) {
    if (a instanceof Date || b instanceof Date) return new Date(a) - new Date(b);
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return formatGroupValue(a).localeCompare(formatGroupValue(b), 'zh-CN');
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

function renderHeader(meta, isFirst) {
    return () =>
        h('div', { class: 'naive-header-cell' }, [
            h('span', meta.title),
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

// Naive UI 没有内置行号列（列 type 仅支持 selection / expand），只能自定义一列：
// 未分组时用页码 + 页内索引（虚拟滚动下 index 仍是完整页内索引），
// 分组时树形子节点共享父级索引，改用 rowNumberById（按分组展开后的数据行顺序编号）。
const columns = computed(() => {
    const rowNumberColumn = {
        key: '__rowNo',
        title: '行号',
        width: 64,
        align: 'right',
        fixed: 'left',
        render: (row, index) => {
            if (isGroupRow(row)) {
                return h('span', { class: 'naive-group-label' }, row.__label);
            }
            if (groupField.value) return String(rowNumberById.value.get(row.id) ?? '');
            return String((currentPage.value - 1) * pageSize.value + index + 1);
        },
    };
    // 树形展开箭头挂在第一列（行号列）
    if (groupField.value) rowNumberColumn.tree = true;

    return [
        rowNumberColumn,
        ...columnMeta.map((meta) => ({
            key: meta.field,
            title: renderHeader(meta),
            // 预留自定义分组/固定手柄和 Naive 内置排序过滤图标的空间，避免表头内容重叠
            width: meta.width + 50,
            align: meta.align || 'left',
            resizable: true,
            sorter: groupField.value ? false : (a, b) => compareValues(a[meta.field], b[meta.field]),
            filter: groupField.value ? undefined : makeFilter(meta),
            filterOptions: groupField.value ? undefined : makeFilterOptions(meta),
            fixed: frozenFields.value.has(meta.field) ? 'left' : undefined,
            render: (row) => {
                if (isGroupRow(row)) return '';
                const value = row[meta.field];
                if (meta.type === 'number') return formatNumber(value, meta);
                if (meta.type === 'date') return formatDate(value);
                if (meta.type === 'boolean') return value ? '是' : '否';
                return value;
            },
        })),
    ];
});

const totalColumnWidth = computed(() =>
    64 + columnMeta.reduce((sum, meta) => sum + (meta.width || 100) + 50, 0)
);

// naive-ui 没有 group-by，分组用树形数据（children）表达
const displayData = computed(() => {
    if (!groupField.value) return employees;

    const field = groupField.value;
    const groups = new Map();

    employees.forEach((row) => {
        const key = formatGroupValue(row[field]);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(row);
    });

    return [...groups.entries()].map(([key, rows]) => {
        const total = rows.reduce((sum, row) => sum + Number(row.salary || 0), 0);
        const average = rows.length ? Math.round(total / rows.length) : 0;
        return {
            __group: true,
            __gk: `g:${field}:${key}`,
            __label: `${fieldTitles[field]}：${key}  |  ${rows.length} 条  |  平均薪资 ¥${numberFormatter.format(average)}`,
            children: rows,
        };
    });
});

// 树形分组与虚拟滚动同时开时行高不稳定，分组时强制关闭虚拟滚动
const effectiveVirtualScroll = computed(() => virtualScroll.value && !groupField.value);

// 分组模式下行号表：按 displayData 展开后的数据行顺序编号（1..1000）
const rowNumberById = computed(() => {
    const map = new Map();
    let number = 0;
    displayData.value.forEach((row) => {
        const rows = row.children ? row.children : [row];
        rows.forEach((item) => {
            if (!item.__group) map.set(item.id, ++number);
        });
    });
    return map;
});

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
    prefix: ({ itemCount }) => `共 ${numberFormatter.format(itemCount || 0)} 条`,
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

function onGroupDrop(event) {
    const field = event.dataTransfer.getData('text/plain');
    if (fieldTitles[field]) groupField.value = field;
}

function clearGroup() {
    groupField.value = '';
}

function toggleFrozen(field) {
    const next = new Set(frozenFields.value);
    if (next.has(field)) next.delete(field);
    else next.add(field);
    frozenFields.value = next;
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
});

onBeforeUnmount(() => {
    resizeObserver?.disconnect();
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
}
</style>
