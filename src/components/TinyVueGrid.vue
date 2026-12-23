<template>
    <div class="tinyvue-page bench-frame">
        <div class="grid-toolbar">
            <div class="grid-tips">
                <strong>{{ employees.length }} 行 / {{ columnMeta.length }} 列</strong>
                <span>TinyGrid 内置行号列（type="index"）+ 分页，默认每页 50 条（可切 1000 条压测）</span>
                <span>开启 optimization 虚拟滚动</span>
                <span>点击列头排序</span>
            </div>
        </div>

        <div ref="gridHostRef" class="table-wrap">
            <tiny-grid
                :data="pagedRows"
                :columns="gridColumns"
                :start-index="(currentPage - 1) * pageSize"
                :optimization="optimization"
                :remote-sort="true"
                :height="gridHeight"
                size="mini"
                border
                stripe
                show-overflow
                @sort-change="onSortChange"
            />
        </div>

        <div class="pager-wrap">
            <tiny-pager
                :current-page="currentPage"
                :page-size="pageSize"
                :total="employees.length"
                :page-sizes="[20, 50, 100, 200, 1000]"
                layout="total, sizes, prev, pager, next, jumper"
                align="left"
                @page-change="onPageChange"
            />
        </div>
    </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import TinyGrid from '@opentiny/vue-grid';
import TinyPager from '@opentiny/vue-pager';
import '@opentiny/vue-theme/base/index.css';
import { columnMeta, employees } from '../grid-data';

const currentPage = ref(1);
const pageSize = ref(50);
const sortState = ref({ field: '', type: '' });
const gridHostRef = ref(null);
const gridHeight = ref(400);

// TinyGrid 虚拟滚动：滚动时只渲染可视区域的行
const optimization = { scrollX: { gt: 100 }, scrollY: { gt: 100 }, delayHover: 250 };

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

const gridColumns = [
    // TinyGrid 内置行号列：type: 'index'，按 start-index + seq 编号
    { type: 'index', title: '行号', width: 64, align: 'right', fixed: 'left' },
    ...columnMeta.map((meta) => ({
        field: meta.field,
        title: meta.title,
        width: meta.width,
        align: meta.align || 'left',
        fixed: meta.fixed ? 'left' : undefined,
        sortable: true,
        formatText: ({ cellValue }) => formatValue(cellValue, meta),
    })),
];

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

function onSortChange({ property, order }) {
    sortState.value = { field: order ? property : '', type: order || '' };
    currentPage.value = 1;
}

function onPageChange({ currentPage: nextPage, pageSize: nextSize }) {
    if (nextSize !== pageSize.value) {
        pageSize.value = nextSize;
        currentPage.value = 1;
    } else {
        currentPage.value = nextPage;
    }
}

async function updateGridHeight() {
    await nextTick();
    const el = gridHostRef.value;
    if (el && el.clientHeight > 0) gridHeight.value = el.clientHeight;
}

let resizeObserver;

onMounted(() => {
    updateGridHeight();
    resizeObserver = new ResizeObserver(updateGridHeight);
    resizeObserver.observe(gridHostRef.value);
});

onBeforeUnmount(() => {
    resizeObserver?.disconnect();
});
</script>

<style scoped>
.tinyvue-page {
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

.pager-wrap {
    display: flex;
    flex: 0 0 auto;
    justify-content: flex-start;
    padding-top: 8px;
}

:deep(.tiny-grid-header__column),
:deep(.tiny-grid-header__column .tiny-grid-cell),
:deep(.tiny-grid-header__column .tiny-grid-cell-text) {
    white-space: nowrap;
}
</style>



