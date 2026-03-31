import { checkTransitHelper, detectSiteViaHelper, refreshSiteViaHelper } from '../helper-client.js';
import { HELPER_BASE_URL, UI_TITLE } from '../constants.js';
import { deriveSites, ensureSettings, readCurrentProfileSnapshot, saveSiteMeta, saveSiteState } from '../site-data.js';
import {
    addRefreshing,
    getRequestRecord,
    getSite,
    isIgnoredError,
    isPinned,
    removeRefreshing,
    state,
} from './state.js';
import {
    appendRequestRecord,
    buildFailureState,
    buildSuccessState,
    shouldToastLowBalance,
} from './refresh-state.js';

const MINUTE_MS = 60 * 1000;
const refreshTimers = new Map();

function clearRefreshTimers() {
    for (const timer of refreshTimers.values()) {
        window.clearTimeout(timer);
    }

    refreshTimers.clear();
}

export function createRefreshController(render) {
    function scheduleTimedRefreshes() {
        clearRefreshTimers();

        for (const site of state.sites) {
            if (site.refreshPolicy?.mode !== 'interval') {
                continue;
            }

            const delay = Number(site.refreshPolicy.intervalMinutes) * MINUTE_MS;
            if (!Number.isFinite(delay) || delay <= 0) {
                continue;
            }

            const timer = window.setTimeout(() => {
                void refreshSite(site.key).catch(() => null);
            }, delay);

            refreshTimers.set(site.key, timer);
        }
    }

    async function syncSites() {
        ensureSettings();
        const currentProfile = await readCurrentProfileSnapshot().catch(() => null);
        state.sites = deriveSites(currentProfile);
        const groupIds = ['__all__', ...new Set(state.sites.map(site => site.group || '未分组'))];
        if (!groupIds.includes(state.homeGroup)) {
            state.homeGroup = '__all__';
        }

        if (state.selectedSiteKey && !state.sites.some(site => site.key === state.selectedSiteKey)) {
            state.selectedSiteKey = '';
            state.detailTab = 'overview';
        }

        scheduleTimedRefreshes();
        render(state);
    }

    async function detectSiteType(siteKey, options = {}) {
        await syncSites();
        const site = getSite(siteKey);
        if (!site?.refreshProfile) {
            throw new Error('当前没有可用于探测的配置。');
        }

        const result = await detectSiteViaHelper(HELPER_BASE_URL, {
            site: {
                adapterId: site.adapterId,
                baseUrl: site.refreshBaseUrl || site.rootUrl || site.baseUrl,
                panelAccessToken: site.meta.panelAccessToken,
                panelUserId: site.meta.panelUserId,
            },
            profile: site.refreshProfile,
        });

        saveSiteState(siteKey, {
            ...site.state,
            detectedAdapterId: String(result?.adapterId || ''),
            detectedReason: String(result?.reason || ''),
        });
        await syncSites();
        if (options.silent) {
            return result;
        }

        if (result?.adapterId) {
            globalThis.toastr?.success?.(`已识别为 ${result.adapterId}`, UI_TITLE, { timeOut: 1500 });
            return result;
        }

        globalThis.toastr?.warning?.('未识别出明确类型，仍可手动选择。', UI_TITLE, { timeOut: 1800 });
        return result;
    }

    async function resolveRefreshSite(siteKey) {
        await syncSites();
        let site = getSite(siteKey);
        if (!site) {
            return null;
        }

        if (!site.meta?.adapterId) {
            await detectSiteType(siteKey, { silent: true });
            await syncSites();
            site = getSite(siteKey);
        }

        return site;
    }

    async function refreshSite(siteKey) {
        let site = await resolveRefreshSite(siteKey);
        if (!site || state.refreshingKeys.includes(siteKey)) {
            return;
        }

        if (!site.adapterId) {
            throw new Error('自动识别失败，请手动选择站点类型。');
        }

        if (!site.refreshProfile?.secretId) {
            throw new Error('当前配置没有可用密钥。');
        }

        addRefreshing(siteKey);
        render(state);
        try {
            const timestamp = new Date().toISOString();
            const snapshot = await refreshSiteViaHelper(HELPER_BASE_URL, {
                site: {
                    adapterId: site.adapterId,
                    baseUrl: site.refreshBaseUrl || site.rootUrl || site.baseUrl,
                    panelAccessToken: site.meta.panelAccessToken,
                    panelUserId: site.meta.panelUserId,
                },
                profile: site.refreshProfile,
                includeModels: true,
            });
            if (Array.isArray(snapshot.warnings) && snapshot.warnings.length) {
                console.warn('[Transit Hub] 非关键刷新失败:', snapshot.warnings);
            }

            saveSiteState(siteKey, buildSuccessState(site, snapshot, timestamp));
            if (shouldToastLowBalance(site, snapshot.balance)) {
                globalThis.toastr?.warning?.(`余额低：${site.displayName}`, UI_TITLE, { timeOut: 2400 });
            }
        } catch (error) {
            saveSiteState(siteKey, buildFailureState(site, error, new Date().toISOString()));
            throw error;
        } finally {
            removeRefreshing(siteKey);
            await syncSites();
        }
    }

    async function refreshAllSites() {
        if (state.refreshAllPending) {
            return;
        }

        state.refreshAllPending = true;
        render(state);
        try {
            await syncSites();
            for (const site of state.sites) {
                if (isIgnoredError(site)) {
                    continue;
                }

                try {
                    await refreshSite(site.key);
                } catch {
                    // Expose per-site error in UI and continue.
                }
            }
        } finally {
            state.refreshAllPending = false;
            render(state);
        }
    }

    async function runStartupRefreshes() {
        if (state.startupRefreshDone) {
            return;
        }

        state.startupRefreshDone = true;
        for (const site of state.sites) {
            if (isIgnoredError(site)) {
                continue;
            }

            try {
                await refreshSite(site.key);
            } catch {
                // Surface per-site failure in UI and continue.
            }
        }
    }

    async function toggleErrorMute(siteKey) {
        await syncSites();
        const site = getSite(siteKey);
        if (!site) {
            return;
        }

        saveSiteMeta(site.key, {
            ...site.meta,
            muteError: !Boolean(site.meta?.muteError),
        });
        await syncSites();
    }

    async function togglePinned(siteKey) {
        await syncSites();
        const site = getSite(siteKey);
        if (!site) {
            return;
        }

        saveSiteMeta(site.key, {
            ...site.meta,
            pinned: !isPinned(site),
        });
        await syncSites();
        globalThis.toastr?.success?.(isPinned(site) ? '已取消置顶' : '已置顶', UI_TITLE, { timeOut: 1200 });
    }

    async function handleTrackedRequest(record) {
        const currentProfile = await readCurrentProfileSnapshot().catch(() => null);
        const siteKey = currentProfile?.siteKey || state.sites.find(site => site.isCurrent)?.key || '';
        if (!siteKey) {
            return;
        }

        await syncSites();
        const site = getSite(siteKey);
        if (!site) {
            return;
        }

        const nextRecord = {
            ...record,
            profileId: currentProfile?.id || site.refreshProfile?.id || '',
            profileName: currentProfile?.name || site.refreshProfile?.name || '',
            model: String(record?.requestBody?.model || currentProfile?.model || ''),
        };

        saveSiteState(site.key, appendRequestRecord(site, nextRecord));
        if (state.selectedSiteKey === site.key) {
            await syncSites();
        }
    }

    async function copyRequestBody(siteKey, requestId) {
        await syncSites();
        const site = getSite(siteKey);
        const record = getRequestRecord(site, requestId);
        if (!record) {
            throw new Error('没有可复制的请求记录。');
        }

        const payload = {
            time: record.createdAt || '',
            endpoint: record.endpoint || '',
            method: record.method || '',
            model: record.model || '',
            ok: Boolean(record.ok),
            status: Number(record.status || 0),
            statusText: record.statusText || '',
            error: record.error || '',
            requestBody: record.requestBody ?? null,
            responseBody: record.responseBody ?? null,
        };

        await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
        globalThis.toastr?.success?.('已复制排错信息', UI_TITLE, { timeOut: 1200 });
    }

    return {
        checkTransitHelper: () => checkTransitHelper(HELPER_BASE_URL),
        copyRequestBody,
        detectSiteType,
        handleTrackedRequest,
        refreshAllSites,
        refreshSite,
        runStartupRefreshes,
        syncSites,
        toggleErrorMute,
        togglePinned,
    };
}
