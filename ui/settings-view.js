import { LINK_LABELS } from '../constants.js';
import { escapeHtml, formatSource, getAdapterName } from './formatters.js';
import { renderIconAction } from './shared.js';

function renderAdapterOptions(adapters, selectedValue) {
    return [
        '<option value="">自动识别</option>',
        ...adapters.map(adapter => `<option value="${escapeHtml(adapter.id)}" ${adapter.id === selectedValue ? 'selected' : ''}>${escapeHtml(adapter.displayName)}</option>`),
    ].join('');
}

function renderLinkEditor(site, options) {
    const { field, label, action, icon, buttonLabel, value, placeholder, required } = options;
    const url = value ?? site.meta?.[field] ?? '';
    return `
        <div class="transit-hub-link-row">
            <div class="transit-hub-link-head">
                <span class="transit-hub-link-label">${label}</span>
                ${renderIconAction(site, action, icon, buttonLabel, required || url ? '' : 'disabled')}
            </div>
            <input name="${field}" value="${escapeHtml(url)}" placeholder="${escapeHtml(placeholder || '')}">
        </div>
    `;
}

function renderSaveBar(label) {
    return `
        <div class="transit-hub-detail-actions transit-hub-detail-actions-single transit-hub-settings-savebar">
            <button class="transit-hub-primary" type="submit">${label}</button>
        </div>
    `;
}

export function renderSettingsTab(site, adapters) {
    return `
        <div class="transit-hub-settings-stack">
            <form class="transit-hub-panel transit-hub-form" data-action="save-meta" data-site-key="${site.key}" data-form-scope="refresh">
                <section class="transit-hub-group">
                    <div class="transit-hub-group-head">
                        <div class="transit-hub-section-title">刷新与鉴权</div>
                        <div class="transit-hub-group-meta">生效类型：${escapeHtml(getAdapterName(site.adapterId))} · ${escapeHtml(formatSource(site.adapterSource))}</div>
                    </div>
                    <div class="transit-hub-group-grid">
                        <label class="transit-hub-field">
                            <span>站点类型</span>
                            <select name="adapterId">${renderAdapterOptions(adapters, site.meta.adapterId || '')}</select>
                        </label>
                        <label class="transit-hub-field">
                            <span>余额提醒</span>
                            <input type="number" min="0.01" step="0.01" name="lowBalanceAlertThreshold" value="${escapeHtml(site.meta.lowBalanceAlertThreshold || '')}" placeholder="留空关闭">
                        </label>
                        <div class="transit-hub-inline-setting transit-hub-field-wide">
                            <label class="transit-hub-toggle transit-hub-inline-setting-toggle">
                                <input type="checkbox" name="enableIntervalRefresh" ${site.refreshPolicy?.mode === 'interval' ? 'checked' : ''}>
                                <span>定时刷新</span>
                            </label>
                            <label class="transit-hub-field transit-hub-inline-setting-field">
                                <span>分钟间隔</span>
                                <input
                                    type="number"
                                    min="1"
                                    step="1"
                                    name="autoRefreshIntervalMinutes"
                                    value="${escapeHtml(site.meta.autoRefreshIntervalMinutes || '')}"
                                    placeholder="分钟"
                                    ${site.refreshPolicy?.mode === 'interval' ? '' : 'disabled'}>
                            </label>
                        </div>
                        <label class="transit-hub-field transit-hub-field-wide">
                            <span>请求地址</span>
                            <input name="refreshBaseUrl" value="${escapeHtml(site.refreshBaseUrl || site.rootUrl || site.baseUrl || '')}" placeholder="默认使用主域名">
                        </label>
                        <label class="transit-hub-field transit-hub-field-wide">
                            <span>面板令牌</span>
                            <input name="panelAccessToken" value="${escapeHtml(site.meta.panelAccessToken || '')}" placeholder="需要时填写">
                        </label>
                        <label class="transit-hub-field">
                            <span>用户 ID</span>
                            <input name="panelUserId" value="${escapeHtml(site.meta.panelUserId || '')}" placeholder="需要时填写">
                        </label>
                    </div>
                </section>
                ${renderSaveBar('保存刷新设置')}
            </form>

            <form class="transit-hub-panel transit-hub-form" data-action="save-meta" data-site-key="${site.key}" data-form-scope="display">
                <section class="transit-hub-group">
                    <div class="transit-hub-group-head">
                        <div class="transit-hub-section-title">分组与入口</div>
                    </div>
                    <div class="transit-hub-group-grid">
                        <label class="transit-hub-field">
                            <span>分组</span>
                            <input name="group" value="${escapeHtml(site.meta.group || '')}" placeholder="例如：主用 / 备用 / 公益站">
                        </label>
                        <label class="transit-hub-field">
                            <span>备注</span>
                            <input name="note" value="${escapeHtml(site.note || '')}" placeholder="例如：主力 / 白天稳">
                        </label>
                    </div>
                </section>

                <section class="transit-hub-group">
                    <div class="transit-hub-group-head">
                        <div class="transit-hub-section-title">站点入口</div>
                    </div>
                    <div class="transit-hub-link-list">
                        ${renderLinkEditor(site, {
                            field: 'homepage',
                            label: '站点页面',
                            action: 'open-homepage',
                            icon: 'fa-solid fa-arrow-up-right-from-square',
                            buttonLabel: LINK_LABELS.homepage,
                            value: site.links.homepage,
                            placeholder: '默认使用主域名',
                            required: true,
                        })}
                        ${renderLinkEditor(site, {
                            field: 'benefit',
                            label: '福利站',
                            action: 'open-benefit',
                            icon: 'fa-solid fa-gift',
                            buttonLabel: LINK_LABELS.benefit,
                            value: site.meta?.benefit || '',
                            placeholder: '留空隐藏',
                            required: false,
                        })}
                        ${renderLinkEditor(site, {
                            field: 'status',
                            label: '模型状态页',
                            action: 'open-status',
                            icon: 'fa-solid fa-wave-square',
                            buttonLabel: LINK_LABELS.status,
                            value: site.meta?.status || '',
                            placeholder: '留空隐藏',
                            required: false,
                        })}
                        ${renderLinkEditor(site, {
                            field: 'source',
                            label: '发布页',
                            action: 'open-source',
                            icon: 'fa-solid fa-compass',
                            buttonLabel: LINK_LABELS.source,
                            value: site.meta?.source || '',
                            placeholder: '留空隐藏',
                            required: false,
                        })}
                    </div>
                </section>
                ${renderSaveBar('保存显示设置')}
            </form>
        </div>
    `;
}
