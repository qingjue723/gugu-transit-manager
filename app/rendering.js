import { toggleDrawer } from '../../../../utils.js';
import { MENU_ENTRY_ID, UI_TITLE } from '../constants.js';
import { renderApp as renderView } from '../ui.js';

function getRoot() {
    return document.getElementById('transit_hub_app');
}

function getTransitDrawer() {
    return document.getElementById('transit_hub_settings');
}

function getSettingsDrawer() {
    return document.querySelector('#extensions-settings-button');
}

export function render(state) {
    const root = getRoot();
    if (!root) {
        return;
    }

    root.innerHTML = renderView(state);
}

export function focusTransitHubSettings(syncSites) {
    const drawerHost = getSettingsDrawer();
    const drawerContent = drawerHost?.querySelector('.drawer-content');
    const drawerToggle = drawerHost?.querySelector('.drawer-toggle');
    if (drawerContent instanceof HTMLElement && drawerToggle instanceof HTMLElement && !drawerContent.classList.contains('openDrawer')) {
        drawerToggle.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }

    window.setTimeout(() => {
        const transitDrawer = getTransitDrawer();
        if (transitDrawer instanceof HTMLElement) {
            toggleDrawer(transitDrawer, true);
            transitDrawer.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        void syncSites();
    }, 80);
}

export function installMenuEntry(onClick) {
    const menu = document.getElementById('extensionsMenu');
    if (!(menu instanceof HTMLElement)) {
        window.setTimeout(() => installMenuEntry(onClick), 250);
        return;
    }

    if (document.getElementById(MENU_ENTRY_ID)) {
        return;
    }

    const button = document.createElement('div');
    button.id = MENU_ENTRY_ID;
    button.className = 'list-group-item flex-container flexGap5';
    button.innerHTML = `<div class="fa-solid fa-tower-broadcast extensionsMenuExtensionButton"></div>${UI_TITLE}`;
    button.addEventListener('click', onClick);
    menu.append(button);
}

export function getRootElement() {
    return getRoot();
}
