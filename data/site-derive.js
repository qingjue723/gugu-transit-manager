import { ADAPTERS, UNKNOWN_ADAPTER_ID } from '../constants.js';
import { getSettings } from './settings-store.js';
import { getSelectedProfileId, readSavedProfiles } from './profile-snapshot.js';
import { buildSiteAlerts, buildSiteStats } from './site-metrics.js';
import { deriveRefreshPolicy, normalizeGroupName, UNGROUPED_LABEL } from './site-normalizers.js';
import {
    getSiteRootUrl,
    joinUrl,
    normalizeBaseUrl,
    trimUrlForDisplay,
} from './site-url.js';

function createSite(key, profile) {
    return {
        key,
        normalizedBaseUrl: key,
        baseUrl: profile.baseUrl || key,
        rootUrl: getSiteRootUrl(profile.baseUrl || key),
        adapterId: UNKNOWN_ADAPTER_ID,
        displayName: profile.name || profile.model || key,
        linkedProfiles: [],
        runtimeProfile: null,
        meta: {},
        state: {},
    };
}

function isKnownAdapter(adapterId) {
    return ADAPTERS.some(adapter => adapter.id === adapterId);
}

function resolveAdapterId(site) {
    const metaAdapterId = String(site.meta?.adapterId || '').trim();
    if (isKnownAdapter(metaAdapterId)) {
        return metaAdapterId;
    }

    const detectedAdapterId = String(site.state?.detectedAdapterId || '').trim();
    if (isKnownAdapter(detectedAdapterId)) {
        return detectedAdapterId;
    }

    const profileApiType = String(site.runtimeProfile?.apiType || site.linkedProfiles[0]?.apiType || '').trim();
    return isKnownAdapter(profileApiType) ? profileApiType : UNKNOWN_ADAPTER_ID;
}

function pickRefreshProfile(site) {
    if (site.runtimeProfile?.secretId) {
        return site.runtimeProfile;
    }

    const preferred = site.linkedProfiles.find(profile => profile.id === site.state.lastProfileId);
    return preferred || site.linkedProfiles[0] || null;
}

function deriveRefreshBaseUrl(site) {
    const manualUrl = normalizeBaseUrl(site.meta?.refreshBaseUrl);
    if (manualUrl) {
        return trimUrlForDisplay(manualUrl);
    }

    return trimUrlForDisplay(normalizeBaseUrl(site.rootUrl || site.baseUrl || site.key));
}

function getSiteDisplayProfile(site, selectedProfileId) {
    const currentProfile = site.linkedProfiles.find(profile => profile.id === selectedProfileId);
    if (currentProfile) {
        return currentProfile;
    }

    const lastProfile = site.linkedProfiles.find(profile => profile.id === site.state?.lastProfileId);
    return lastProfile || site.linkedProfiles[0] || null;
}

function deriveSiteDisplayName(site, selectedProfileId) {
    const profileName = String(getSiteDisplayProfile(site, selectedProfileId)?.name || '').trim();
    if (profileName) {
        return profileName;
    }

    if (!site.linkedProfiles.length) {
        const runtimeName = String(site.runtimeProfile?.name || '').trim();
        if (runtimeName) {
            return runtimeName;
        }
    }

    return site.rootUrl || site.baseUrl || site.key;
}

function sortSites(a, b) {
    const currentScore = Number(Boolean(b.isCurrent)) - Number(Boolean(a.isCurrent));
    if (currentScore !== 0) {
        return currentScore;
    }

    const pinnedScore = Number(Boolean(b.meta?.pinned)) - Number(Boolean(a.meta?.pinned));
    if (pinnedScore !== 0) {
        return pinnedScore;
    }

    const timeA = new Date(a.state?.refresh?.lastSuccessAt || a.state?.refresh?.lastRefreshAt || 0).getTime();
    const timeB = new Date(b.state?.refresh?.lastSuccessAt || b.state?.refresh?.lastRefreshAt || 0).getTime();
    if (timeA !== timeB) {
        return timeB - timeA;
    }

    return a.displayName.localeCompare(b.displayName, 'zh-Hans-CN');
}

function getActiveSiteKey(currentProfile, selectedProfileId, sites) {
    if (currentProfile?.siteKey) {
        return currentProfile.siteKey;
    }

    const selected = sites.find(site => site.linkedProfiles.some(profile => profile.id === selectedProfileId));
    return selected?.key || '';
}

export function getAdapter(adapterId) {
    return ADAPTERS.find(adapter => adapter.id === adapterId) || {
        id: UNKNOWN_ADAPTER_ID,
        displayName: '未识别',
        defaults: { homepage: '/' },
    };
}

export function buildSiteLinks(site) {
    const adapter = getAdapter(site.adapterId);
    const homepageValue = site.meta.homepage || joinUrl(site.rootUrl || site.baseUrl, adapter.defaults.homepage);
    const homepage = /^https?:\/\//i.test(homepageValue)
        ? homepageValue
        : joinUrl(site.rootUrl || site.baseUrl, homepageValue);

    const resolveOptionalLink = value => {
        if (!value) {
            return '';
        }

        return /^https?:\/\//i.test(value) ? value : joinUrl(site.rootUrl || site.baseUrl, value);
    };

    return {
        homepage: trimUrlForDisplay(homepage),
        benefit: resolveOptionalLink(site.meta.benefit),
        status: resolveOptionalLink(site.meta.status),
        source: resolveOptionalLink(site.meta.source),
    };
}

function attachDerivedFields(site, activeSiteKey, selectedProfileId, settings) {
    site.meta = structuredClone(settings.siteMetaByUrl[site.key] || {});
    site.state = structuredClone(settings.siteStateByUrl[site.key] || {});
    site.adapterId = resolveAdapterId(site);
    site.adapterSource = site.meta.adapterId ? 'manual' : (site.state.detectedAdapterId ? 'detected' : 'default');
    site.links = buildSiteLinks(site);
    site.refreshBaseUrl = deriveRefreshBaseUrl(site);
    site.isCurrent = Boolean(activeSiteKey && site.key === activeSiteKey);
    site.isCurrentOnly = !site.linkedProfiles.length && Boolean(site.runtimeProfile);
    site.selectedProfileId = selectedProfileId;
    site.refreshProfile = pickRefreshProfile(site);
    site.displayName = deriveSiteDisplayName(site, selectedProfileId);
    site.note = String(site.meta.note || '').trim();
    site.group = normalizeGroupName(site.meta.group) || UNGROUPED_LABEL;
    site.refreshPolicy = deriveRefreshPolicy(site.meta);
    site.alerts = buildSiteAlerts(site);
    site.primaryAlert = site.alerts[0] || null;
    site.stats = buildSiteStats(site);
    return site;
}

export function deriveSites(currentProfile) {
    const settings = getSettings();
    const siteMap = new Map();
    const selectedProfileId = getSelectedProfileId();

    for (const profile of readSavedProfiles()) {
        const site = siteMap.get(profile.siteKey) || createSite(profile.siteKey, profile);
        site.linkedProfiles.push(profile);
        site.displayName = site.displayName || profile.name;
        site.baseUrl ||= profile.baseUrl;
        site.rootUrl = getSiteRootUrl(profile.baseUrl);
        siteMap.set(profile.siteKey, site);
    }

    if (currentProfile?.siteKey) {
        const runtimeSite = siteMap.get(currentProfile.siteKey) || createSite(currentProfile.siteKey, currentProfile);
        runtimeSite.runtimeProfile = currentProfile;
        runtimeSite.baseUrl = currentProfile.baseUrl || runtimeSite.baseUrl;
        runtimeSite.rootUrl = getSiteRootUrl(currentProfile.baseUrl || runtimeSite.baseUrl);
        siteMap.set(currentProfile.siteKey, runtimeSite);
    }

    const sites = Array.from(siteMap.values());
    const activeSiteKey = getActiveSiteKey(currentProfile, selectedProfileId, sites);

    return sites
        .map(site => attachDerivedFields(site, activeSiteKey, selectedProfileId, settings))
        .sort(sortSites);
}
