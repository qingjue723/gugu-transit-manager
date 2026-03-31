import { renderExtensionTemplateAsync } from '../../../extensions.js';
import { installRequestTracker } from './request-tracker.js';
import { MODULE_NAME, UI_TITLE } from './constants.js';
import { saveSiteMeta, saveSiteState } from './site-data.js';
import { createEventController } from './app/events.js';
import { saveCurrentProfileAsConnectionProfile, switchSiteProfile } from './app/profile-actions.js';
import { createRefreshController } from './app/refresh-controller.js';
import { focusTransitHubSettings, installMenuEntry, render } from './app/rendering.js';
import { state } from './app/state.js';

const refreshController = createRefreshController(render);

const eventController = createEventController({
    render,
    saveSiteMeta,
    saveSiteState,
    syncSites: refreshController.syncSites,
    refreshAllSites: refreshController.refreshAllSites,
    refreshSite: refreshController.refreshSite,
    detectSiteType: refreshController.detectSiteType,
    hasAboutUpdates: refreshController.hasAboutUpdates,
    hasPendingApply: refreshController.hasPendingApply,
    loadAboutStatus: refreshController.loadAboutStatus,
    checkAboutUpdates: refreshController.checkAboutUpdates,
    updateAboutProject: refreshController.updateAboutProject,
    toggleErrorMute: refreshController.toggleErrorMute,
    togglePinned: refreshController.togglePinned,
    saveCurrentProfileAsConnectionProfile,
    copyRequestBody: refreshController.copyRequestBody,
    switchSiteProfile,
});

async function init() {
    installRequestTracker(refreshController.handleTrackedRequest);
    await refreshController.checkTransitHelper().catch(() => null);
    const html = await renderExtensionTemplateAsync(MODULE_NAME, 'settings');
    $('#extensions_settings2').append(html);
    installMenuEntry(() => focusTransitHubSettings(refreshController.syncSites));
    eventController.bindEvents(UI_TITLE);
    eventController.registerSyncEvents();
    render(state);
    await refreshController.syncSites();
    await refreshController.runStartupRefreshes();
}

void init();

