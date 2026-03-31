export const state = {
    sites: [],
    selectedSiteKey: '',
    showAbout: false,
    aboutStatus: null,
    aboutPending: false,
    detailTab: 'overview',
    homeGroup: '__all__',
    refreshingKeys: [],
    refreshAllPending: false,
    startupRefreshDone: false,
    dirtyForms: {},
};

export function getSite(siteKey) {
    return state.sites.find(site => site.key === siteKey) || null;
}

export function getCurrentSite() {
    return state.sites.find(site => site.isCurrent) || null;
}

export function getRequestRecord(site, requestId) {
    return (site?.state?.requestHistory || []).find(item => item.id === requestId) || null;
}

export function addRefreshing(siteKey) {
    if (!state.refreshingKeys.includes(siteKey)) {
        state.refreshingKeys = [...state.refreshingKeys, siteKey];
    }
}

export function removeRefreshing(siteKey) {
    state.refreshingKeys = state.refreshingKeys.filter(key => key !== siteKey);
}

export function isIgnoredError(site) {
    return Boolean(site?.meta?.muteError);
}

export function isPinned(site) {
    return Boolean(site?.meta?.pinned);
}

export function isSiteDirty(siteKey) {
    return Boolean(state.dirtyForms?.[siteKey]);
}

export function setSiteDirty(siteKey, dirty) {
    const next = { ...(state.dirtyForms || {}) };
    if (dirty) {
        next[siteKey] = true;
    } else {
        delete next[siteKey];
    }
    state.dirtyForms = next;
}
