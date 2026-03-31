const DEFAULT_PLUGIN_BASE_URL = '/api/plugins/transit_hub_server';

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

import { getRequestHeaders } from '../../../../script.js';

async function fetchHelperJson(helperBaseUrl, path, body) {
    const url = `${normalizeHelperBaseUrl(helperBaseUrl)}${path}`;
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
        payload = null;
    }

    if (!response.ok) {
        throw new Error(String(payload?.error || `服务请求失败（${response.status}）`));
    }

    return payload;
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

export async function updateProjectRepos(helperBaseUrl) {
    const normalized = normalizeHelperBaseUrl(helperBaseUrl);
    const payload = await fetchHelperJson(normalized, '/v1/update-project', {});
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
