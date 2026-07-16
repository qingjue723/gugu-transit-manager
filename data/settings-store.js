import { saveSettingsDebounced } from '../../../../../script.js';
import { extension_settings } from '../../../../extensions.js';
import { DEFAULT_SETTINGS, SETTINGS_KEY } from '../constants.js';
import { getSiteKey } from './site-url.js';
import {
    normalizeGroupName,
    normalizePositiveNumber,
    normalizeRefreshMode,
    REFRESH_MODE_INTERVAL,
    mergeMeta,
    mergeState,
} from './site-normalizers.js';

function migrateLegacySites(settings) {
    const legacySites = Array.isArray(settings.sites) ? settings.sites : [];
    settings.siteMetaByUrl ||= {};
    settings.siteStateByUrl ||= {};

    for (const site of legacySites) {
        const key = getSiteKey(site?.baseUrl);
        if (!key) {
            continue;
        }

        const nextMeta = settings.siteMetaByUrl[key] || {};
        mergeMeta(nextMeta, {
            homepage: site?.links?.homepage || site?.links?.dashboard || site?.links?.checkin || '',
            refreshBaseUrl: site?.baseUrl || '',
            benefit: site?.links?.benefit || '',
            status: site?.links?.status || '',
            panelAccessToken: site?.panelAccessToken || '',
            panelUserId: site?.panelUserId || '',
            adapterId: site?.adapterId || '',
        });
        settings.siteMetaByUrl[key] = nextMeta;

        const nextState = settings.siteStateByUrl[key] || {};
        mergeState(nextState, {
            balance: site?.balance || null,
            usage: site?.usage || null,
            models: site?.models || null,
            error: site?.error || null,
            refresh: site?.refresh || null,
            health: site?.health || 'unknown',
            lastProfileId: site?.profileId || '',
        });
        settings.siteStateByUrl[key] = nextState;
    }

    if (legacySites.length) {
        settings.sites = [];
    }
}

function normalizeStoredMeta(siteMetaByUrl) {
    const normalized = {};
    for (const [rawKey, meta] of Object.entries(siteMetaByUrl || {})) {
        const siteKey = getSiteKey(rawKey);
        if (!siteKey) {
            continue;
        }

        const target = normalized[siteKey] || {};
        mergeMeta(target, meta || {});
        normalized[siteKey] = target;
    }

    return normalized;
}

function normalizeStoredState(siteStateByUrl) {
    const normalized = {};
    for (const [rawKey, state] of Object.entries(siteStateByUrl || {})) {
        const siteKey = getSiteKey(rawKey);
        if (!siteKey) {
            continue;
        }

        const target = normalized[siteKey] || {};
        mergeState(target, state || {});
        normalized[siteKey] = target;
    }

    return normalized;
}

function buildNextMeta(existing, payload) {
    const next = { ...existing };

    for (const [key, value] of Object.entries(payload)) {
        if (key === 'adapterId') {
            const text = String(value || '').trim();
            if (text) {
                next.adapterId = text;
            } else {
                delete next.adapterId;
            }
            continue;
        }

        if (key === 'muteError' || key === 'pinned') {
            if (value) {
                next[key] = true;
            } else {
                delete next[key];
            }
            continue;
        }

        if (key === 'autoRefreshMode') {
            const mode = normalizeRefreshMode(value);
            if (mode === REFRESH_MODE_INTERVAL) {
                next.autoRefreshMode = mode;
            } else {
                delete next.autoRefreshMode;
            }
            continue;
        }

        if (key === 'autoRefreshIntervalMinutes' || key === 'lowBalanceAlertThreshold') {
            const number = normalizePositiveNumber(value);
            if (number !== null) {
                next[key] = number;
            } else {
                delete next[key];
            }
            continue;
        }

        if (key === 'group') {
            const group = normalizeGroupName(value);
            if (group) {
                next.group = group;
            } else {
                delete next.group;
            }
            continue;
        }

        const text = String(value || '').trim();
        if (text) {
            next[key] = text;
        } else {
            delete next[key];
        }
    }

    return next;
}

export function ensureSettings() {
    const settings = extension_settings[SETTINGS_KEY];
    if (!settings || typeof settings !== 'object') {
        extension_settings[SETTINGS_KEY] = structuredClone(DEFAULT_SETTINGS);
        return extension_settings[SETTINGS_KEY];
    }

    const hadLegacySites = Array.isArray(settings.sites) && settings.sites.length > 0;
    migrateLegacySites(settings);
    settings.version = DEFAULT_SETTINGS.version;
    settings.siteMetaByUrl = normalizeStoredMeta(settings.siteMetaByUrl);
    settings.siteStateByUrl = normalizeStoredState(settings.siteStateByUrl);
    if (hadLegacySites) {
        saveSettings();
    }

    return settings;
}

export function getSettings() {
    return ensureSettings();
}

export function saveSettings() {
    saveSettingsDebounced();
}

export function saveSiteMeta(siteKey, payload) {
    const settings = getSettings();
    const existing = settings.siteMetaByUrl[siteKey] || {};
    settings.siteMetaByUrl[siteKey] = buildNextMeta(existing, payload);
    saveSettings();
}

export function saveSiteState(siteKey, payload) {
    const settings = getSettings();
    settings.siteStateByUrl[siteKey] = payload;
    saveSettings();
}
