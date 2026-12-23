export const DEFAULT_ROW_COUNT = 1000;
export const DEFAULT_COLUMN_COUNT = 30;
export const BENCHMARK_ROW_OPTIONS = [100, 1000, 5000];
export const BENCHMARK_COLUMN_OPTIONS = [10, 30, 100];

export let ROW_COUNT = DEFAULT_ROW_COUNT;
// 表格总列数：基准测试或日常页面统一通过 setGridSize 调整。
export let TOTAL_COLUMN_COUNT = DEFAULT_COLUMN_COUNT;

export const currencyFormat = { type: 'currency', currency: 'CNY', precision: 0 };
export const integerFormat = { type: 'fixedPoint', precision: 0 };

const surnames = ['张', '李', '王', '赵', '刘', '陈', '杨', '黄', '周', '吴'];
const givenNames = ['伟', '芳', '娜', '敏', '静', '强', '磊', '洋', '艳', '勇', '军', '杰'];
const departments = ['研发部', '市场部', '销售部', '人事部', '财务部', '运营部'];
const titles = ['前端工程师', '后端工程师', '测试工程师', '产品经理', '销售经理', '人事专员'];
const cities = ['北京', '上海', '广州', '深圳', '杭州', '成都'];

const baseColumnMeta = [
    { field: 'name', title: '姓名', type: 'string', width: 100, fixed: true },
    { field: 'department', title: '部门', type: 'string', width: 100, fixed: true },
    { field: 'title', title: '职位', type: 'string', width: 110 },
    {
        field: 'salary',
        title: '薪资',
        type: 'number',
        width: 110,
        align: 'right',
        format: 'currency',
        filterGroup: 5000,
        summary: 'avg',
    },
    {
        field: 'hireDate',
        title: '入职日期',
        type: 'date',
        width: 180,
        format: 'date',
        filterGroup: 'month',
    },
    { field: 'city', title: '城市', type: 'string', width: 100 },
    {
        field: 'active',
        title: '在职',
        type: 'boolean',
        width: 90,
        align: 'center',
        trueText: '是',
        falseText: '否',
    },
    {
        field: 'performance',
        title: '绩效分',
        type: 'number',
        width: 110,
        align: 'right',
        format: 'integer',
        filterGroup: 10,
        summary: 'avg',
    },
];

export let METRIC_COUNT = Math.max(0, TOTAL_COLUMN_COUNT - baseColumnMeta.length);
export let COLUMN_COUNT = baseColumnMeta.length + METRIC_COUNT;

function generateEmployees(rowCount, metricCount) {
    const rows = [];
    let seed = 20241127;

    function nextRandom() {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
    }

    for (let i = 0; i < rowCount; i++) {
        const row = {
            id: i + 1,
            name: `${surnames[i % surnames.length]}${givenNames[(i * 7) % givenNames.length]}`,
            department: departments[i % departments.length],
            title: titles[(i * 3) % titles.length],
            salary: 8000 + Math.floor(nextRandom() * 42000),
            hireDate: new Date(2015 + (i % 10), (i * 5) % 12, (i % 27) + 1),
            city: cities[(i * 11) % cities.length],
            active: nextRandom() > 0.15,
            performance: 60 + Math.floor(nextRandom() * 40),
        };

        for (let metric = 1; metric <= metricCount; metric++) {
            row[`metric${String(metric).padStart(2, '0')}`] = Math.floor(nextRandom() * 10000);
        }

        rows.push(row);
    }

    return rows;
}

function buildColumnMeta(metricCount) {
    return [
        ...baseColumnMeta,
        ...Array.from({ length: metricCount }, (_, index) => {
            const number = String(index + 1).padStart(2, '0');

            return {
                field: `metric${number}`,
                title: `指标 ${number}`,
                type: 'number',
                width: 110,
                align: 'right',
                format: 'integer',
                filterGroup: 1000,
            };
        }),
    ];
}

export const employees = [];
export const columnMeta = [];

/**
 * 切换整个项目共享的表格数据规模。
 * 原地修改数组，保证各组件已经持有的 employees / columnMeta 引用仍然有效。
 */
export function setGridSize(rows = DEFAULT_ROW_COUNT, columns = DEFAULT_COLUMN_COUNT) {
    const safeRows = Math.max(1, Math.floor(Number(rows) || DEFAULT_ROW_COUNT));
    const safeColumns = Math.max(baseColumnMeta.length, Math.floor(Number(columns) || DEFAULT_COLUMN_COUNT));
    const metrics = safeColumns - baseColumnMeta.length;

    ROW_COUNT = safeRows;
    TOTAL_COLUMN_COUNT = safeColumns;
    METRIC_COUNT = metrics;
    COLUMN_COUNT = baseColumnMeta.length + metrics;

    employees.splice(0, employees.length, ...generateEmployees(safeRows, metrics));
    columnMeta.splice(0, columnMeta.length, ...buildColumnMeta(metrics));

    return { rows: ROW_COUNT, columns: COLUMN_COUNT };
}

setGridSize(DEFAULT_ROW_COUNT, DEFAULT_COLUMN_COUNT);