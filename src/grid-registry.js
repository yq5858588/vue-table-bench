const componentLoaders = {
    tabulator: () => import('./components/TabulatorGrid.vue'),
    vxe: () => import('./components/VxeTableGrid.vue'),
    elementplus: () => import('./components/ElementPlusGrid.vue'),
    arco: () => import('./components/ArcoDesignGrid.vue'),
    antd: () => import('./components/AntDesignGrid.vue'),
    tdesign: () => import('./components/TDesignGrid.vue'),
    naive: () => import('./components/NaiveUiGrid.vue'),
    layui: () => import('./components/LayuiVueGrid.vue'),
    tinyvue: () => import('./components/TinyVueGrid.vue'),
    primevue: () => import('./components/PrimeVueGrid.vue'),
    quasar: () => import('./components/QuasarGrid.vue'),
};

const libraryBooters = {
    async elementplus(app) {
        const [mod, localeMod, css] = await Promise.all([
            import('element-plus'),
            import('element-plus/es/locale/lang/zh-cn'),
            import('element-plus/dist/index.css'),
        ]);
        void css;
        app.use(mod.default, { locale: localeMod.default });
    },
    async tdesign(app) {
        const [mod, css] = await Promise.all([
            import('tdesign-vue-next'),
            import('tdesign-vue-next/es/style/index.css'),
        ]);
        void css;
        app.use(mod.default);
    },
    async vxe(app) {
        const [uiMod, tableMod, localeMod, css1, css2] = await Promise.all([
            import('vxe-pc-ui'),
            import('vxe-table'),
            import('vxe-table/es/locale/lang/zh-CN'),
            import('vxe-pc-ui/lib/style.css'),
            import('vxe-table/lib/style.css'),
        ]);
        void css1;
        void css2;
        const VxeUI = uiMod.default;
        const VxeUITable = tableMod.default;
        VxeUI.setI18n('zh-CN', localeMod.default);
        VxeUI.setLanguage('zh-CN');
        app.use(VxeUI);
        app.use(VxeUITable);
    },
    async arco() {
        await import('@arco-design/web-vue/dist/arco.css');
    },
    async antd() {
        await import('ant-design-vue/dist/reset.css');
    },
    async primevue(app) {
        const [mod, auraMod] = await Promise.all([
            import('primevue/config'),
            import('@primeuix/themes/aura'),
        ]);
        app.use(mod.default, {
            theme: { preset: auraMod.default, options: { darkModeSelector: '.app-dark' } },
        });
    },
    async quasar(app) {
        const [mod, langMod, css, icons] = await Promise.all([
            import('quasar'),
            import('quasar/lang/zh-CN'),
            import('quasar/dist/quasar.css'),
            import('@quasar/extras/material-icons/material-icons.css'),
        ]);
        void css;
        void icons;
        app.use(mod.Quasar, { lang: langMod.default, config: {} });
    },
};

const bootPromises = new Map();
const componentPromises = new Map();

export function ensureGridLibrary(id, app) {
    if (!bootPromises.has(id)) {
        const boot = libraryBooters[id];
        const promise = (boot ? boot(app) : Promise.resolve()).catch((error) => {
            bootPromises.delete(id);
            throw error;
        });
        bootPromises.set(id, promise);
    }
    return bootPromises.get(id);
}

export function loadGridComponent(id, app) {
    const loader = componentLoaders[id];
    if (!loader) return Promise.reject(new Error(`未知组件：${id}`));
    return ensureGridLibrary(id, app).then(() => {
        if (!componentPromises.has(id)) {
            const promise = loader().catch((error) => {
                componentPromises.delete(id);
                throw error;
            });
            componentPromises.set(id, promise);
        }
        return componentPromises.get(id);
    }).then((mod) => mod.default);
}

export function preloadGridComponent(id, app) {
    if (!componentLoaders[id]) return;
    ensureGridLibrary(id, app)
        .then(() => componentLoaders[id]())
        .catch(() => {});
}