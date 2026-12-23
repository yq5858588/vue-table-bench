<template>
    <div class="layui-grid-page">
        <div class="grid-toolbar">
            <div class="grid-tips">
                <strong>{{ employees.length }} 行 / {{ columnMeta.length }} 列</strong>
                <span>内置分页，默认每页 50 条（可切换 1000 条压测）</span>
                <span>点击列头上下箭头排序</span>
                <span>拖动列头边缘调整列宽</span>
                <span>工具栏可显隐列</span>
                <span>底部合计行</span>
            </div>
        </div>

        <div class="table-wrap">
            <lay-table
                :columns="columns"
                :data-source="pagedRows"
                :page="pageConfig"
                :default-toolbar="['filter']"
                :resize="true"
                :even="true"
                height="100%"
                size="sm"
                skin="line"
                empty-description="暂无数据"
                @sort-change="onSortChange"
            />
        </div>
    </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { LayTable } from '@layui/layui-vue';
import '@layui/layui-vue/lib/index.css';
import { columnMeta, employees } from '../grid-data';

const currentPage = ref(1);
const pageSize = ref(50);
const sortState = ref({ field: '', type: '' });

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

function formatCell(row, meta) {
    const value = row[meta.field];
    if (meta.type === 'number') return formatNumber(value, meta);
    if (meta.type === 'date') return formatDate(value);
    if (meta.type === 'boolean') return value ? '是' : '否';
    return value;
}

function compareValues(a, b) {
    if (a instanceof Date || b instanceof Date) return new Date(a) - new Date(b);
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return String(a).localeCompare(String(b), 'zh-CN');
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

const columns = computed(() => [
    // layui-vue 内置行号列：type: 'number'，自动按 (page.current - 1) * page.limit + index + 1 编号
    {
        type: 'number',
        title: '行号',
        width: '64px',
        align: 'right',
        fixed: 'left',
        totalRow: '合计',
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
        customSlot: ({ data }) => formatCell(data, meta),
    })),
]);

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

const pagedRows = computed(() => {
    const start = (currentPage.value - 1) * pageSize.value;
    return sortedRows.value.slice(start, start + pageSize.value);
});

const pageConfig = computed(() => ({
    current: currentPage.value,
    limit: pageSize.value,
    total: employees.length,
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

function onSortChange(key, type) {
    sortState.value = { field: type ? key : '', type: type || '' };
    currentPage.value = 1;
}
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
</style>