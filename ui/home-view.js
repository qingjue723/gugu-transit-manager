import { LINK_LABELS } from '../constants.js';
import {
    escapeHtml,
    formatAmount,
    formatCount,
    formatDateTime,
    formatDelta,
    formatDisplayUrl,
    getDeltaTone,
    withTitle,
} from './formatters.js';
import {
    renderIconAction,
    renderOptionalIconAction,
    renderRowMetric,
    renderStatusBadges,
} from './shared.js';

const ALL_GROUP_ID = '__all__';
const UNGROUPED_LABEL = '未分组';

function renderHealthIndicator(site) {
    const errorMessage = site.state?.error?.message || '';
    if (!errorMessage) {
        if (!site.primaryAlert) {
            return '';
        }

        return `<span class="transit-hub-error-indicator transit-hub-error-indicator-warning" ${withTitle(site.primaryAlert.message)}><i class="fa-solid fa-triangle-exclamation"></i></span>`;
    }

    const muted = Boolean(site.meta?.muteError);
    const title = muted ? `已忽略：${errorMessage}` : errorMessage;
    const cls = muted
        ? 'transit-hub-error-indicator transit-hub-error-indicator-muted'
        : 'transit-hub-error-indicator';
    const icon = muted ? 'fa-regular fa-bell-slash' : 'fa-solid fa-circle-exclamation';
    return `<span class="${cls}" ${withTitle(title)}><i class="${icon}"></i></span>`;
}

function renderSiteNote(site) {
    if (!site.note) {
        return '';
    }

    return `<div class="transit-hub-list-note" ${withTitle(site.note)}>${escapeHtml(site.note)}</div>`;
}

function renderSiteRefreshMeta(site, isRefreshing) {
    const refreshText = isRefreshing
        ? '刷新中…'
        : formatDateTime(site.state?.refresh?.lastSuccessAt || site.state?.refresh?.lastRefreshAt);
    const content = `最近刷新：${refreshText}`;
    return `<div class="transit-hub-list-note" ${withTitle(content)}>${escapeHtml(content)}</div>`;
}

function renderSiteGroupBadge(site) {
    if (!site.group || site.group === UNGROUPED_LABEL) {
        return '';
    }

    return `<span class="transit-hub-badge transit-hub-badge-soft" ${withTitle(site.group)}>${escapeHtml(site.group)}</span>`;
}

function renderSiteUrlLine(site) {
    const currentUrl = site.rootUrl || site.baseUrl;
    const displayUrl = formatDisplayUrl(currentUrl);
    return `
        <div class="transit-hub-list-url-line">
            <div class="transit-hub-list-url" ${withTitle(currentUrl)}>${escapeHtml(displayUrl)}</div>
            ${renderSiteGroupBadge(site)}
        </div>
    `;
}

function renderTopAlert(site) {
    if (!site.primaryAlert) {
        return '';
    }

    return `
        <div class="transit-hub-top-alert" ${withTitle(site.primaryAlert.message)}>
            <span class="transit-hub-badge transit-hub-badge-warning">${escapeHtml(site.primaryAlert.label)}</span>
            <span class="transit-hub-top-alert-text">${escapeHtml(site.primaryAlert.message)}</span>
        </div>
    `;
}

function renderActionBar(site, isRefreshing) {
    return `
        <div class="transit-hub-list-actions">
            ${renderHealthIndicator(site)}
            ${renderIconAction(site, 'refresh-site', isRefreshing ? 'fa-solid fa-spinner fa-spin' : 'fa-solid fa-rotate-right', '刷新', isRefreshing ? 'disabled' : '')}
            ${renderIconAction(site, 'open-homepage', 'fa-solid fa-arrow-up-right-from-square', LINK_LABELS.homepage)}
            ${renderOptionalIconAction(site, { action: 'open-benefit', icon: 'fa-solid fa-gift', title: LINK_LABELS.benefit, enabled: Boolean(site.links.benefit) })}
            ${renderOptionalIconAction(site, { action: 'open-status', icon: 'fa-solid fa-wave-square', title: LINK_LABELS.status, enabled: Boolean(site.links.status) })}
            ${renderOptionalIconAction(site, { action: 'open-source', icon: 'fa-solid fa-compass', title: LINK_LABELS.source, enabled: Boolean(site.links.source) })}
        </div>
    `;
}

function renderHomeMetrics(site) {
    if (site.state?.health !== 'ok') {
        return '';
    }

    const deltaTone = getDeltaTone(site.stats?.balanceDelta24h);
    return `
        <div class="transit-hub-list-foot">
            ${renderRowMetric('剩余', formatAmount(site.state?.balance?.amount), 'primary')}
            ${renderRowMetric('已使用', formatAmount(site.state?.balance?.usedAmount), 'secondary')}
            ${renderRowMetric('24h变化', formatDelta(site.stats?.balanceDelta24h), deltaTone)}
            ${renderRowMetric('模型', formatCount(site.state?.models?.items?.length), 'tertiary')}
        </div>
    `;
}

function renderHomeRow(site, isRefreshing) {
    return `
        <article class="transit-hub-list-row" data-current="${site.isCurrent ? 'true' : 'false'}" data-action="open-detail" data-site-key="${site.key}">
            ${renderTopAlert(site)}
            <div class="transit-hub-list-head">
                <div class="transit-hub-list-main">
                    <div class="transit-hub-list-title-line">
                        <h3 class="transit-hub-list-title" ${withTitle(site.displayName)}>${escapeHtml(site.displayName)}</h3>
                        <div class="transit-hub-list-badges">${renderStatusBadges(site)}</div>
                    </div>
                    ${renderSiteUrlLine(site)}
                    ${renderSiteRefreshMeta(site, isRefreshing)}
                    ${renderSiteNote(site)}
                </div>
                ${renderActionBar(site, isRefreshing)}
            </div>
            ${renderHomeMetrics(site)}
        </article>
    `;
}

function getGroupTabs(sites) {
    const groups = Array.from(new Set(sites.map(site => site.group || UNGROUPED_LABEL)))
        .sort((left, right) => {
            if (left === UNGROUPED_LABEL) return 1;
            if (right === UNGROUPED_LABEL) return -1;
            return left.localeCompare(right, 'zh-Hans-CN');
        });

    return [
        { id: ALL_GROUP_ID, label: '全部' },
        ...groups.map(group => ({ id: group, label: group })),
    ];
}

function renderGroupTabs(groups, activeId) {
    if (groups.length <= 1) {
        return '';
    }

    return `
        <nav class="transit-hub-home-tabs">
            ${groups.map(group => `
                <button
                    class="transit-hub-tab ${activeId === group.id ? 'transit-hub-tab-active' : ''}"
                    type="button"
                    data-action="switch-home-group"
                    data-group-id="${escapeHtml(group.id)}">
                    ${escapeHtml(group.label)}
                </button>
            `).join('')}
        </nav>
    `;
}

export function renderHome(sites, refreshingKeys, options) {
    const { refreshAllPending, homeGroup } = options;
    const groups = getGroupTabs(sites);
    const activeGroupId = groups.some(group => group.id === homeGroup) ? homeGroup : ALL_GROUP_ID;
    const visibleSites = activeGroupId === ALL_GROUP_ID
        ? sites
        : sites.filter(site => site.group === activeGroupId);

    return `
        <section class="transit-hub-view">
            <header class="transit-hub-header">
                <button class="transit-hub-primary" type="button" data-action="refresh-all" ${refreshAllPending ? 'disabled' : ''}>
                    ${refreshAllPending ? '全部刷新中…' : '全部刷新'}
                </button>
                <button class="transit-hub-action transit-hub-header-side" type="button" data-action="open-about">
                    关于
                </button>
            </header>
            ${renderGroupTabs(groups, activeGroupId)}
            <div class="transit-hub-list transit-hub-home-list">
                ${visibleSites.length
                    ? visibleSites.map(site => renderHomeRow(site, refreshingKeys.includes(site.key))).join('')
                    : '<div class="transit-hub-empty">这个分组还没有站点</div>'}
            </div>
        </section>
    `;
}
