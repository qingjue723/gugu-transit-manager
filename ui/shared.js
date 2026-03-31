import { escapeHtml } from './formatters.js';

const DETAIL_TABS = [
    { id: 'overview', label: '概览' },
    { id: 'records', label: '记录' },
    { id: 'settings', label: '设置' },
];

export function renderIconAction(site, action, icon, title, extra = '') {
    return `
        <button class="transit-hub-icon-action" type="button" data-action="${action}" data-site-key="${site.key}" aria-label="${escapeHtml(title)}" title="${escapeHtml(title)}" ${extra}>
            <i class="${icon}"></i>
        </button>
    `;
}

export function renderOptionalIconAction(site, options) {
    const { action, icon, title, enabled } = options;
    return renderIconAction(site, action, icon, title, enabled ? '' : 'disabled');
}

export function renderStatusBadges(site) {
    return `
        ${site.meta?.pinned ? '<span class="transit-hub-badge">置顶</span>' : ''}
        ${site.isCurrent ? '<span class="transit-hub-badge transit-hub-badge-accent">正在使用</span>' : ''}
        ${site.isCurrentOnly ? '<span class="transit-hub-badge">临时</span>' : ''}
    `;
}

export function renderRowMetric(label, value, tone) {
    return `
        <div class="transit-hub-row-metric transit-hub-row-metric-${tone}">
            <span class="transit-hub-row-metric-label">${label}</span>
            <strong class="transit-hub-row-metric-value">${value}</strong>
        </div>
    `;
}

export function renderSummaryMetric(label, value, tone = '') {
    const toneClass = tone ? ` transit-hub-summary-metric-${tone}` : '';
    return `
        <div class="transit-hub-summary-metric${toneClass}">
            <span class="transit-hub-summary-label">${label}</span>
            <strong class="transit-hub-summary-value">${value}</strong>
        </div>
    `;
}

export function renderTabBar(activeTab) {
    return `
        <nav class="transit-hub-tabs">
            ${DETAIL_TABS.map(tab => `
                <button
                    class="transit-hub-tab ${activeTab === tab.id ? 'transit-hub-tab-active' : ''}"
                    type="button"
                    data-action="switch-tab"
                    data-tab="${tab.id}">
                    ${tab.label}
                </button>
            `).join('')}
        </nav>
    `;
}
