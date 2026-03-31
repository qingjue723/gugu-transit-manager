import { getRequestHeaders } from '../../../../script.js';
import { EXTENSION_NAME, MODULE_NAME } from './constants.js';

const DEFAULT_PLUGIN_BASE_URL = '/api/plugins/transit_hub_server';
const EXTENSIONS_API_BASE_URL = '/api/extensions';
const MANIFEST_URL = `/scripts/extensions/${MODULE_NAME}/manifest.json`;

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

function getFetchErrorMessage(response, payload, fallback) {
    if (typeof payload === 'string' && payload.trim()) {
        return payload.trim();
    }

    return String(payload?.error || payload?.message || response?.statusText || fallback);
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

function buildFrontendUpdateStatus(installed, versionInfo, error = '') {
    if (!installed) {
        return {
            canCheckUpdates: false,
            updateAvailable: false,
            behindCount: 0,
            error,
        };
    }

    if (error) {
        return {
            canCheckUpdates: false,
            updateAvailable: false,
            behindCount: 0,
            error,
        };
    }

    const isGitRepo = Boolean(versionInfo?.currentCommitHash);
    return {
        canCheckUpdates: isGitRepo,
        updateAvailable: isGitRepo ? versionInfo?.isUpToDate === false : false,
        behindCount: 0,
        remoteUrl: String(versionInfo?.remoteUrl || ''),
        currentBranchName: String(versionInfo?.currentBranchName || ''),
        currentCommitHash: String(versionInfo?.currentCommitHash || ''),
        error: '',
    };
}

export async function fetchFrontendProjectStatus() {
    const manifestVersion = await fetchManifestVersion();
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
            error: String(error?.message || error || '读取前端扩展失败。'),
        };
    }

    if (!installed) {
        return {
            installed: false,
            isGitRepo: false,
            version: manifestVersion || '未检测到',
            manifestVersion,
            installType: '',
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
            error: '',
        };
    } catch (error) {
        return {
            installed: true,
            isGitRepo: false,
            version: manifestVersion || '未检测到',
            manifestVersion,
            installType: installed.type,
            error: String(error?.message || error || '读取前端扩展失败。'),
        };
    }
}

export async function fetchFrontendProjectUpdates() {
    let installed = null;
    try {
        installed = await resolveInstalledExtension();
    } catch (error) {
        return buildFrontendUpdateStatus(true, null, String(error?.message || error || '检查前端扩展更新失败。'));
    }

    if (!installed) {
        return buildFrontendUpdateStatus(false, null, '');
    }

    try {
        const versionInfo = await fetchExtensionApiJson('/version', {
            extensionName: EXTENSION_NAME,
            global: installed.global,
        });
        return buildFrontendUpdateStatus(true, versionInfo, '');
    } catch (error) {
        return buildFrontendUpdateStatus(true, null, String(error?.message || error || '检查前端扩展更新失败。'));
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
