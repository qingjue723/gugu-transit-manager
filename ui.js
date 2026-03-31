import { renderAbout } from './ui/about-view.js';
import { renderDetail } from './ui/detail-view.js';
import { renderHome } from './ui/home-view.js';

export function renderApp({ sites, selectedSiteKey, refreshingKeys, refreshAllPending, detailTab, homeGroup, showAbout }) {
    if (showAbout) {
        return `<section class="transit-hub-shell">${renderAbout()}</section>`;
    }

    const current = sites.find(site => site.key === selectedSiteKey);
    const body = current
        ? renderDetail(current, refreshingKeys.includes(current.key), detailTab)
        : renderHome(sites, refreshingKeys, { refreshAllPending, homeGroup });

    return `<section class="transit-hub-shell">${body}</section>`;
}
