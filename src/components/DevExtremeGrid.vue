<template>
    <div class="grid-page">
        <div class="grid-toolbar">
            <div class="grid-tips">
                <strong>{{ employees.length }} 行 / {{ columnMeta.length }} 列</strong>
                <span>点击列头三角过滤</span>
                <span>拖动列头调整顺序</span>
                <span>右键列头固定 / 取消固定</span>
                <span>把列头拖到分组面板进行分组</span>
            </div>
            <div class="theme-controls">
                <DxButton class="density-button" :text="compactMode ? '紧凑：开' : '紧凑：关'"
                    :type="compactMode ? 'default' : 'normal'" styling-mode="contained" @click="toggleCompactMode" />
                <DxDropDownButton class="theme-button" :items="themeItems" :text="`主题：${currentTheme.label}`"
                    styling-mode="contained" type="default" @item-click="onThemeItemClick" />
            </div>
        </div>
        <div ref="gridWrap" class="grid">
            <DxDataGrid :data-source="employees" key-expr="id" :width="'100%'" :height="'100%'" :show-borders="true"
                :show-column-lines="true" :show-row-lines="true" :row-alternation-enabled="true"
                :hover-state-enabled="true" :column-auto-width="false" :column-width="120"
                :allow-column-reordering="true" :allow-column-resizing="true" column-resizing-mode="widget"
                :cache-enabled="true" no-data-text="暂无数据" @content-ready="refreshRowNumbers">
                <DxSorting mode="multiple" :show-sort-indexes="true" ascending-text="升序" descending-text="降序"
                    clear-text="不排序" />
                <DxHeaderFilter :visible="true" :allow-search="true" :allow-select-all="true" :height="460" />
                <DxGroupPanel :visible="true" :allow-column-dragging="true" empty-panel-text="将列标题拖到此处进行分组" />
                <DxGrouping :auto-expand-all="false" :context-menu-enabled="true" />
                <DxColumnFixing :enabled="true" :texts="{
                    fix: '固定列',
                    unfix: '取消固定',
                    leftPosition: '固定到左侧',
                    rightPosition: '固定到右侧',
                }" />
                <DxPaging :enabled="false" />
                <DxScrolling mode="virtual" column-rendering-mode="virtual" row-rendering-mode="virtual"
                    :use-native="false" show-scrollbar="always" />
                <DxColumn caption="行号" :width="64" alignment="right" :allow-sorting="false"
                    :allow-grouping="false" :allow-filtering="false" :allow-header-filtering="false"
                    :fixed="true" fixed-position="left" cell-template="rowNumberCell" />
                <DxColumn v-for="col in columns" :key="col.dataField" :data-field="col.dataField" :caption="col.caption"
                    :data-type="col.dataType" :width="col.width" :alignment="col.alignment" :format="col.format"
                    :fixed="col.fixed" :fixed-position="col.fixedPosition" :allow-fixing="true" :allow-grouping="true"
                    :allow-header-filtering="true" :allow-sorting="true" :header-filter="col.headerFilter"
                    :true-text="col.trueText" :false-text="col.falseText" />
                <DxSummary>
                    <DxTotalItem column="name" summary-type="count" display-format="共 {0} 条" />
                    <DxTotalItem column="salary" summary-type="avg" :value-format="currencyFormat"
                        display-format="平均 {0}" />
                    <DxTotalItem column="salary" summary-type="sum" :value-format="currencyFormat"
                        display-format="合计 {0}" />
                    <DxTotalItem column="performance" summary-type="avg" display-format="平均 {0}" />
                    <DxGroupItem column="name" summary-type="count" display-format="共 {0} 条" />
                    <DxGroupItem column="salary" summary-type="avg" :value-format="currencyFormat"
                        display-format="平均 {0}" />
                </DxSummary>
                <template #rowNumberCell>
                    <span class="dx-rowno"></span>
                </template>
            </DxDataGrid>
        </div>
    </div>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue';
import DxDataGrid, {
    DxColumn,
    DxColumnFixing,
    DxGrouping,
    DxGroupItem,
    DxGroupPanel,
    DxHeaderFilter,
    DxPaging,
    DxScrolling,
    DxSorting,
    DxSummary,
    DxTotalItem,
} from 'devextreme-vue/data-grid';
import DxButton from 'devextreme-vue/button';
import DxDropDownButton from 'devextreme-vue/drop-down-button';
import {
    applyTheme,
    getCurrentThemeId,
    getTheme,
    isCompactMode,
    setCompactMode,
    themes,
} from '../devextreme-setup';
import { columnMeta, currencyFormat, employees, integerFormat } from '../grid-data';

const currentThemeId = ref(getCurrentThemeId());
const currentTheme = computed(() => getTheme(currentThemeId.value));
const compactMode = ref(isCompactMode());
const themeItems = themes.map((theme) => ({ id: theme.id, text: theme.label }));

// DevExtreme DataGrid 没有内置行号列（无 rowNumber 列类型），只能自定义一列。
// 虚拟滚动下 cellTemplate 里的 data.rowIndex / data.row.rowIndex / getRowIndexByKey()
// 都只是当前虚拟窗口内的局部索引（底部会退化成 1..19）。
// DevExtreme 自己会把全局行号写到每行的 aria-rowindex 上（局部索引 + getRowIndexOffset()），
// 所以这里在每次内容就绪后，用 aria-rowindex 回填行号单元格，保证滚到底显示 981..1000。
const gridWrap = ref(null);

function fillRowNumbers() {
    const root = gridWrap.value;
    if (!root) return;
    root.querySelectorAll('.dx-datagrid-rowsview .dx-data-row[aria-rowindex]').forEach((row) => {
        const cell = row.querySelector('.dx-rowno');
        if (cell) cell.textContent = row.getAttribute('aria-rowindex');
    });
}

function refreshRowNumbers() {
    nextTick(() => {
        fillRowNumbers();
        requestAnimationFrame(fillRowNumbers);
        setTimeout(fillRowNumbers, 120);
    });
}

function onThemeItemClick(event) {
    currentThemeId.value = applyTheme(event.itemData.id).id;
}

function toggleCompactMode() {
    compactMode.value = setCompactMode(!compactMode.value);
}

function devExtremeFormat(meta) {
    if (meta.format === 'currency') return currencyFormat;
    if (meta.format === 'integer') return integerFormat;
    if (meta.format === 'date') return { type: 'date', format: 'yyyy-MM-dd HH:mm:ss' };
    return undefined;
}

const columns = columnMeta.map((meta) => ({
    dataField: meta.field,
    caption: meta.title,
    dataType: meta.type,
    width: meta.width,
    alignment: meta.align,
    fixed: meta.fixed,
    fixedPosition: meta.fixed ? 'left' : undefined,
    format: devExtremeFormat(meta),
    headerFilter: meta.filterGroup === undefined ? {} : { groupInterval: meta.filterGroup },
    trueText: meta.trueText,
    falseText: meta.falseText,
}));
</script>

<style scoped>
.grid-page {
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
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 18px;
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

.theme-controls {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 0 0 auto;
}

.density-button {
    width: 100px;
}

.theme-button {
    width: 180px;
}

.grid {
    flex: 1 1 auto;
    min-height: 0;
}
</style>
