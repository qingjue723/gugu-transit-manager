import { getRequestHeaders } from '../../../../script.js';
import { EXTENSION_NAME, MODULE_NAME, TRANSIT_INSTALL_MARKER_FILE, TRANSIT_MARKER_TTL_MS } from './constants.js';

const DEFAULT_PLUGIN_BASE_URL = '/api/plugins/transit_hub_server';
const EXTENSIONS_API_BASE_URL = '/api/extensions';
const MANIFEST_URL = `/scripts/extensions/${MODULE_NAME}/manifest.json`;
const INSTALL_MARKER_URL = `/scripts/extensions/${MODULE_NAME}/${TRANSIT_INSTALL_MARKER_FILE}`;
const UPDATE_MARKER_KEY = 'transitUpdateMarker';

export function normalizeHelperBaseUrl(value) {
    const trimmed = String(value ?? '').trim();
    if (!trimmed) {
        return DEFAULT_PLUGIN_BASE_URL;
    }

    try {
        const parsed = new URL(trimmed);
        parsed.pathname = parsed.pathname.replace(/\/+$/, '');
        parsed.search = '';
        parsed.hash = '';
        return parsed.toString().replace(/\/$/, '');
    } catch {
        return trimmed.replace(/\/+$/, '');
    }
}

function isFreshMarker(marker) {
    const updatedAt = Number(marker?.updatedAt || marker?.installedAt || 0);
    return Boolean(updatedAt) && (Date.now() - updatedAt) <= TRANSIT_MARKER_TTL_MS;
}

function readStoredUpdateMarker() {
    try {
        const raw = localStorage.getItem(UPDATE_MARKER_KEY);
        if (!raw) {
            return null;
        }

        const marker = JSON.parse(raw);
        if (!isFreshMarker(marker)) {
            localStorage.removeItem(UPDATE_MARKER_KEY);
            return null;
        }

        return marker;
    } catch {
        localStorage.removeItem(UPDATE_MARKER_KEY);
        return null;
    }
}

async function readInstallMarkerFile() {
    try {
        const response = await fetch(INSTALL_MARKER_URL, { cache: 'no-store' });
        if (!response.ok) {
            return null;
        }

        const marker = await response.json();
        return isFreshMarker(marker) ? marker : null;
    } catch {
        return null;
    }
}

function buildMarkerHint(marker, currentCommitHash) {
    if (!marker || !currentCommitHash) {
        return '';
    }

    const frontendCommit = String(marker?.frontend?.commit || '').trim();
    if (frontendCommit && frontendCommit === currentCommitHash) {
        return '刚安装完成';
    }

    return '';
}

function getFetchErrorMessage(response, payload, fallback) {
    if (typeof payload === 'string' && payload.trim()) {
        return payload.trim();
    }

    return String(payload?.error || payload?.message || response?.statusText || fallback);
}

function getQuietStatusText(error, fallback) {
    return String(error?.message || error || fallback || '暂时无法获取更新状态');
}

async function fetchJson(url, body) {
    let response;
    try {
        response = await fetch(url, {
            method: body ? 'POST' : 'GET',
            cache: 'no-store',
            headers: body ? getRequestHeaders() : getRequestHeaders({ omitContentType: true }),
            body: body ? JSON.stringify(body) : undefined,
        });
    } catch {
        throw new Error('无法连接服务。');
    }

    let payload = null;
    try {
        payload = await response.json();
    } catch {
        payload = await response.text().catch(() => '');
    }

    if (!response.ok) {
        throw new Error(getFetchErrorMessage(response, payload, `请求失败（${response.status}）`));
    }

    return payload;
}

async function fetchHelperJson(helperBaseUrl, path, body) {
    const url = `${normalizeHelperBaseUrl(helperBaseUrl)}${path}`;
    return await fetchJson(url, body);
}

async function fetchExtensionApiJson(path, body) {
    return await fetchJson(`${EXTENSIONS_API_BASE_URL}${path}`, body);
}

async function fetchManifestVersion() {
    try {
        const response = await fetch(MANIFEST_URL, { cache: 'no-store' });
        if (!response.ok) {
            return '';
        }

        const payload = await response.json();
        return String(payload?.version || '').trim();
    } catch {
        return '';
    }
}

async function resolveInstalledExtension() {
    const extensions = await fetchExtensionApiJson('/discover');
    if (!Array.isArray(extensions)) {
        throw new Error('酒馆返回的扩展列表无效。');
    }

    const installed = extensions.find(item => item?.name === MODULE_NAME);
    if (!installed) {
        return null;
    }

    return {
        global: installed.type === 'global',
        type: String(installed.type || ''),
    };
}

function buildFrontendVersionText(manifestVersion, versionInfo) {
    const shortHash = String(versionInfo?.currentCommitHash || '').trim().slice(0, 7);
    if (manifestVersion && shortHash) {
        return `${manifestVersion} (${shortHash})`;
    }
    if (manifestVersion) {
        return manifestVersion;
    }
    if (shortHash) {
        return shortHash;
    }

    return '未检测到';
}

function buildFrontendUpdateStatus(installed, versionInfo, error = '', markerHint = '') {
    if (!installed || error) {
        return {
            canCheckUpdates: false,
            updateAvailable: false,
            behindCount: 0,
            remoteUrl: '',
            currentBranchName: '',
            currentCommitHash: '',
            error,
            markerHint,
        };
    }

    const isGitRepo = Boolean(versionInfo?.currentCommitHash);
    const localHash = String(versionInfo?.currentCommitHash || '').trim();
    const remoteHash = String(versionInfo?.remoteHash || '').trim();
    const behindCount = Number(versionInfo?.behindCount || 0);
    const updateAvailable = isGitRepo && Boolean(localHash) && Boolean(remoteHash) && localHash !== remoteHash;

    return {
        canCheckUpdates: isGitRepo,
        updateAvailable,
        behindCount: Number.isFinite(behindCount) ? behindCount : 0,
        remoteUrl: String(versionInfo?.remoteUrl || ''),
        currentBranchName: String(versionInfo?.currentBranchName || ''),
        currentCommitHash: localHash,
        error: '',
        markerHint,
    };
}

async function loadFrontendVersionInfo() {
    const manifestVersion = await fetchManifestVersion();
    const installMarker = await readInstallMarkerFile();
    return { manifestVersion, installMarker };
}

export async function fetchFrontendProjectStatus() {
    const { manifestVersion, installMarker } = await loadFrontendVersionInfo();
    let installed = null;
    try {
        installed = await resolveInstalledExtension();
    } catch (error) {
        return {
            installed: false,
            isGitRepo: false,
            version: manifestVersion || '未检测到',
            manifestVersion,
            installType: '',
            markerHint: '',
            error: getQuietStatusText(error, '暂时无法读取前端状态'),
        };
    }

    if (!installed) {
        return {
            installed: false,
            isGitRepo: false,
            version: manifestVersion || '未检测到',
            manifestVersion,
            installType: '',
            markerHint: '',
            error: '',
        };
    }

    try {
        const versionInfo = await fetchExtensionApiJson('/version', {
            extensionName: EXTENSION_NAME,
            global: installed.global,
        });
        return {
            installed: true,
            isGitRepo: Boolean(versionInfo?.currentCommitHash),
            version: buildFrontendVersionText(manifestVersion, versionInfo),
            manifestVersion,
            installType: installed.type,
            markerHint: buildMarkerHint(installMarker, String(versionInfo?.currentCommitHash || '').trim()),
            error: '',
        };
    } catch (error) {
        return {
            installed: true,
            isGitRepo: false,
            version: manifestVersion || '未检测到',
            manifestVersion,
            installType: installed.type,
            markerHint: '',
            error: getQuietStatusText(error, '暂时无法读取前端状态'),
        };
    }
}

export async function fetchFrontendProjectUpdates() {
    const { installMarker } = await loadFrontendVersionInfo();
    let installed = null;
    try {
        installed = await resolveInstalledExtension();
    } catch (error) {
        return buildFrontendUpdateStatus(true, null, getQuietStatusText(error, '暂时无法检查前端更新'), '');
    }

    if (!installed) {
        return buildFrontendUpdateStatus(false, null, '', '');
    }

    try {
        const versionInfo = await fetchExtensionApiJson('/version', {
            extensionName: EXTENSION_NAME,
            global: installed.global,
        });
        const currentCommitHash = String(versionInfo?.currentCommitHash || '').trim();
        return buildFrontendUpdateStatus(true, versionInfo, '', buildMarkerHint(installMarker, currentCommitHash));
    } catch (error) {
        return buildFrontendUpdateStatus(true, null, getQuietStatusText(error, '暂时无法检查前端更新'), '');
    }
}

export async function updateFrontendProject() {
    const installed = await resolveInstalledExtension();
    if (!installed) {
        throw new Error('未找到当前前端扩展。');
    }

    const payload = await fetchExtensionApiJson('/update', {
        extensionName: EXTENSION_NAME,
        global: installed.global,
    });
    return {
        ...payload,
        updated: payload?.isUpToDate === false,
    };
}

export function saveUpdateMarker(marker) {
    try {
        localStorage.setItem(UPDATE_MARKER_KEY, JSON.stringify({
            frontendRefresh: marker?.frontendRefresh === true,
            backendRestart: marker?.backendRestart === true,
            frontend: marker?.frontend || {},
            backend: marker?.backend || {},
            updatedAt: Date.now(),
        }));
    } catch {
        // Ignore storage failures.
    }
}

export function readUpdateMarker() {
    return readStoredUpdateMarker();
}

export function clearUpdateMarker() {
    try {
        localStorage.removeItem(UPDATE_MARKER_KEY);
    } catch {
        // Ignore storage failures.
    }
}

export async function checkTransitHelper(helperBaseUrl) {
    const normalized = normalizeHelperBaseUrl(helperBaseUrl);
    return await fetchHelperJson(normalized, '/health');
}

export async function fetchProjectStatus(helperBaseUrl) {
    const normalized = normalizeHelperBaseUrl(helperBaseUrl);
    const payload = await fetchHelperJson(normalized, '/v1/project-status');
    if (!payload?.ok || !payload?.data) {
        throw new Error(String(payload?.error || '未能读取项目状态。'));
    }

    return payload.data;
}

export async function fetchProjectUpdates(helperBaseUrl) {
    const normalized = normalizeHelperBaseUrl(helperBaseUrl);
    const payload = await fetchHelperJson(normalized, '/v1/check-updates', {});
    if (!payload?.ok || !payload?.data) {
        throw new Error(String(payload?.error || '未能检查更新。'));
    }

    return payload.data;
}

export async function updateProjectRepos(helperBaseUrl, targets = {}) {
    const normalized = normalizeHelperBaseUrl(helperBaseUrl);
    const payload = await fetchHelperJson(normalized, '/v1/update-project', {
        frontend: targets.frontend === true,
        backend: targets.backend === true,
    });
    if (!payload?.ok || !payload?.data) {
        throw new Error(String(payload?.error || '未能更新项目。'));
    }

    return payload.data;
}

export async function refreshSiteViaHelper(helperBaseUrl, { site, profile, includeModels = false }) {
    const normalized = normalizeHelperBaseUrl(helperBaseUrl);
    if (!normalized) {
        throw new Error('服务地址未填写。');
    }

    const payload = await fetchHelperJson(normalized, '/v1/refresh', {
        adapterId: site.adapterId,
        baseUrl: site.baseUrl,
        panelAccessToken: site.panelAccessToken,
        panelUserId: site.panelUserId,
        includeModels,
        profile: {
            apiType: profile.apiType,
            secretId: profile.secretId,
        },
    });

    if (!payload?.ok || !payload?.data) {
        throw new Error(String(payload?.error || '服务返回无效数据。'));
    }

    return payload.data;
}

export async function detectSiteViaHelper(helperBaseUrl, { site, profile }) {
    const normalized = normalizeHelperBaseUrl(helperBaseUrl);
    const payload = await fetchHelperJson(normalized, '/v1/detect', {
        baseUrl: site.baseUrl,
        adapterId: site.adapterId || '',
        panelAccessToken: site.panelAccessToken,
        panelUserId: site.panelUserId,
        profile: {
            apiType: profile.apiType,
            secretId: profile.secretId,
        },
    });

    if (!payload?.ok || !payload?.data) {
        throw new Error(String(payload?.error || '服务返回无效数据。'));
    }

    return payload.data;
}
