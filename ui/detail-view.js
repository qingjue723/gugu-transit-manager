import { ADAPTERS } from '../constants.js';
import {
    escapeHtml,
    formatAmount,
    formatCount,
    formatDateTime,
    formatDelta,
    getAdapterName,
    getDeltaTone,
    withTitle,
} from './formatters.js';
import { renderRecordsTab } from './records-view.js';
import { renderSettingsTab } from './settings-view.js';
import { renderIconAction, renderSummaryMetric, renderTabBar } from './shared.js';

const MODEL_SELECT_SIZE = 8;

function renderModels(site) {
    const items = Array.isArray(site.state?.models?.items) ? site.state.models.items : [];
    if (!items.length) {
        return '<div class="transit-hub-empty">还没有模型数据</div>';
    }

    return `
        <details class="transit-hub-models">
            <summary class="transit-hub-models-summary">
                <span>模型列表</span>
                <strong>${formatCount(items.length)}</strong>
            </summary>
            <div class="transit-hub-models-panel">
                <select class="transit-hub-models-select" size="${Math.min(items.length, MODEL_SELECT_SIZE)}">
                    ${items.map(item => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`).join('')}
                </select>
            </div>
        </details>
    `;
}

function renderProfileRow(site, profile) {
    const isCurrent = profile.id && profile.id === site.selectedProfileId;
    const isRefreshSource = profile.id && profile.id === site.refreshProfile?.id;
    const badge = isCurrent ? '当前使用' : (isRefreshSource ? '默认刷新' : '已绑定');
    return `
        <div class="transit-hub-inline-row">
            <div class="transit-hub-inline-main">
                <div class="transit-hub-inline-title-line">
                    <strong class="transit-hub-inline-title" ${withTitle(profile.name)}>${escapeHtml(profile.name)}</strong>
                    <span class="transit-hub-badge ${isCurrent ? 'transit-hub-badge-accent' : ''}">${badge}</span>
                </div>
                <div class="transit-hub-inline-meta">${escapeHtml(profile.model || profile.apiType || '未命名')}</div>
            </div>
            <button class="transit-hub-action" type="button" data-action="switch-profile" data-site-key="${site.key}" data-profile-id="${profile.id}" ${isCurrent ? 'disabled' : ''}>
                ${isCurrent ? '已在用' : '切换'}
            </button>
        </div>
    `;
}

function renderBoundProfiles(site) {
    const profiles = Array.isArray(site.linkedProfiles) ? site.linkedProfiles : [];
    if (!profiles.length) {
        return '<div class="transit-hub-empty">没有可切换配置</div>';
    }

    return `
        <section class="transit-hub-panel">
            <div class="transit-hub-group-head">
                <div class="transit-hub-section-title">切配置</div>
                <div class="transit-hub-group-meta">${formatCount(profiles.length)} 个</div>
            </div>
            <div class="transit-hub-inline-list">
                ${profiles.map(profile => renderProfileRow(site, profile)).join('')}
            </div>
        </section>
    `;
}

function renderAlertPanel(site) {
    const alerts = Array.isArray(site.alerts) ? site.alerts : [];
    if (!alerts.length) {
        return '';
    }

    return `
        <section class="transit-hub-panel">
            <div class="transit-hub-group-head">
                <div class="transit-hub-section-title">提醒</div>
                <div class="transit-hub-group-meta">${formatCount(alerts.length)} 条</div>
            </div>
            <div class="transit-hub-alert-list">
                ${alerts.map(alert => `
                    <div class="transit-hub-alert-item">
                        <span class="transit-hub-badge transit-hub-badge-warning">${escapeHtml(alert.label)}</span>
                        <span class="transit-hub-alert-text">${escapeHtml(alert.message)}</span>
                    </div>
                `).join('')}
            </div>
        </section>
    `;
}

function renderErrorPanel(site) {
    const errorMessage = site.state?.error?.message || '';
    if (!errorMessage) {
        return '';
    }

    const muted = Boolean(site.meta?.muteError);
    return `
        <details class="transit-hub-error-panel" data-muted="${muted ? 'true' : 'false'}" ${muted ? '' : 'open'}>
            <summary class="transit-hub-error-summary">
                <span>错误</span>
                <span class="transit-hub-error-summary-meta">${muted ? '已忽略' : '已展开'}</span>
            </summary>
            <div class="transit-hub-error-detail">${escapeHtml(errorMessage)}</div>
            <div class="transit-hub-error-panel-head">
                <div class="transit-hub-detail-meta">更新时间：${escapeHtml(formatDateTime(site.state?.error?.at))}</div>
                <button class="transit-hub-action" type="button" data-action="toggle-error-mute" data-site-key="${site.key}">
                    ${muted ? '取消忽略' : '忽略错误'}
                </button>
            </div>
        </details>
    `;
}

function renderOverviewTab(site) {
    const balanceTone = getDeltaTone(site.stats?.balanceDelta24h);
    return `
        ${renderAlertPanel(site)}
        <section class="transit-hub-panel">
            <div class="transit-hub-summary-grid">
                ${renderSummaryMetric('剩余', formatAmount(site.state?.balance?.amount), 'primary')}
                ${renderSummaryMetric('已使用', formatAmount(site.state?.balance?.usedAmount), 'secondary')}
                ${renderSummaryMetric('24h变化', formatDelta(site.stats?.balanceDelta24h), balanceTone)}
                ${renderSummaryMetric('24h已用', formatDelta(site.stats?.usedDelta24h), 'secondary')}
                ${renderSummaryMetric('请求数', formatCount(site.state?.usage?.requests))}
                ${renderSummaryMetric('模型数', formatCount(site.state?.models?.items?.length))}
            </div>
            <div class="transit-hub-detail-meta">最近刷新：${escapeHtml(formatDateTime(site.state?.refresh?.lastSuccessAt || site.state?.refresh?.lastRefreshAt))}</div>
            ${site.note ? `<div class="transit-hub-detail-meta">${escapeHtml(site.note)}</div>` : ''}
        </section>
        ${site.isCurrentOnly ? `
            <section class="transit-hub-panel">
                <div class="transit-hub-detail-actions transit-hub-detail-actions-single">
                    <button class="transit-hub-primary" type="button" data-action="save-current-profile" data-site-key="${site.key}">
                        保存为配置
                    </button>
                </div>
            </section>
        ` : ''}
        ${renderBoundProfiles(site)}
        ${renderErrorPanel(site)}
        <section class="transit-hub-panel">
            ${renderModels(site)}
        </section>
    `;
}

function renderTabContent(site, detailTab) {
    if (detailTab === 'records') {
        return renderRecordsTab(site);
    }

    if (detailTab === 'settings') {
        return renderSettingsTab(site, ADAPTERS);
    }

    return renderOverviewTab(site);
}

export function renderDetail(site, isRefreshing, detailTab, isDirty = false) {
    const pinTitle = site.meta?.pinned ? '取消置顶' : '置顶';
    return `
        <section class="transit-hub-view">
            <header class="transit-hub-detail-top">
                <button class="transit-hub-back" type="button" data-action="back-home">返回</button>
                <div class="transit-hub-detail-head">
                    <div class="transit-hub-detail-title-line">
                        <h2 class="transit-hub-title" ${withTitle(site.displayName)}>${escapeHtml(site.displayName)}</h2>
                        ${site.meta?.pinned ? '<span class="transit-hub-badge">置顶</span>' : ''}
                    </div>
                    <div class="transit-hub-subtitle">${escapeHtml(getAdapterName(site.adapterId))}</div>
                </div>
                <div class="transit-hub-detail-top-actions">
                    ${renderIconAction(site, 'toggle-pinned', site.meta?.pinned ? 'fa-solid fa-star' : 'fa-regular fa-star', pinTitle, site.meta?.pinned ? 'data-active="true"' : '')}
                    <button class="transit-hub-primary" type="button" data-action="refresh-site" data-site-key="${site.key}" ${isRefreshing ? 'disabled' : ''}>
                        ${isRefreshing ? '刷新中…' : '刷新'}
                    </button>
                </div>
            </header>
            ${isDirty && detailTab === 'settings' ? '<div class="transit-hub-dirty-hint">设置有未保存的修改</div>' : ''}
            ${renderTabBar(detailTab)}
            ${renderTabContent(site, detailTab)}
        </section>
    `;
}
