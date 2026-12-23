import {createApp} from "vue";
import ElementPlus from "element-plus";
import TDesign from "tdesign-vue-next";
import zhCn from "element-plus/es/locale/lang/zh-cn";
import VxeUI from "vxe-pc-ui";
import VxeUITable from "vxe-table";
import zhCN from "vxe-table/es/locale/lang/zh-CN";
import PrimeVue from "primevue/config";
import Aura from "@primeuix/themes/aura";
import {Quasar} from "quasar";
import quasarLangZhCN from "quasar/lang/zh-CN";
import "ant-design-vue/dist/reset.css";
import "@arco-design/web-vue/dist/arco.css";
import "element-plus/dist/index.css";
import "tdesign-vue-next/es/style/index.css";
import "vxe-pc-ui/lib/style.css";
import "vxe-table/lib/style.css";
import "quasar/dist/quasar.css";
import "@quasar/extras/material-icons/material-icons.css";
import "./style.css";
import "./grid-frame.css";
import App from "./App.vue";

VxeUI.setI18n("zh-CN", zhCN);
VxeUI.setLanguage("zh-CN");

createApp(App)
    .use(VxeUI)
    .use(VxeUITable)
    .use(ElementPlus, {locale: zhCn})
    .use(TDesign)
    .use(PrimeVue, {theme: {preset: Aura, options: {darkModeSelector: ".app-dark"}}})
    .use(Quasar, {lang: quasarLangZhCN, config: {}})
    .mount("#app");