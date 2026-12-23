<template>
    <div class="quasar-page bench-frame">
        <div class="grid-toolbar">
            <div class="grid-tips">
                <strong>{{ employees.length }} 行 / {{ columnMeta.length }} 列</strong>
                <span v-if="virtualMode">虚拟滚动模式：1000 行全量渲染，只显示可视区域</span>
                <span v-else>内置分页，默认每页 50 条（可切 1000 条压测）</span>
                <span>点击列头排序</span>
            </div>
            <label class="mode-toggle">
                <input v-model="virtualMode" type="checkbox" @change="onModeChange" />
                虚拟滚动
            </label>
        </div>

        <div ref="hostRef" class="table-wrap quasar-host">
            <q-table
                v-model:pagination="pagination"
                class="quasar-table"
                :rows="employees"
                :columns="columns"
                row-key="id"
                :rows-per-page-options="[20, 50, 100, 200, 1000]"
                :virtual-scroll="virtualMode"
                :virtual-scroll-item-size="36"
                :virtual-scroll-sticky-size-start="40"
                :hide-pagination="virtualMode"
                dense
                flat
                bordered
                separator="horizontal"
                no-data-label="暂无数据"
                style="height: 100%"
            >
                <!-- Quasar QTable 无内置行号列，通过 body-cell 插槽的 rowIndex 生成 -->
                <template #body-cell-__rowNo="props">
                    <q-td :props="props" class="rowno-cell">{{ props.rowIndex + 1 }}</q-td>
                </template>
            </q-table>
        </div>
    </div>
</template>

<script setup>
import { ref, watch } from 'vue';
import { QTable, QTd } from 'quasar';
import { columnMeta, employees } from '../grid-data';

const virtualMode = ref(false);
const savedPageSize = ref(50);
const hostRef = ref(null);

const pagination = ref({
    page: 1,
    rowsPerPage: 50,
    sortBy: null,
    descending: false,
});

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

function formatValue(value, meta) {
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

const columns = [
    {
        name: '__rowNo',
        label: '行号',
        align: 'right',
        style: 'width: 64px',
        headerStyle: 'width: 64px',
    },
    ...columnMeta.map((meta) => ({
        name: meta.field,
        label: meta.title,
        field: meta.field,
        align: meta.align || 'left',
        sortable: true,
        sort: compareValues,
        style: `width: ${meta.width}px`,
        headerStyle: `width: ${meta.width}px`,
        format: (value) => formatValue(value, meta),
    })),
];

function onModeChange() {
    if (virtualMode.value) {
        savedPageSize.value = pagination.value.rowsPerPage || 50;
        pagination.value = { ...pagination.value, page: 1, rowsPerPage: 0 };
    } else {
        pagination.value = { ...pagination.value, page: 1, rowsPerPage: savedPageSize.value || 50 };
    }
}

watch(
    () => pagination.value.sortBy,
    () => {
        pagination.value = { ...pagination.value, page: 1 };
    }
);
</script>

<style scoped>
.quasar-page {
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
    gap: 12px;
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

.mode-toggle {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    gap: 4px;
    font-size: 13px;
    white-space: nowrap;
    cursor: pointer;
}

.table-wrap {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
}

.quasar-host :deep(.q-table__container) {
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;
    overflow: hidden;
}

.quasar-host :deep(.q-table__middle) {
    flex: 1 1 auto;
    min-height: 0;
    overflow: auto;
}

.quasar-host :deep(.q-table__middle table) {
    min-width: 1120px;
}

/* 表头固定在顶部，滚动表体时始终可见 */
.quasar-host :deep(.q-table thead th) {
    position: sticky;
    top: 0;
    z-index: 2;
    background: var(--bg);
    white-space: nowrap;
}

.quasar-host :deep(.rowno-cell) {
    text-align: right;
}
</style>