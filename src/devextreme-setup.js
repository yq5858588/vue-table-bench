import config from 'devextreme/core/config';
import { loadMessages, locale } from 'devextreme/localization';
import zhMessages from 'devextreme/localization/messages/zh.json';
import lightTheme from 'devextreme/dist/css/dx.light.css?url';
import lightCompactTheme from 'devextreme/dist/css/dx.light.compact.css?url';
import darkTheme from 'devextreme/dist/css/dx.dark.css?url';
import darkCompactTheme from 'devextreme/dist/css/dx.dark.compact.css?url';
import carmineTheme from 'devextreme/dist/css/dx.carmine.css?url';
import carmineCompactTheme from 'devextreme/dist/css/dx.carmine.compact.css?url';
import softBlueTheme from 'devextreme/dist/css/dx.softblue.css?url';
import softBlueCompactTheme from 'devextreme/dist/css/dx.softblue.compact.css?url';
import greenMistTheme from 'devextreme/dist/css/dx.greenmist.css?url';
import greenMistCompactTheme from 'devextreme/dist/css/dx.greenmist.compact.css?url';
import fluentLightTheme from 'devextreme/dist/css/dx.fluent.blue.light.css?url';
import fluentLightCompactTheme from 'devextreme/dist/css/dx.fluent.blue.light.compact.css?url';
import fluentDarkTheme from 'devextreme/dist/css/dx.fluent.blue.dark.css?url';
import fluentDarkCompactTheme from 'devextreme/dist/css/dx.fluent.blue.dark.compact.css?url';
import materialLightTheme from 'devextreme/dist/css/dx.material.blue.light.css?url';
import materialLightCompactTheme from 'devextreme/dist/css/dx.material.blue.light.compact.css?url';
import materialDarkTheme from 'devextreme/dist/css/dx.material.blue.dark.css?url';
import materialDarkCompactTheme from 'devextreme/dist/css/dx.material.blue.dark.compact.css?url';
import contrastTheme from 'devextreme/dist/css/dx.contrast.css?url';
import contrastCompactTheme from 'devextreme/dist/css/dx.contrast.compact.css?url';
import { licenseKey } from './devextreme-license';

export const themes = [
    { id: 'winforms-gray', label: 'WinForms Gray', url: lightTheme, compactUrl: lightCompactTheme, dark: false },
    { id: 'light', label: '浅色', url: lightTheme, compactUrl: lightCompactTheme, dark: false },
    { id: 'dark', label: '深色', url: darkTheme, compactUrl: darkCompactTheme, dark: true },
    { id: 'carmine', label: '绯红', url: carmineTheme, compactUrl: carmineCompactTheme, dark: false },
    { id: 'soft-blue', label: '柔蓝', url: softBlueTheme, compactUrl: softBlueCompactTheme, dark: false },
    { id: 'green-mist', label: '绿雾', url: greenMistTheme, compactUrl: greenMistCompactTheme, dark: false },
    { id: 'fluent-light', label: 'Fluent 浅色', url: fluentLightTheme, compactUrl: fluentLightCompactTheme, dark: false },
    { id: 'fluent-dark', label: 'Fluent 深色', url: fluentDarkTheme, compactUrl: fluentDarkCompactTheme, dark: true },
    { id: 'material-light', label: 'Material 浅色', url: materialLightTheme, compactUrl: materialLightCompactTheme, dark: false },
    { id: 'material-dark', label: 'Material 深色', url: materialDarkTheme, compactUrl: materialDarkCompactTheme, dark: true },
    { id: 'contrast', label: '高对比', url: contrastTheme, compactUrl: contrastCompactTheme, dark: true },
];

const THEME_KEY = 'devextreme-demo-theme';
const COMPACT_KEY = 'devextreme-demo-compact';

let themeLink;
let currentThemeId = 'winforms-gray';
let compactMode = true;

export function getTheme(id) {
    return themes.find((theme) => theme.id === id) || themes[0];
}

export function getCurrentThemeId() {
    return currentThemeId;
}

export function isCompactMode() {
    return compactMode;
}

export function applyTheme(id) {
    const theme = getTheme(id);
    currentThemeId = theme.id;

    if (!themeLink) {
        themeLink = document.createElement('link');
        themeLink.rel = 'stylesheet';
        themeLink.id = 'dx-active-theme';
        document.head.appendChild(themeLink);
    }

    themeLink.href = compactMode ? theme.compactUrl : theme.url;

    const root = document.documentElement;
    root.dataset.dxTheme = theme.id;
    root.dataset.dxDensity = compactMode ? 'compact' : 'standard';
    root.classList.toggle('app-dark', theme.dark);
    root.classList.toggle('app-light', !theme.dark);
    root.style.colorScheme = theme.dark ? 'dark' : 'light';

    try {
        localStorage.setItem(THEME_KEY, theme.id);
    } catch {
        // 本地存储不可用时忽略，不影响主题切换。
    }

    return theme;
}

export function setCompactMode(enabled) {
    compactMode = Boolean(enabled);

    try {
        localStorage.setItem(COMPACT_KEY, compactMode ? '1' : '0');
    } catch {
        // 本地存储不可用时忽略，不影响主题切换。
    }

    applyTheme(currentThemeId);
    return compactMode;
}

try {
    const savedThemeId = localStorage.getItem(THEME_KEY);
    const savedCompact = localStorage.getItem(COMPACT_KEY);
    compactMode = savedCompact === null ? true : savedCompact === '1';
    applyTheme(savedThemeId);
} catch {
    applyTheme('winforms-gray');
}

loadMessages(zhMessages);
locale('zh');

config({
    licenseKey
});
