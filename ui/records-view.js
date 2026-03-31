import {
    escapeHtml,
    formatCount,
    formatDateTime,
    formatDelta,
    getDeltaTone,
} from './formatters.js';
import { renderSummaryMetric } from './shared.js';

function renderWindowStatsPanel(title, stats, footer = '') {
    return `
        <section class="transit-hub-panel">
            <div class="transit-hub-group-head">
                <div class="transit-hub-section-title">${title}</div>
            </div>
            <div class="transit-hub-summary-grid transit-hub-record-grid">
                ${renderSummaryMetric('余额变化', formatDelta(stats?.balanceDelta), getDeltaTone(stats?.balanceDelta))}
                ${renderSummaryMetric('已用变化', formatDelta(stats?.usedDelta), 'secondary')}
                ${renderSummaryMetric('请求次数', formatCount(stats?.requestCount))}
                ${renderSummaryMetric('错误次数', formatCount(stats?.errorCount))}
            </div>
            ${footer ? `<div class="transit-hub-detail-meta">${escapeHtml(footer)}</div>` : ''}
        </section>
    `;
}

function normalizeErrorText(value) {
    const text = String(value || '').trim();
    if (!text) {
        return '';
    }

    return text
        .replace(/^request to .*? failed, reason:\s*/i, '')
        .replace(/^fetch failed:\s*/i, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function buildRequestSummary(request) {
    if (request.ok) {
        return {
            badge: `成功 ${request.status || ''}`.trim(),
            tone: 'success',
            lines: [],
        };
    }

    const badge = `失败 ${request.status || ''}`.trim();
    const lines = [];
    const statusText = String(request.statusText || '').trim();
    const errorText = normalizeErrorText(request.error);

    if (statusText) {
        lines.push(statusText);
    }

    if (errorText && errorText !== statusText) {
        lines.push(errorText);
    }

    return {
        badge,
        tone: 'danger',
        lines: lines.slice(0, 2),
    };
}

function renderRequestRow(site, request) {
    const summary = buildRequestSummary(request);

    return `
        <div class="transit-hub-inline-row transit-hub-request-row">
            <div class="transit-hub-inline-main transit-hub-request-main">
                <div class="transit-hub-inline-title-line transit-hub-request-title-line">
                    <strong class="transit-hub-inline-title transit-hub-request-title">${escapeHtml(request.model || '未识别模型')}</strong>
                    <span class="transit-hub-badge">${escapeHtml(request.method || 'POST')}</span>
                </div>
                <div class="transit-hub-request-meta">
                    <span class="transit-hub-inline-meta">${escapeHtml(formatDateTime(request.createdAt))}</span>
                    <span class="transit-hub-request-badge transit-hub-request-badge-${summary.tone}">${escapeHtml(summary.badge)}</span>
                </div>
                ${summary.lines.length ? `
                    <div class="transit-hub-request-errors">
                        ${summary.lines.map(line => `<div class="transit-hub-inline-meta transit-hub-request-error-line" title="${escapeHtml(line)}">${escapeHtml(line)}</div>`).join('')}
                    </div>
                ` : ''}
            </div>
            <button class="transit-hub-action" type="button" data-action="copy-request-body" data-site-key="${site.key}" data-request-id="${request.id}">
                复制详细信息
            </button>
        </div>
    `;
}

function renderRecentRequests(site) {
    const items = Array.isArray(site.state?.requestHistory) ? site.state.requestHistory : [];
    return `
        <section class="transit-hub-panel">
            <div class="transit-hub-group-head">
                <div class="transit-hub-section-title">最近请求</div>
                <div class="transit-hub-group-meta">${formatCount(items.length)} 条</div>
            </div>
            ${items.length
                ? `<div class="transit-hub-inline-list">${items.map(item => renderRequestRow(site, item)).join('')}</div>`
                : '<div class="transit-hub-empty">还没有请求记录</div>'}
        </section>
    `;
}

export function renderRecordsTab(site) {
    return `
        ${renderWindowStatsPanel('24小时', site.stats?.windows?.day)}
        ${renderWindowStatsPanel('7日', site.stats?.windows?.week)}
        ${renderRecentRequests(site)}
    `;
}
