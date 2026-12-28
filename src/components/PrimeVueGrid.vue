<template>
    <div class="prime-page bench-frame">
        <div class="grid-toolbar">
            <div class="grid-tips">
                <strong>{{ employees.length }} 行 / {{ columnMeta.length }} 列</strong>
                <span v-if="effectiveVirtualMode">虚拟滚动模式：1000 行全量渲染，只显示可视区域</span>
                <span v-else>分页模式：默认每页 50 条（可切 1000 条压测）</span>
                <span>点击列头排序</span>
                <span>右键列头：排序 / 分组</span>
                <span>分组后点 ▶ 展开 / ▼ 折叠</span>
            </div>
            <label class="mode-toggle" title="分组时自动改用分页展示，避免分组标题与虚拟滚动冲突">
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

        <div ref="hostRef" class="table-wrap" @contextmenu="onWrapperContextMenu">
            <DataTable
                :value="displayRows"
                :paginator="!effectiveVirtualMode"
                :rows="pageSize"
                :first="first"
                :rows-per-page-options="[20, 50, 100, 200, 1000]"
                :scrollable="true"
                :scroll-height="scrollHeight"
                :virtual-scroller-options="effectiveVirtualMode ? virtualScrollerOptions : undefined"
                :resizable-columns="true"
                column-resize-mode="expand"
                sort-mode="single"
                :sort-field="groupFields.length ? undefined : sortState.field"
                :sort-order="groupFields.length ? 0 : sortState.order"
                row-group-mode="subheader"
                group-rows-by="__groupKey"
                :row-class="rowClass"
                striped-rows
                show-gridlines
                size="small"
                paginator-template="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink RowsPerPageDropdown CurrentPageReport"
                current-page-report-template="第 {first} - {last} 条 / 共 {totalRecords} 条"
                @sort="onSort"
                @page="onPage"
            >
                <!-- 使用原生 subheader 分组：分组标题行由 #groupheader 渲染，marker 数据行隐藏 -->
                <template #groupheader="slotProps">
                    <span
                        v-if="slotProps.data?.__groupMeta"
                        class="pv-group-header"
                        :style="{ paddingLeft: `${(slotProps.data.__groupMeta.__depth || 0) * 18}px` }"
                        @click.stop="toggleGroup(slotProps.data.__groupMeta)"
                    >
                        <span class="pv-group-arrow">
                            {{ expandedGroups.has(slotProps.data.__groupMeta.__id) ? '▼' : '▶' }}
                        </span>
                        {{ slotProps.data.__groupMeta.__label }} | {{ slotProps.data.__groupMeta.__count }} 条 | 平均薪资 ¥{{
                            numberFormatter.format(slotProps.data.__groupMeta.__avg)
                        }}
                    </span>
                </template>

                <!-- PrimeVue DataTable 没有内置行号列，使用 body 插槽的 index 计算行号 -->
                <Column field="__rowNo" header="行号" :style="{ width: '64px' }" frozen align-frozen="left">
                    <template #body="slotProps">
                        {{ slotProps.data.__groupMarker ? '' : rowNumber(slotProps) }}
                    </template>
                </Column>
                <Column
                    v-for="meta in columnMeta"
                    :key="meta.field"
                    :field="meta.field"
                    :header="headerText(meta)"
                    :sortable="true"
                    :frozen="Boolean(meta.fixed)"
                    align-frozen="left"
                    :style="{ width: `${meta.width}px` }"
                >
                    <template #body="slotProps">
                        {{ slotProps.data.__groupMarker ? '' : formatValue(slotProps.data[meta.field], meta) }}
                    </template>
                </Column>
            </DataTable>
        </div>

        <div
            v-if="contextMenu.visible"
            class="context-menu"
            :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
            @click.stop
        >
            <button type="button" @click="menuSort(1)">升序</button>
            <button type="button" @click="menuSort(-1)">降序</button>
            <button type="button" @click="menuSort(0)">不排序</button>
            <button type="button" @click="menuGroup">通过该列分组</button>
            <button type="button" @click="menuClearGroups">取消所有分组</button>
        </div>
    </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import DataTable from 'primevue/datatable';
import Column from 'primevue/column';
import { columnMeta, employees } from '../grid-data';
import {
    buildGroupTree,
    compareValues,
    fieldFromHeaderText,
    formatValue,
} from '../grid-grouping';

const currentPage = ref(1);
const pageSize = ref(50);
const virtualMode = ref(false);
const sortState = ref({ field: '', order: 0 });
const groupFields = ref([]);
const expandedGroups = ref(new Set());
const contextMenu = ref({ visible: false, x: 0, y: 0, field: '' });
const hostRef = ref(null);
const hostHeight = ref(400);

const numberFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });
const virtualScrollerOptions = { itemSize: 36 };

const effectiveVirtualMode = computed(() => virtualMode.value && groupFields.value.length === 0);
const scrollHeight = computed(() => `${Math.max(200, hostHeight.value)}px`);
const first = computed(() => (currentPage.value - 1) * pageSize.value);

function titleOf(field) {
    return columnMeta.find((meta) => meta.field === field)?.title || field;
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

const groupTree = computed(() =>
    groupFields.value.length ? buildGroupTree(sortedRows.value, groupFields.value) : []
);

// PrimeVue 用原生 rowGroupMode="subheader" 显示分组标题：
// 每个可见分组先放一条隐藏的 marker 行（承载分组元数据并触发 subheader 渲染），
// 展开时接着放入子分组 marker 或该组数据行（数据行的 __groupKey 与父 marker 一致，避免重复标题）。
const displayRows = computed(() => {
    if (!groupFields.value.length) return sortedRows.value;

    const rows = [];
    const pushNode = (node, parentExpanded = true) => {
        if (!node.__group) {
            if (parentExpanded) rows.push(node);
            return;
        }
        const expanded = expandedGroups.value.has(node.__id);
        rows.push({
            __groupMarker: true,
            __groupKey: node.__id,
            __groupMeta: node,
            __groupPath: node.__groupPath,
            id: `__group_marker__${node.__id}`,
            __rowNo: '',
        });
        if (!expanded) return;
        const children = node.children || [];
        const hasChildGroups = children.some((child) => child?.__group);
        if (hasChildGroups) {
            children.forEach((child) => pushNode(child, true));
        } else {
            children.forEach((child) => {
                if (child?.__group) pushNode(child, true);
                else rows.push({ ...child, __groupKey: node.__id });
            });
        }
    };
    groupTree.value.forEach((node) => pushNode(node));
    return rows;
});

function rowClass(rowData) {
    return rowData?.__groupMarker ? 'group-marker' : '';
}

function rowNumber(slotProps) {
    const base = effectiveVirtualMode.value ? 0 : (currentPage.value - 1) * pageSize.value;
    return base + slotProps.index + 1;
}

function headerText(meta) {
    // 分组时关闭 PrimeVue 内部排序（否则会打乱分组 marker 的顺序），改为应用侧排序并在表头显示方向
    if (groupFields.value.length && sortState.value.field === meta.field && sortState.value.order) {
        return `${meta.title} ${sortState.value.order === 1 ? '↑' : '↓'}`;
    }
    return meta.title;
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

function toggleGroup(node) {
    if (!node?.__id) return;
    const next = new Set(expandedGroups.value);
    if (next.has(node.__id)) next.delete(node.__id);
    else next.add(node.__id);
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
    if (!headerCell || !hostRef.value?.contains(headerCell)) return;
    const field = fieldFromHeaderText(headerCell.textContent);
    if (!field) return;
    event.preventDefault();
    openContextMenu(event, field);
}

function menuSort(order) {
    sortState.value = { field: order ? contextMenu.value.field : '', order };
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
    document.addEventListener('click', closeContextMenu);
});

onBeforeUnmount(() => {
    resizeObserver?.disconnect();
    document.removeEventListener('click', closeContextMenu);
});

watch(virtualMode, () => {
    nextTick(updateHostHeight);
});

watch([groupFields, pageSize], () => {
    nextTick(updateHostHeight);
});

watch(
    () => displayRows.value.length,
    (length) => {
        if ((currentPage.value - 1) * pageSize.value >= length) currentPage.value = 1;
    }
);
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

.table-wrap :deep(.p-datatable) {
    flex: 1 1 auto;
    min-height: 0;
}

.table-wrap :deep(.p-datatable-thead > tr > th),
.table-wrap :deep(.p-datatable-thead > tr > th .p-column-title) {
    white-space: nowrap;
}

.table-wrap :deep(tr.group-marker) {
    display: none;
}

.table-wrap :deep(.p-datatable-row-group-header td) {
    padding: 0 0.5rem;
    border-bottom: 1px solid #cfd8e6;
    background: #eef3fb;
    color: #244;
    font-weight: 600;
}

.table-wrap :deep(.pv-group-header) {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: 30px;
    white-space: nowrap;
    cursor: pointer;
}

.table-wrap :deep(.pv-group-arrow) {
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