<template>
    <div class="prime-page bench-frame">
        <div class="grid-toolbar">
            <div class="grid-tips">
                <strong>{{ employees.length }} 行 / {{ columnMeta.length }} 列</strong>
                <span v-if="virtualMode">虚拟滚动模式：1000 行全量渲染，只显示可视区域</span>
                <span v-else>分页模式：默认每页 50 条（可切 1000 条压测）</span>
                <span>点击列头排序</span>
                <span>拖动表头边缘调整列宽</span>
            </div>
            <label class="mode-toggle">
                <input v-model="virtualMode" type="checkbox" @change="onModeChange" />
                虚拟滚动
            </label>
        </div>

        <div ref="hostRef" class="table-wrap">
            <DataTable
                :value="sortedRows"
                :paginator="!virtualMode"
                :rows="pageSize"
                :first="first"
                :rows-per-page-options="[20, 50, 100, 200, 1000]"
                :scrollable="true"
                :scroll-height="scrollHeight"
                :virtual-scroller-options="virtualMode ? virtualScrollerOptions : undefined"
                :resizable-columns="true"
                column-resize-mode="expand"
                sort-mode="single"
                :sort-field="sortState.field"
                :sort-order="sortState.order"
                striped-rows
                show-gridlines
                size="small"
                paginator-template="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink RowsPerPageDropdown CurrentPageReport"
                current-page-report-template="第 {first} - {last} 条 / 共 {totalRecords} 条"
                @sort="onSort"
                @page="onPage"
            >
                <!-- PrimeVue DataTable 没有内置行号列，使用 body 插槽的 index 计算行号 -->
                <Column field="__rowNo" header="行号" :style="{ width: '64px' }" frozen align-frozen="left">
                    <template #body="slotProps">{{ rowNumber(slotProps) }}</template>
                </Column>
                <Column
                    v-for="meta in columnMeta"
                    :key="meta.field"
                    :field="meta.field"
                    :header="meta.title"
                    :sortable="true"
                    :frozen="Boolean(meta.fixed)"
                    align-frozen="left"
                    :style="{ width: `${meta.width}px` }"
                >
                    <template #body="slotProps">{{ formatValue(slotProps.data[meta.field], meta) }}</template>
                </Column>
            </DataTable>
        </div>
    </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import DataTable from 'primevue/datatable';
import Column from 'primevue/column';
import { columnMeta, employees } from '../grid-data';

const currentPage = ref(1);
const pageSize = ref(50);
const virtualMode = ref(false);
const sortState = ref({ field: '', order: 0 });
const hostRef = ref(null);
const hostHeight = ref(400);

const virtualScrollerOptions = { itemSize: 36 };

const scrollHeight = computed(() => `${Math.max(200, hostHeight.value)}px`);
const first = computed(() => (currentPage.value - 1) * pageSize.value);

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

const sortedRows = computed(() => {
    const { field, order } = sortState.value;
    if (!field || !order) return employees;

    const result = employees.slice();
    result.sort((a, b) => {
        const compared = compareValues(a[field], b[field]);
        return order === 1 ? compared : -compared;
    });
    return result;
});

function rowNumber(slotProps) {
    const base = virtualMode.value ? 0 : (currentPage.value - 1) * pageSize.value;
    return base + slotProps.index + 1;
}

function onSort(event) {
    sortState.value = { field: event.sortField || '', order: event.sortOrder || 0 };
    currentPage.value = 1;
}

function onPage(event) {
    if (event.rows !== pageSize.value) {
        pageSize.value = event.rows;
        currentPage.value = 1;
    } else {
        currentPage.value = event.page + 1;
    }
}

function onModeChange() {
    currentPage.value = 1;
}

async function updateHostHeight() {
    await nextTick();
    const el = hostRef.value;
    if (!el || el.clientHeight <= 0) return;
    const paginatorHeight = el.querySelector('.p-datatable-paginator-bottom')?.offsetHeight || 0;
    hostHeight.value = Math.max(200, el.clientHeight - paginatorHeight - 2);
}

let resizeObserver;

onMounted(() => {
    updateHostHeight();
    resizeObserver = new ResizeObserver(updateHostHeight);
    resizeObserver.observe(hostRef.value);
});

onBeforeUnmount(() => {
    resizeObserver?.disconnect();
});

watch(virtualMode, () => {
    nextTick(updateHostHeight);
});
</script>

<style scoped>
.prime-page {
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

.table-wrap :deep(.p-datatable) {
    flex: 1 1 auto;
    min-height: 0;
}

.table-wrap :deep(.p-datatable-thead > tr > th),
.table-wrap :deep(.p-datatable-thead > tr > th .p-column-title) {
    white-space: nowrap;
}
</style>