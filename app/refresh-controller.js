import {
    checkTransitHelper,
    clearUpdateMarker,
    detectSiteViaHelper,
    fetchFrontendProjectStatus,
    fetchFrontendProjectUpdates,
    fetchProjectStatus,
    fetchProjectUpdates,
    readUpdateMarker,
    refreshSiteViaHelper,
    saveUpdateMarker,
    updateFrontendProject,
    updateProjectRepos,
} from '../helper-client.js';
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

function getErrorMessage(error) {
    return String(error?.message || error || '刷新失败。');
}

function getAboutUpdateTargets(updates) {
    return {
        frontend: updates?.frontend?.updateAvailable === true,
        backend: updates?.backend?.updateAvailable === true,
    };
}

function hasAboutUpdates(updates) {
    const targets = getAboutUpdateTargets(updates);
    return targets.frontend || targets.backend;
}

function mergeAboutStatus(nextValues) {
    state.aboutStatus = {
        ...(state.aboutStatus || {}),
        ...nextValues,
    };
}

function buildPendingApply(result) {
    return {
        frontendRefresh: result?.frontend?.updated === true,
        backendRestart: result?.backend?.updated === true,
    };
}

function hasPendingApply(pendingApply) {
    return Boolean(pendingApply?.frontendRefresh || pendingApply?.backendRestart);
}

function buildUpdateMarker(result, project) {
    return {
        frontendRefresh: result?.frontend?.updated === true,
        backendRestart: result?.backend?.updated === true,
        frontend: {
            commit: String(project?.frontend?.version || '').match(/\(([0-9a-f]{7,})\)$/i)?.[1] || '',
        },
        backend: {
            commit: String(result?.backend?.after || '').trim(),
        },
    };
}

async function loadFrontendAboutStatus() {
    const frontend = await fetchFrontendProjectStatus();
    return {
        frontend,
        frontendError: String(frontend?.error || ''),
    };
}

async function loadBackendAboutStatus() {
    try {
        const helper = await checkTransitHelper(HELPER_BASE_URL);
        const project = await fetchProjectStatus(HELPER_BASE_URL);
        return {
            helper,
            backend: project?.backend || null,
            backendPluginEnabled: project?.backendPluginEnabled ?? null,
            backendError: '',
        };
    } catch (error) {
        return {
            helper: null,
            backend: null,
            backendPluginEnabled: null,
            backendError: getErrorMessage(error),
        };
    }
}

async function loadAboutUpdateStatus() {
    const [frontend, backendPayload] = await Promise.all([
        fetchFrontendProjectUpdates(),
        fetchProjectUpdates(HELPER_BASE_URL).catch(error => ({
            backend: {
                canCheckUpdates: false,
                updateAvailable: false,
                behindCount: 0,
                error: getErrorMessage(error),
            },
        })),
    ]);

    return {
        frontend,
        backend: backendPayload?.backend || {
            canCheckUpdates: false,
            updateAvailable: false,
            behindCount: 0,
            error: '',
        },
    };
}

function isNewApiCredentialHintNeeded(site, error) {
    const adapterId = String(site?.adapterId || site?.state?.detectedAdapterId || '').trim();
    if (adapterId !== 'new-api') {
        return false;
    }

    const missingToken = !String(site?.meta?.panelAccessToken || '').trim();
    const missingUserId = !String(site?.meta?.panelUserId || '').trim();
    if (!missingToken && !missingUserId) {
        return false;
    }

    return /access token|token 无效|无权进行此操作|401|403|未授权|鉴权/i.test(getErrorMessage(error));
}

function normalizeRefreshError(site, error) {
    if (isNewApiCredentialHintNeeded(site, error)) {
        return new Error('已识别为 New API 系，请到“设置”页填写面板令牌和用户 ID 后再刷新。');
    }

    return error instanceof Error ? error : new Error(getErrorMessage(error));
}

function clearRefreshTimers() {
    for (const timer of refreshTimers.values()) {
        window.clearTimeout(timer);
    }

    refreshTimers.clear();
}

export function createRefreshController(render) {
    async function loadAboutStatus() {
        state.aboutPending = true;
        render(state);
        try {
            const [frontendStatus, backendStatus] = await Promise.all([
                loadFrontendAboutStatus(),
                loadBackendAboutStatus(),
            ]);
            const pendingApply = readUpdateMarker();
            mergeAboutStatus({
                helper: backendStatus.helper,
                project: {
                    frontend: frontendStatus.frontend,
                    backend: backendStatus.backend,
                    backendPluginEnabled: backendStatus.backendPluginEnabled,
                },
                updates: state.aboutStatus?.updates || null,
                lastUpdateResult: state.aboutStatus?.lastUpdateResult || null,
                pendingApply: hasPendingApply(pendingApply) ? pendingApply : null,
                error: backendStatus.backendError || frontendStatus.frontendError || '',
            });
            return state.aboutStatus;
        } finally {
            state.aboutPending = false;
            render(state);
        }
    }

    async function checkAboutUpdates() {
        state.aboutPending = true;
        render(state);
        try {
            const updates = await loadAboutUpdateStatus();
            const pendingApply = readUpdateMarker();
            mergeAboutStatus({
                updates,
                pendingApply: hasPendingApply(pendingApply) ? pendingApply : null,
                error: updates.backend?.error || updates.frontend?.error || '',
            });
            return updates;
        } finally {
            state.aboutPending = false;
            render(state);
        }
    }

    async function updateAboutProject() {
        state.aboutPending = true;
        render(state);
        try {
            const currentUpdates = state.aboutStatus?.updates || await loadAboutUpdateStatus();
            const targets = getAboutUpdateTargets(currentUpdates);
            if (!targets.frontend && !targets.backend) {
                clearUpdateMarker();
                mergeAboutStatus({
                    updates: currentUpdates,
                    pendingApply: null,
                    error: '',
                });
                return {
                    frontend: null,
                    backend: null,
                    skipped: true,
                };
            }

            const [frontendResult, backendResult] = await Promise.all([
                targets.frontend ? updateFrontendProject() : Promise.resolve(null),
                targets.backend ? updateProjectRepos(HELPER_BASE_URL, { backend: true }) : Promise.resolve({ frontend: null, backend: null }),
            ]);
            const [frontendStatus, backendStatus, updates] = await Promise.all([
                loadFrontendAboutStatus(),
                loadBackendAboutStatus(),
                loadAboutUpdateStatus(),
            ]);
            const result = {
                frontend: frontendResult,
                backend: backendResult?.backend || null,
            };
            const pendingApply = buildPendingApply(result);
            if (hasPendingApply(pendingApply)) {
                saveUpdateMarker(buildUpdateMarker(result, {
                    frontend: frontendStatus.frontend,
                    backend: backendStatus.backend,
                }));
            } else {
                clearUpdateMarker();
            }

            mergeAboutStatus({
                helper: backendStatus.helper,
                project: {
                    frontend: frontendStatus.frontend,
                    backend: backendStatus.backend,
                    backendPluginEnabled: backendStatus.backendPluginEnabled,
                },
                updates,
                lastUpdateResult: result,
                pendingApply: hasPendingApply(pendingApply) ? pendingApply : null,
                error: backendStatus.backendError || frontendStatus.frontendError || updates.backend?.error || updates.frontend?.error || '',
            });
            return result;
        } catch (error) {
            mergeAboutStatus({
                error: getErrorMessage(error),
            });
            throw error;
        } finally {
            state.aboutPending = false;
            render(state);
        }
    }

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
            return { site: null, detectResult: null };
        }

        let detectResult = null;
        if (!site.meta?.adapterId) {
            detectResult = await detectSiteType(siteKey, { silent: true });
            await syncSites();
            site = getSite(siteKey);
        }

        return { site, detectResult };
    }

    async function refreshSite(siteKey) {
        const resolved = await resolveRefreshSite(siteKey);
        const site = resolved.site;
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
            const normalizedError = normalizeRefreshError(site, error);
            saveSiteState(siteKey, buildFailureState(site, normalizedError, new Date().toISOString()));
            throw normalizedError;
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
        globalThis.toastr?.success?.('已复制详细信息', UI_TITLE, { timeOut: 1200 });
    }

    return {
        checkAboutUpdates,
        checkTransitHelper: () => checkTransitHelper(HELPER_BASE_URL),
        copyRequestBody,
        detectSiteType,
        handleTrackedRequest,
        hasAboutUpdates,
        hasPendingApply,
        loadAboutStatus,
        refreshAllSites,
        refreshSite,
        runStartupRefreshes,
        syncSites,
        toggleErrorMute,
        togglePinned,
        updateAboutProject,
    };
}

