import { renderAbout } from './ui/about-view.js';
import { renderDetail } from './ui/detail-view.js';
import { renderHome } from './ui/home-view.js';

export function renderApp({ sites, selectedSiteKey, refreshingKeys, refreshAllPending, detailTab, homeGroup, showAbout, aboutStatus, aboutPending, dirtyForms }) {
    if (showAbout) {
        return `<section class="transit-hub-shell">${renderAbout({ aboutStatus, aboutPending })}</section>`;
    }

    const current = sites.find(site => site.key === selectedSiteKey);
    const body = current
        ? renderDetail(current, refreshingKeys.includes(current.key), detailTab, Boolean(dirtyForms?.[current.key]))
        : renderHome(sites, refreshingKeys, { refreshAllPending, homeGroup });

    return `<section class="transit-hub-shell">${body}</section>`;
}
