<template>
    <div class="quasar-page bench-frame">
        <div class="grid-toolbar">
            <div class="grid-tips">
                <strong>{{ employees.length }} 行 / {{ columnMeta.length }} 列</strong>
                <span v-if="virtualMode">虚拟滚动模式：1000 行全量渲染，只显示可视区域</span>
                <span v-else>内置分页，默认每页 50 条（可切 1000 条压测）</span>
                <span>点击列头排序</span>
                <span>右键列头：排序 / 分组</span>
                <span>分组后点 ▶ 展开 / ▼ 折叠</span>
            </div>
            <label class="mode-toggle">
                <input v-model="virtualMode" type="checkbox" @change="onModeChange" />
                虚拟滚动
            </label>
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

        <div ref="hostRef" class="table-wrap quasar-host" @contextmenu="onWrapperContextMenu">
            <q-table
                v-model:pagination="pagination"
                class="quasar-table"
                :rows="displayRows"
                :columns="columns"
                :sort-method="sortMethod"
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
                <!-- QTable 没有内置合并行，用 body 插槽自行渲染分组行（整行 colspan）与数据行 -->
                <template #body="props">
                    <q-tr v-if="props.row.__group" :props="props" class="group-row">
                        <q-td :colspan="props.cols.length" class="group-cell">
                            <!-- QTd 是渲染函数组件，不会透传 click 监听，因此把点击事件放在单元格内的原生 div 上 -->
                            <div class="group-hit" @click.stop="toggleGroup(props.row)">
                                <span
                                    class="group-arrow"
                                    :style="{ marginLeft: `${(props.row.__depth || 0) * 18}px` }"
                                >
                                    {{ expandedGroups.has(props.row.__id) ? '▼' : '▶' }}
                                </span>
                                <span class="group-text">
                                    {{ props.row.__label }} | {{ props.row.__count }} 条 | 平均薪资 ¥{{
                                        numberFormatter.format(props.row.__avg)
                                    }}
                                </span>
                            </div>
                        </q-td>
                    </q-tr>
                    <q-tr v-else :props="props">
                        <q-td key="__rowNo" :props="props" :col-name="'__rowNo'" class="rowno-cell">
                            {{ props.rowIndex + 1 }}
                        </q-td>
                        <q-td
                            v-for="col in props.cols.slice(1)"
                            :key="col.name"
                            :props="props"
                            :col-name="col.name"
                        >
                            {{ col.value }}
                        </q-td>
                    </q-tr>
                </template>
            </q-table>
        </div>

        <div
            v-if="contextMenu.visible"
            class="context-menu"
            :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
            @click.stop
        >
            <button type="button" @click="menuSort(false)">升序</button>
            <button type="button" @click="menuSort(true)">降序</button>
            <button type="button" @click="menuClearSort">不排序</button>
            <button type="button" @click="menuGroup">通过该列分组</button>
            <button type="button" @click="menuClearGroups">取消所有分组</button>
        </div>
    </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { QTable, QTd, QTr } from 'quasar';
import { columnMeta, employees } from '../grid-data';
import {
    buildGroupRows,
    compareValues,
    fieldFromHeaderText,
    formatValue,
    visibleGroupRows,
} from '../grid-grouping';

const virtualMode = ref(false);
const savedPageSize = ref(50);
const groupFields = ref([]);
const expandedGroups = ref(new Set());
const contextMenu = ref({ visible: false, x: 0, y: 0, field: '' });
const hostRef = ref(null);

const numberFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });

const pagination = ref({
    page: 1,
    rowsPerPage: 50,
    sortBy: null,
    descending: false,
});

function titleOf(field) {
    return columnMeta.find((meta) => meta.field === field)?.title || field;
}

const columns = computed(() => [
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
]);

// 未分组时走 QTable 原生排序；分组时保留应用侧已按组排好的顺序，不让 QTable 再打散分组行
function sortMethod(data, sortBy, descending) {
    if (groupFields.value.length) return data;
    const meta = columnMeta.find((item) => item.field === sortBy);
    if (!meta) return data;
    const dir = descending ? -1 : 1;
    return data.slice().sort((a, b) => compareValues(a[meta.field], b[meta.field]) * dir);
}

const sortedRows = computed(() => {
    const { sortBy, descending } = pagination.value;
    const meta = columnMeta.find((item) => item.field === sortBy);
    if (!meta) return employees;
    const dir = descending ? -1 : 1;
    const result = employees.slice();
    result.sort((a, b) => compareValues(a[meta.field], b[meta.field]) * dir);
    return result;
});

const displayRows = computed(() => {
    if (!groupFields.value.length) return employees;
    return visibleGroupRows(buildGroupRows(sortedRows.value, groupFields.value), expandedGroups.value);
});

function onModeChange() {
    if (virtualMode.value) {
        savedPageSize.value = pagination.value.rowsPerPage || 50;
        pagination.value = { ...pagination.value, page: 1, rowsPerPage: 0 };
    } else {
        pagination.value = { ...pagination.value, page: 1, rowsPerPage: savedPageSize.value || 50 };
    }
}

function addGroup(field) {
    if (!columnMeta.some((meta) => meta.field === field) || groupFields.value.includes(field)) return;
    groupFields.value.push(field);
    expandedGroups.value = new Set();
    pagination.value = { ...pagination.value, page: 1 };
}

function removeGroup(field) {
    groupFields.value = groupFields.value.filter((item) => item !== field);
    expandedGroups.value = new Set();
    pagination.value = { ...pagination.value, page: 1 };
}

function clearGroups() {
    groupFields.value = [];
    expandedGroups.value = new Set();
    pagination.value = { ...pagination.value, page: 1 };
}

function toggleGroup(row) {
    if (!row?.__group) return;
    const next = new Set(expandedGroups.value);
    if (next.has(row.__id)) next.delete(row.__id);
    else next.add(row.__id);
    expandedGroups.value = next;
    pagination.value = { ...pagination.value, page: 1 };
}

function openContextMenu(event, field) {
    contextMenu.value = { visible: true, x: event.clientX, y: event.clientY, field };
}

function closeContextMenu() {
    contextMenu.value.visible = false;
}

function onWrapperContextMenu(event) {
    const headerCell = event.target.closest('th');
    if (!headerCell || !hostRef.value?.contains(headerCell)) return;
    const field = fieldFromHeaderText(headerCell.textContent);
    if (!field) return;
    event.preventDefault();
    openContextMenu(event, field);
}

function menuSort(descending) {
    pagination.value = {
        ...pagination.value,
        sortBy: contextMenu.value.field,
        descending,
        page: 1,
    };
    closeContextMenu();
}

function menuClearSort() {
    pagination.value = { ...pagination.value, sortBy: null, descending: false, page: 1 };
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

watch(
    [() => pagination.value.sortBy, () => pagination.value.descending],
    () => {
        // 只在页码确实不在第一页时才写回，避免无条件替换 pagination 导致 watcher 自触发死循环
        if (pagination.value.page !== 1) {
            pagination.value = { ...pagination.value, page: 1 };
        }
    }
);

watch(
    () => displayRows.value.length,
    (length) => {
        const rowsPerPage = pagination.value.rowsPerPage;
        if (rowsPerPage > 0 && (pagination.value.page - 1) * rowsPerPage >= length) {
            pagination.value = { ...pagination.value, page: 1 };
        }
    }
);

onMounted(() => document.addEventListener('click', closeContextMenu));
onBeforeUnmount(() => document.removeEventListener('click', closeContextMenu));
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

.quasar-host :deep(tr.group-row td.group-cell) {
    padding: 4px 8px;
    background: #eef3fb !important;
    color: #244;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
}

.quasar-host :deep(.group-hit) {
    display: flex;
    align-items: center;
    min-height: 28px;
    cursor: pointer;
}

.quasar-host :deep(.group-arrow) {
    display: inline-block;
    margin-right: 4px;
    font-size: 11px;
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