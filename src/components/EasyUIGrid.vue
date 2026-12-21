<template>
    <div class="easyui-page">
        <div class="grid-toolbar">
            <div class="grid-tips">
                <strong>{{ employees.length }} 行 / {{ columnMeta.length }} 列</strong>
                <span>列头点击排序</span>
                <span>列头输入框过滤</span>
                <span>拖动列头调整顺序</span>
                <span>点列头 📌 固定 / 取消固定</span>
                <span v-if="!virtualScroll">内置分页，每页 50 条</span>
                <label
                    class="virtual-toggle"
                    title="开启后关闭分页，1000 行按 50 行一批虚拟渲染（该模式下固定列会暂时失效，避免 v3-easyui 冻结视图与虚拟滚动不同步的 bug）；关闭则走普通分页"
                >
                    <input type="checkbox" v-model="virtualScroll" />
                    虚拟滚动（全量 1000 行）
                </label>
            </div>
        </div>

        <div class="group-panel">
            <span class="group-panel-label">分组面板</span>
            <span class="group-panel-empty">
                EasyUI 的 groupField 在本版本下会导致表格渲染为空，分组功能不可用
            </span>
        </div>

        <div ref="wrapRef" class="table-wrap">
            <DataGrid
                :key="virtualScroll ? 'easyui-virtual' : 'easyui-paged'"
                ref="gridRef"
                :data="gridRows"
                :row-height="32"
                :virtual-scroll="virtualScroll"
                striped
                border
                :show-footer="true"
                :footer-data="footerData"
                :filterable="true"
                :column-resizing="true"
                :column-moving="true"
                :multi-sort="true"
                :pagination="!virtualScroll"
                :page-size="pageSize"
                :page-list="[20, 50, 100, 200, 1000]"
                :total="employees.length"
                page-position="bottom"
                :style="{ height: gridHeight + 'px' }"
            >
                <GridColumn
                    field="__rowNo"
                    title="行号"
                    :width="64"
                    align="right"
                    :sortable="false"
                    :filterable="false"
                    :frozen="!virtualScroll"
                >
                    <template #body="scope">{{ scope.rowIndex + 1 }}</template>
                </GridColumn>
                <GridColumn
                    v-for="col in columns"
                    :key="col.field + (col.fixed ? '-f' : '')"
                    :field="col.field"
                    :title="col.title"
                    :width="col.width"
                    :sortable="true"
                    :frozen="col.fixed && !virtualScroll"
                    :align="col.align"
                    :filterable="true"
                >
                    <template #header>
                        <div class="easyui-header-cell">
                            <span>{{ col.title }}</span>
                            <span class="winforms-handles">
                                <span
                                    class="pin-handle"
                                    @click.stop="toggleFrozen(col.field)"
                                    title="固定 / 取消固定列"
                                >📌</span>
                            </span>
                        </div>
                    </template>
                    <template #body="scope">
                        {{ formatCell(scope.row, col) }}
                    </template>
                </GridColumn>
            </DataGrid>
        </div>
    </div>
</template>

<script setup>
import { computed, onActivated, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { DataGrid, GridColumn } from 'v3-easyui';
import { columnMeta, employees } from '../grid-data';

const gridRef = ref(null);
const wrapRef = ref(null);
const virtualScroll = ref(false);
// 分页模式下每页 50 条；虚拟滚动模式下 50 是每批渲染行数（EasyUI 的 pageSize 同时充当虚拟分片大小）
const pageSize = ref(50);
const gridHeight = ref(400);
// 冻结列状态：columns 是 computed，不能直接改它的结果，必须用独立状态承载。
const frozenFields = ref(new Set(columnMeta.filter((meta) => meta.fixed).map((meta) => meta.field)));

// EasyUI 会往行对象上写 _rowIndex 等内部字段，必须用副本喂给它，
// 否则会污染 grid-data 里其他 tab 共用的 employees。
const gridRows = ref(employees.map((row) => ({ ...row })));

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

function formatCell(row, col) {
    const value = row[col.field];
    if (col.type === 'number') return formatNumber(value, col);
    if (col.type === 'date') return formatDate(value);
    if (col.type === 'boolean') return value ? '是' : '否';
    return value;
}

const columns = computed(() =>
    columnMeta.map((meta) => ({
        field: meta.field,
        title: meta.title,
        width: meta.width,
        fixed: frozenFields.value.has(meta.field),
        align: meta.align || 'left',
        type: meta.type,
        format: meta.format,
    }))
);

const totalSalary = employees.reduce((sum, row) => sum + row.salary, 0);
const averageSalary = Math.round(totalSalary / employees.length);
const averagePerformance = (
    employees.reduce((sum, row) => sum + row.performance, 0) / employees.length
).toFixed(1);

const footerData = computed(() => [
    {
        name: `共 ${numberFormatter.format(employees.length)} 条`,
        salary: `平均 ¥${numberFormatter.format(averageSalary)} / 合计 ¥${numberFormatter.format(totalSalary)}`,
        performance: `平均 ${averagePerformance}`,
    },
]);

function toggleFrozen(field) {
    const next = new Set(frozenFields.value);
    if (next.has(field)) next.delete(field);
    else next.add(field);
    frozenFields.value = next;
}

async function updateGridHeight() {
    await new Promise((r) => requestAnimationFrame(r));
    const el = wrapRef.value;
    if (el && el.clientHeight > 0) {
        gridHeight.value = Math.max(200, el.clientHeight);
    }
}

let resizeObserver;

onMounted(() => {
    updateGridHeight();
    resizeObserver = new ResizeObserver(updateGridHeight);
    resizeObserver.observe(wrapRef.value);
});

onActivated(() => updateGridHeight());

onBeforeUnmount(() => {
    resizeObserver?.disconnect();
});

watch([pageSize, virtualScroll], () => {
    updateGridHeight();
});
</script>

<style scoped>
.easyui-page {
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

.virtual-toggle {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    cursor: pointer;
    font-size: 13px;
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

.easyui-header-cell {
    display: flex;
    align-items: center;
    gap: 4px;
    width: 100%;
}

.winforms-handles {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin-left: auto;
    font-weight: 400;
}

.pin-handle {
    cursor: pointer;
    color: #666;
    font-size: 12px;
    line-height: 14px;
}
</style>
