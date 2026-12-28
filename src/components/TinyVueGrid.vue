<template>
    <div class="tinyvue-page bench-frame">
        <div class="grid-toolbar">
            <div class="grid-tips">
                <strong>{{ employees.length }} 行 / {{ columnMeta.length }} 列</strong>
                <span>内置分页，默认每页 50 条（可切 1000 条压测）</span>
                <span>点击列头排序</span>
                <span>右键列头：排序 / 分组</span>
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
                    {{ titleOf(field) }}
                    <button type="button" title="取消分组" @click="removeGroup(field)">×</button>
                </span>
                <button type="button" class="clear-groups" @click="clearGroups">清除分组</button>
            </div>
        </div>

        <div ref="gridHostRef" class="table-wrap" @contextmenu="onWrapperContextMenu">
            <tiny-grid
                ref="gridRef"
                :data="pagedRows"
                :columns="gridColumns"
                :start-index="(currentPage - 1) * pageSize"
                :optimization="gridOptimization"
                :remote-sort="true"
                :row-class-name="rowClassName"
                :span-method="spanMethod"
                :height="gridHeight"
                size="mini"
                border
                stripe
                show-overflow
                @sort-change="onSortChange"
                @cell-click="onCellClick"
            />
        </div>

        <div class="pager-wrap">
            <tiny-pager
                :current-page="currentPage"
                :page-size="pageSize"
                :total="totalRows"
                :page-sizes="[20, 50, 100, 200, 1000]"
                layout="total, sizes, prev, pager, next, jumper"
                align="left"
                @page-change="onPageChange"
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
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import TinyGrid from '@opentiny/vue-grid';
import TinyPager from '@opentiny/vue-pager';
import '@opentiny/vue-theme/base/index.css';
import { columnMeta, employees } from '../grid-data';
import {
    buildGroupRows,
    compareValues,
    fieldFromHeaderText,
    formatValue,
    groupRowText,
    visibleGroupRows,
} from '../grid-grouping';

const gridRef = ref(null);
const gridHostRef = ref(null);
const gridHeight = ref(400);
const currentPage = ref(1);
const pageSize = ref(50);
const sortState = ref({ field: '', type: '' });
const groupFields = ref([]);
const expandedGroups = ref(new Set());
const contextMenu = ref({ visible: false, x: 0, y: 0, field: '' });

// TinyGrid 虚拟滚动：滚动时只渲染可视区域的行
const optimization = { scrollX: { gt: 100 }, scrollY: { gt: 100 }, delayHover: 250 };
// 分组行使用 span-method 合并整行，分组时关闭纵向虚拟滚动，避免行高/合并单元格错位
const gridOptimization = computed(() =>
    groupFields.value.length ? { scrollX: { gt: 100 }, delayHover: 250 } : optimization
);

function titleOf(field) {
    return columnMeta.find((meta) => meta.field === field)?.title || field;
}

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

// 行号与分组标题文本映射
const rowTextById = computed(() => {
    const map = new Map();
    const start = (currentPage.value - 1) * pageSize.value;
    pagedRows.value.forEach((row, index) => {
        map.set(row.id, row.__group ? groupRowText(row, expandedGroups.value) : start + index + 1);
    });
    return map;
});

const gridColumns = computed(() => {
    const grouped = groupFields.value.length > 0;
    return [
        // 不使用内置 type:'index'，改为普通列以便分组行把标题合并显示在首列
        {
            field: '__rowNo',
            title: '行号',
            width: 64,
            align: 'right',
            // TinyGrid 的 span-method 遇到固定列会按固定列边界截断 colspan，分组时取消固定列以合并整行
            fixed: grouped ? undefined : 'left',
            formatText: ({ row }) => {
                if (row?.__group) return groupRowText(row, expandedGroups.value);
                return rowTextById.value.get(row?.id) ?? '';
            },
        },
        ...columnMeta.map((meta) => ({
            field: meta.field,
            title: meta.title,
            width: meta.width,
            align: meta.align || 'left',
            fixed: !grouped && meta.fixed ? 'left' : undefined,
            sortable: true,
            formatText: ({ cellValue, row }) => (row?.__group ? '' : formatValue(cellValue, meta)),
        })),
    ];
});

function rowClassName({ row }) {
    return row?.__group ? 'group-row' : '';
}

function spanMethod({ row, $columnIndex }) {
    if (!row?.__group) return { rowspan: 1, colspan: 1 };
    if ($columnIndex === 0) return { rowspan: 1, colspan: gridColumns.value.length };
    return { rowspan: 0, colspan: 0 };
}

function onSortChange({ property, order }) {
    sortState.value = { field: order ? property : '', type: order || '' };
    currentPage.value = 1;
}

function onCellClick(params) {
    if (params?.row?.__group) toggleGroup(params.row);
}

function onPageChange({ currentPage: nextPage, pageSize: nextSize }) {
    if (nextSize !== pageSize.value) {
        pageSize.value = nextSize;
        currentPage.value = 1;
    } else {
        currentPage.value = nextPage;
    }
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
    const headerCell = event.target.closest('th, .tiny-grid-header__column');
    if (!headerCell || !gridHostRef.value?.contains(headerCell)) return;
    const field = fieldFromHeaderText(headerCell.textContent);
    if (!field) return;
    event.preventDefault();
    openContextMenu(event, field);
}

function menuSort(type) {
    sortState.value = { field: type ? contextMenu.value.field : '', type };
    currentPage.value = 1;
    closeContextMenu();
    gridRef.value?.clearSort?.();
    if (type) gridRef.value?.sort?.(contextMenu.value.field, type);
}

function menuGroup() {
    addGroup(contextMenu.value.field);
    closeContextMenu();
}

function menuClearGroups() {
    clearGroups();
    closeContextMenu();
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
    document.addEventListener('click', closeContextMenu);
});

onBeforeUnmount(() => {
    resizeObserver?.disconnect();
    document.removeEventListener('click', closeContextMenu);
});

watch(totalRows, () => {
    if ((currentPage.value - 1) * pageSize.value >= totalRows.value) currentPage.value = 1;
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

:deep(.tiny-grid-body__row.group-row) {
    cursor: pointer;
}

:deep(.tiny-grid-body__row.group-row td) {
    background: #eef3fb !important;
    color: #244;
    font-weight: 600;
}

:deep(.tiny-grid-body__row.group-row .tiny-grid-cell) {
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