import { Popup, POPUP_RESULT } from '../../../../popup.js';
import { switchConnectionProfile } from '../connection-profile.js';
import { UI_TITLE } from '../constants.js';
import { getCurrentSite, getSite } from './state.js';

const CREATE_PROFILE_FIELD_VALUES = new Set(['API', 'Server URL', 'Model', 'Prompt Post-Processing', 'Secret']);
const CREATE_PROFILE_POPUP_DELAY_MS = 80;
const CREATE_PROFILE_POPUP_ATTEMPTS = 20;

function sleep(ms) {
    return new Promise(resolve => window.setTimeout(resolve, ms));
}

function getCreateProfilePopup() {
    return Array.from(document.querySelectorAll('.popup'))
        .reverse()
        .find(node => node.querySelector('input[name="exclude"]'));
}

function applyCreateProfileFieldPreset(popup) {
    const inputs = popup.querySelectorAll('input[name="exclude"]');
    if (!inputs.length) {
        return false;
    }

    for (const input of inputs) {
        if (!(input instanceof HTMLInputElement)) {
            continue;
        }

        const shouldCheck = CREATE_PROFILE_FIELD_VALUES.has(String(input.value || ''));
        if (input.checked === shouldCheck) {
            continue;
        }

        input.checked = shouldCheck;
        input.dispatchEvent(new Event('input', { bubbles: true }));
    }

    return true;
}

export async function openCreateConnectionProfileDialog() {
    const createButton = document.getElementById('create_connection_profile');
    if (!(createButton instanceof HTMLElement)) {
        throw new Error('未找到酒馆的新建配置入口。');
    }

    createButton.click();

    for (let attempt = 0; attempt < CREATE_PROFILE_POPUP_ATTEMPTS; attempt++) {
        await sleep(CREATE_PROFILE_POPUP_DELAY_MS);
        const popup = getCreateProfilePopup();
        if (!popup) {
            continue;
        }

        if (applyCreateProfileFieldPreset(popup)) {
            globalThis.toastr?.success?.('已按默认项勾选，可直接保存', UI_TITLE, { timeOut: 1400 });
            return;
        }
    }
}

async function confirmTemporaryProfileSwitch(site) {
    if (!site?.isCurrentOnly) {
        return true;
    }

    const result = await Popup.show.confirm(
        '当前是临时配置',
        '如果现在直接切换，这条临时配置会从中转管理面板消失。建议先保存成 API 连接配置。',
        {
            okButton: '继续切换',
            cancelButton: '取消',
            customButtons: [{
                text: '先保存',
                result: POPUP_RESULT.CUSTOM1,
                classes: ['menu_button'],
            }],
        },
    );

    if (result === POPUP_RESULT.CUSTOM1) {
        await openCreateConnectionProfileDialog();
        return false;
    }

    return result === POPUP_RESULT.AFFIRMATIVE;
}

export async function saveCurrentProfileAsConnectionProfile(siteKey, syncSites) {
    await syncSites();
    const site = getSite(siteKey);
    if (!site?.isCurrentOnly) {
        throw new Error('当前不是临时配置。');
    }

    await openCreateConnectionProfileDialog();
}

export async function switchSiteProfile(siteKey, profileId, syncSites) {
    await syncSites();
    const site = getSite(siteKey);
    if (!site) {
        return;
    }

    const profile = site.linkedProfiles.find(item => item.id === profileId);
    if (!profile) {
        throw new Error('站点未绑定这个配置。');
    }

    const confirmed = await confirmTemporaryProfileSwitch(getCurrentSite());
    if (!confirmed) {
        return;
    }

    await switchConnectionProfile(profileId);
    await syncSites();
    globalThis.toastr?.success?.(`已切换到 ${profile.name}`, UI_TITLE, { timeOut: 1200 });
}
