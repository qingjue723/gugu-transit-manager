import { eventSource, event_types } from '../../../../events.js';
import { getRootElement } from './rendering.js';
import { getSite, isSiteDirty, setSiteDirty, state } from './state.js';

function openUrl(url) {
    if (url) {
        window.open(url, '_blank', 'noopener,noreferrer');
    }
}

function buildMetaPayload(form) {
    const data = new FormData(form);
    const has = name => form.elements.namedItem(name) != null;
    const text = name => String(data.get(name) || '').trim();
    const payload = {};

    if (has('adapterId')) payload.adapterId = text('adapterId');
    if (has('group')) payload.group = text('group');
    if (has('note')) payload.note = text('note');
    if (has('homepage')) payload.homepage = text('homepage');
    if (has('refreshBaseUrl')) payload.refreshBaseUrl = text('refreshBaseUrl');
    if (has('benefit')) payload.benefit = text('benefit');
    if (has('status')) payload.status = text('status');
    if (has('source')) payload.source = text('source');
    if (has('panelAccessToken')) payload.panelAccessToken = text('panelAccessToken');
    if (has('panelUserId')) payload.panelUserId = text('panelUserId');
    if (has('enableIntervalRefresh')) {
        payload.autoRefreshMode = data.get('enableIntervalRefresh') === 'on' ? 'interval' : 'manual';
    }
    if (has('autoRefreshIntervalMinutes')) payload.autoRefreshIntervalMinutes = text('autoRefreshIntervalMinutes');
    if (has('lowBalanceAlertThreshold')) payload.lowBalanceAlertThreshold = text('lowBalanceAlertThreshold');

    return payload;
}

function buildPendingApplyToast(pendingApply) {
    if (pendingApply?.frontendRefresh && pendingApply?.backendRestart) {
        return '前端已更新，刷新页面即可；后端已更新，重启酒馆后生效。';
    }
    if (pendingApply?.frontendRefresh) {
        return '前端已更新，刷新页面后生效。';
    }
    if (pendingApply?.backendRestart) {
        return '后端已更新，重启酒馆后生效。';
    }
    return '';
}

function confirmDiscardIfDirty(siteKey, uiTitle) {
    if (!siteKey || !isSiteDirty(siteKey)) {
        return true;
    }

    const confirmed = window.confirm('设置还没有保存，返回后会丢失本次修改。确定继续吗？');
    if (confirmed) {
        setSiteDirty(siteKey, false);
        return true;
    }

    globalThis.toastr?.warning?.('请先保存设置。', uiTitle, { timeOut: 1600 });
    return false;
}

export function createEventController(deps) {
    const {
        render,
        saveSiteMeta,
        saveSiteState,
        syncSites,
        refreshAllSites,
        refreshSite,
        detectSiteType,
        hasAboutUpdates,
        hasPendingApply,
        loadAboutStatus,
        checkAboutUpdates,
        updateAboutProject,
        toggleErrorMute,
        togglePinned,
        saveCurrentProfileAsConnectionProfile,
        copyRequestBody,
        switchSiteProfile,
    } = deps;

    async function handleAction(action, button, uiTitle) {
        const siteKey = button.dataset.siteKey || state.selectedSiteKey || '';
        const site = getSite(siteKey);

        if (action === 'open-about') {
            state.selectedSiteKey = '';
            state.showAbout = true;
            render(state);
            await loadAboutStatus().catch(() => null);
            return;
        }

        if (action === 'manage-project-updates') {
            const pendingApply = state.aboutStatus?.pendingApply || null;
            if (hasPendingApply(pendingApply)) {
                globalThis.toastr?.success?.(buildPendingApplyToast(pendingApply), uiTitle, { timeOut: 2600 });
                return;
            }

            const updates = state.aboutStatus?.updates || null;
            if (!hasAboutUpdates(updates)) {
                const checked = await checkAboutUpdates();
                if (hasAboutUpdates(checked)) {
                    globalThis.toastr?.success?.('已检查到新版本，可以直接更新。', uiTitle, { timeOut: 1600 });
                    return;
                }

                globalThis.toastr?.success?.('已是最新。', uiTitle, { timeOut: 1400 });
                return;
            }

            const result = await updateAboutProject();
            const frontendUpdated = result?.frontend?.updated === true;
            const backendUpdated = result?.backend?.updated === true;
            if (backendUpdated && frontendUpdated) {
                globalThis.toastr?.success?.('前端扩展已更新，刷新页面即可；后端插件已更新，需重启酒馆。', uiTitle, { timeOut: 2800 });
                return;
            }
            if (backendUpdated) {
                globalThis.toastr?.success?.('后端插件已更新，需重启酒馆后生效。', uiTitle, { timeOut: 2400 });
                return;
            }
            if (frontendUpdated) {
                globalThis.toastr?.success?.('前端扩展已更新，刷新页面即可生效。', uiTitle, { timeOut: 2200 });
                return;
            }

            globalThis.toastr?.success?.('已是最新。', uiTitle, { timeOut: 1400 });
            return;
        }

        if (action === 'open-external') {
            openUrl(String(button.dataset.url || '').trim());
            return;
        }

        if (action === 'refresh-all') {
            await refreshAllSites();
            return;
        }

        if (action === 'back-home') {
            if (!confirmDiscardIfDirty(state.selectedSiteKey, uiTitle)) {
                return;
            }
            state.selectedSiteKey = '';
            state.showAbout = false;
            state.detailTab = 'overview';
            render(state);
            return;
        }

        if (action === 'switch-tab') {
            if (state.detailTab === 'settings' && button.dataset.tab !== 'settings' && !confirmDiscardIfDirty(state.selectedSiteKey, uiTitle)) {
                return;
            }
            state.detailTab = String(button.dataset.tab || 'overview');
            render(state);
            return;
        }

        if (action === 'switch-home-group') {
            state.homeGroup = String(button.dataset.groupId || '__all__');
            render(state);
            return;
        }

        if (!site) {
            return;
        }

        if (action === 'open-detail') {
            state.showAbout = false;
            state.selectedSiteKey = site.key;
            state.detailTab = 'overview';
            render(state);
            return;
        }

        if (action === 'detect-type') {
            await detectSiteType(site.key);
            return;
        }
        if (action === 'toggle-error-mute') {
            await toggleErrorMute(site.key);
            return;
        }
        if (action === 'toggle-pinned') {
            await togglePinned(site.key);
            return;
        }
        if (action === 'save-current-profile') {
            await saveCurrentProfileAsConnectionProfile(site.key, syncSites);
            return;
        }
        if (action === 'copy-request-body') {
            await copyRequestBody(site.key, button.dataset.requestId || '');
            return;
        }
        if (action === 'switch-profile') {
            await switchSiteProfile(site.key, button.dataset.profileId || '', syncSites);
            return;
        }

        if (action === 'open-homepage') return openUrl(site.links.homepage);
        if (action === 'open-benefit') return openUrl(site.links.benefit);
        if (action === 'open-status') return openUrl(site.links.status);
        if (action === 'open-source') return openUrl(site.links.source);
        if (action === 'refresh-site') await refreshSite(site.key);
    }

    function bindEvents(uiTitle) {
        const root = getRootElement();
        if (!root || root.dataset.bound === 'true') {
            return;
        }

        root.dataset.bound = 'true';
        root.addEventListener('click', async event => {
            const button = event.target instanceof Element ? event.target.closest('[data-action]') : null;
            if (!(button instanceof HTMLElement)) {
                return;
            }

            try {
                await handleAction(button.dataset.action || '', button, uiTitle);
            } catch (error) {
                globalThis.toastr?.error?.(String(error?.message || error || '操作失败。'), uiTitle);
            }
        });

        root.addEventListener('input', event => {
            const target = event.target;
            if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement)) {
                return;
            }

            const form = target.closest('form[data-action="save-meta"]');
            if (!(form instanceof HTMLFormElement)) {
                return;
            }

            const siteKey = String(form.dataset.siteKey || '');
            if (siteKey && !isSiteDirty(siteKey)) {
                setSiteDirty(siteKey, true);
            }
        });

        root.addEventListener('change', event => {
            const target = event.target;
            if (!(target instanceof HTMLInputElement) || target.name !== 'enableIntervalRefresh') {
                return;
            }

            const form = target.closest('form');
            const intervalInput = form?.querySelector('input[name="autoRefreshIntervalMinutes"]');
            if (intervalInput instanceof HTMLInputElement) {
                intervalInput.disabled = !target.checked;
            }

            const siteKey = String(form?.dataset.siteKey || '');
            if (siteKey && !isSiteDirty(siteKey)) {
                setSiteDirty(siteKey, true);
            }
        });

        root.addEventListener('submit', async event => {
            const form = event.target;
            if (!(form instanceof HTMLFormElement) || form.dataset.action !== 'save-meta') {
                return;
            }

            event.preventDefault();
            const siteKey = String(form.dataset.siteKey || '');
            const payload = buildMetaPayload(form);
            saveSiteMeta(siteKey, payload);
            if ('adapterId' in payload && !payload.adapterId) {
                const site = getSite(siteKey);
                if (site) {
                    saveSiteState(siteKey, {
                        ...site.state,
                        detectedAdapterId: '',
                        detectedReason: '',
                    });
                }
            }

            setSiteDirty(siteKey, false);
            globalThis.toastr?.success?.('已保存', uiTitle, { timeOut: 1200 });
            await syncSites();
        });
    }

    function registerSyncEvents() {
        const rerender = () => void syncSites();
        eventSource.on(event_types.CONNECTION_PROFILE_CREATED, rerender);
        eventSource.on(event_types.CONNECTION_PROFILE_UPDATED, rerender);
        eventSource.on(event_types.CONNECTION_PROFILE_DELETED, rerender);
        eventSource.on(event_types.CONNECTION_PROFILE_LOADED, rerender);
        eventSource.on(event_types.SETTINGS_UPDATED, rerender);
    }

    return {
        bindEvents,
        registerSyncEvents,
    };
}
