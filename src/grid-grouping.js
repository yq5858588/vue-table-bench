import { columnMeta } from './grid-data';

const numberFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });

export function formatNumber(value, meta = {}) {
    if (value === null || typeof value === 'undefined' || value === '') return '';
    if (meta.format === 'currency') return `¥${numberFormatter.format(Number(value))}`;
    return numberFormatter.format(Number(value));
}

export function formatDate(value) {
    if (!value) return '';
    const date = value instanceof Date ? value : new Date(value);
    const pad = (part) => String(part).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function formatValue(value, meta = {}) {
    if (meta.type === 'number') return formatNumber(value, meta);
    if (meta.type === 'date') return formatDate(value);
    if (meta.type === 'boolean') return value ? '是' : '否';
    return value;
}

export function formatGroupValue(value) {
    if (value instanceof Date) return formatDate(value);
    if (typeof value === 'boolean') return value ? '是' : '否';
    return String(value);
}

export function compareValues(a, b) {
    if (a instanceof Date || b instanceof Date) return new Date(a) - new Date(b);
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return formatGroupValue(a).localeCompare(formatGroupValue(b), 'zh-CN');
}

export function fieldTitle(field) {
    const meta = columnMeta.find((item) => item.field === field);
    if (meta) return meta.title;
    if (/^metric\d+$/.test(field)) return `指标 ${field.slice(6)}`;
    return field;
}

export function metaOf(field) {
    return (
        columnMeta.find((item) => item.field === field) || {
            field,
            title: fieldTitle(field),
            type: 'number',
        }
    );
}

export function fieldTitlesMap() {
    return Object.fromEntries(columnMeta.map((meta) => [meta.field, meta.title]));
}

export function groupPathId(path) {
    return path.map(({ field, key }) => `${field}:${key}`).join('/');
}

export function groupSummaryText(node, averageText = true) {
    const avg = `平均薪资 ¥${numberFormatter.format(node.__avg)}`;
    return averageText
        ? `${node.__label}  |  ${node.__count} 条  |  ${avg}`
        : `${node.__label}  |  ${node.__count} 条`;
}

/**
 * 生成扁平分组的展示行：分组标题行（__group: true）+ 原始数据行（带 __groupPath）。
 * 适用于支持整行合并的表格（Element / Arco / AntD / TDesign / Layui / TinyVue / Quasar）。
 */
export function buildGroupRows(data, fields, parents = []) {
    if (!fields.length) {
        return parents.length ? data.map((row) => ({ ...row, __groupPath: parents })) : data;
    }

    const field = fields[0];
    const groups = new Map();

    data.forEach((row) => {
        const key = formatGroupValue(row[field]);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(row);
    });

    const result = [];
    groups.forEach((rows, key) => {
        const groupPath = [...parents, { field, key }];
        const id = groupPathId(groupPath);
        const totalSalary = rows.reduce((sum, row) => sum + Number(row.salary || 0), 0);
        result.push({
            __group: true,
            id: `__group__${id}`,
            __id: id,
            __field: field,
            __key: key,
            __label: `${fieldTitle(field)}：${key}`,
            __count: rows.length,
            __avg: rows.length ? Math.round(totalSalary / rows.length) : 0,
            __depth: parents.length,
            __groupPath: parents,
        });
        result.push(...buildGroupRows(rows, fields.slice(1), groupPath));
    });

    return result;
}

export function isVisiblePath(path, expandedGroups) {
    return (path || []).every((_segment, index) => expandedGroups.has(groupPathId(path.slice(0, index + 1))));
}

export function visibleGroupRows(rows, expandedGroups) {
    return rows.filter((row) => isVisiblePath(row.__groupPath, expandedGroups));
}

/**
 * 生成层级分组树（适用于树形数据表格，如 Naive UI）。
 * 分组节点的 children 在还有下一级分组时是子分组节点，否则是对应的原始数据行。
 */
export function buildGroupTree(data, fields, parents = [], depth = 0) {
    if (!fields.length) {
        return data.map((row) => ({ ...row, __groupPath: parents }));
    }

    const field = fields[0];
    const groups = new Map();

    data.forEach((row) => {
        const key = formatGroupValue(row[field]);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(row);
    });

    return [...groups.entries()].map(([key, rows]) => {
        const groupPath = [...parents, { field, key }];
        const id = groupPathId(groupPath);
        const totalSalary = rows.reduce((sum, row) => sum + Number(row.salary || 0), 0);
        const node = {
            __group: true,
            id: `__group__${id}`,
            __id: id,
            __field: field,
            __key: key,
            __label: `${fieldTitle(field)}：${key}`,
            __count: rows.length,
            __avg: rows.length ? Math.round(totalSalary / rows.length) : 0,
            __depth: depth,
            __groupPath: parents,
        };
        node.children = buildGroupTree(rows, fields.slice(1), groupPath, depth + 1);
        return node;
    });
}

export function groupRowText(row, expandedGroups) {
    const arrow = expandedGroups.has(row.__id) ? '▼' : '▶';
    const indent = '　'.repeat(row.__depth || 0);
    return `${indent}${arrow} ${groupSummaryText(row)}`;
}

/**
 * 表格的表头单元格文本反查列字段，用于统一实现表头右键菜单。
 */
export function fieldFromHeaderText(text) {
    const clean = String(text || '')
        .replace(/[▤📌▲▼↑↓]/g, '')
        .replace(/\s+/g, '')
        .trim();
    if (!clean) return '';
    const matched = columnMeta.find((meta) => clean.includes(String(meta.title).replace(/\s+/g, '')));
    return matched?.field || '';
}