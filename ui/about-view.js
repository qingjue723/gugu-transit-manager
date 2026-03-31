import { escapeHtml } from './formatters.js';

const ABOUT_LINKS = [
    { label: '作者', value: '清绝', href: '', icon: 'fa-regular fa-user' },
    { label: '文档', value: 'blog.qjyg.de', href: 'https://blog.qjyg.de', icon: 'fa-solid fa-book-open' },
    { label: '前端仓库', value: 'canaan723/gugu-transit-manager', href: 'https://github.com/canaan723/gugu-transit-manager', icon: 'fa-brands fa-github' },
    { label: '后端仓库', value: 'canaan723/gugu-transit-manager-plugin', href: 'https://github.com/canaan723/gugu-transit-manager-plugin', icon: 'fa-brands fa-github' },
];

function renderStateBadge(kind, text) {
    const className = {
        ok: 'transit-hub-badge-accent',
        warn: 'transit-hub-badge-warning',
        muted: 'transit-hub-badge-muted',
    }[kind] || 'transit-hub-badge-muted';
    return `<span class="transit-hub-badge ${className}">${escapeHtml(text)}</span>`;
}

function getRepoMeta(repo, updateInfo, pendingApply) {
    if (pendingApply?.frontendRefresh || pendingApply?.backendRestart) {
        if (pendingApply.frontendRefresh && pendingApply.backendRestart) {
            return '前端待刷新，后端待重启';
        }
        if (pendingApply.frontendRefresh) {
            return '前端已更新，刷新页面生效';
        }
        if (pendingApply.backendRestart) {
            return '后端已更新，重启酒馆生效';
        }
    }

    if (repo?.markerHint) {
        return repo.markerHint;
    }

    const errorText = String(updateInfo?.error || repo?.error || '').trim();
    if (errorText) {
        return errorText;
    }

    if (!repo) {
        return '未检测到';
    }

    if (repo.installed === false) {
        return '未安装';
    }

    if (updateInfo?.canCheckUpdates) {
        return updateInfo.updateAvailable
            ? `可更新 · 落后 ${updateInfo.behindCount} 次提交`
            : '已是最新';
    }

    if (repo.isGitRepo) {
        return repo.installType === 'global' ? '全局安装' : repo.installType === 'local' ? '当前用户安装' : '未检查更新';
    }

    return repo.installType === 'global' ? '全局安装' : repo.installType === 'local' ? '当前用户安装' : '当前不是 Git 仓库';
}

function renderRepoRow(label, repo, updateInfo, pendingApply = null) {
    const installed = repo?.installed;
    const version = repo?.version || repo?.manifestVersion || '未检测到';
    const badge = installed === true
        ? renderStateBadge('ok', '已安装')
        : installed === false
            ? renderStateBadge('warn', '未安装')
            : renderStateBadge('muted', '未检测');

    return `
        <div class="transit-hub-about-row">
            <div class="transit-hub-about-main">
                <div class="transit-hub-about-label">${escapeHtml(label)}</div>
                <div class="transit-hub-about-value">${escapeHtml(version)}</div>
                <div class="transit-hub-detail-meta">${escapeHtml(getRepoMeta(repo, updateInfo, pendingApply))}</div>
            </div>
            ${badge}
        </div>
    `;
}

function getUpdateActionText(aboutStatus, aboutPending) {
    if (aboutPending) {
        return '处理中…';
    }

    const pendingApply = aboutStatus?.pendingApply || null;
    if (pendingApply?.frontendRefresh && pendingApply?.backendRestart) {
        return '前端待刷新，后端待重启';
    }
    if (pendingApply?.frontendRefresh) {
        return '前端待刷新';
    }
    if (pendingApply?.backendRestart) {
        return '后端待重启';
    }

    const updates = aboutStatus?.updates || null;
    const frontend = updates?.frontend?.updateAvailable === true;
    const backend = updates?.backend?.updateAvailable === true;
    if (frontend && backend) {
        return '更新前后端';
    }
    if (frontend) {
        return '更新前端';
    }
    if (backend) {
        return '更新后端';
    }
    if (updates) {
        return '已是最新';
    }

    return '插件更新';
}

function renderPendingNote(pendingApply, statusError) {
    if (pendingApply?.frontendRefresh && pendingApply?.backendRestart) {
        return '前端已更新，刷新页面生效；后端已更新，重启酒馆生效。';
    }
    if (pendingApply?.frontendRefresh) {
        return '前端已更新，刷新页面后生效。';
    }
    if (pendingApply?.backendRestart) {
        return '后端已更新，重启酒馆后生效。';
    }
    if (statusError) {
        return statusError;
    }
    return '';
}

function renderStatusSection(aboutStatus, aboutPending) {
    const project = aboutStatus?.project || {};
    const updates = aboutStatus?.updates || null;
    const helperReady = Boolean(aboutStatus?.helper?.ready);
    const backendEnabled = project?.backendPluginEnabled;
    const statusError = String(aboutStatus?.error || '').trim();
    const pendingApply = aboutStatus?.pendingApply || null;
    const helperMeta = helperReady
        ? '可以使用刷新、探测、更新检查'
        : (statusError || '可能未安装、未重启，或后端插件未开启');
    const backendMeta = backendEnabled === true
        ? '酒馆配置里的后端插件总开关已开启'
        : backendEnabled === false
            ? '酒馆配置里的后端插件总开关未开启'
            : '连接后端插件后才能读取酒馆配置';
    const backendBadge = backendEnabled === true
        ? renderStateBadge('ok', '已开启')
        : backendEnabled === false
            ? renderStateBadge('warn', '未开启')
            : renderStateBadge('muted', '未检测');
    const updateActionText = getUpdateActionText(aboutStatus, aboutPending);
    const pendingNote = renderPendingNote(pendingApply, statusError);

    return `
        <section class="transit-hub-panel transit-hub-about-hero">
            <div class="transit-hub-group-head">
                <div class="transit-hub-section-title">项目状态</div>
                <div class="transit-hub-group-meta">${aboutPending ? '处理中…' : '可操作'}</div>
            </div>
            ${pendingNote ? `<div class="transit-hub-about-banner">${escapeHtml(pendingNote)}</div>` : ''}
            <div class="transit-hub-about-grid">
                <div class="transit-hub-about-row">
                    <div class="transit-hub-about-main">
                        <div class="transit-hub-about-label">后端插件连接</div>
                        <div class="transit-hub-about-value">${helperReady ? '连接正常' : '未连接'}</div>
                        <div class="transit-hub-detail-meta">${escapeHtml(helperMeta)}</div>
                    </div>
                    ${renderStateBadge(helperReady ? 'ok' : 'warn', helperReady ? '正常' : '异常')}
                </div>
                <div class="transit-hub-about-row">
                    <div class="transit-hub-about-main">
                        <div class="transit-hub-about-label">后端插件开关</div>
                        <div class="transit-hub-about-value">${backendEnabled === true ? '已开启' : backendEnabled === false ? '未开启' : '未检测'}</div>
                        <div class="transit-hub-detail-meta">${escapeHtml(backendMeta)}</div>
                    </div>
                    ${backendBadge}
                </div>
                ${renderRepoRow('前端扩展', project?.frontend, updates?.frontend, {
                    frontendRefresh: pendingApply?.frontendRefresh,
                    backendRestart: false,
                })}
                ${renderRepoRow('后端插件', project?.backend, updates?.backend, {
                    frontendRefresh: false,
                    backendRestart: pendingApply?.backendRestart,
                })}
            </div>
            <div class="transit-hub-detail-actions transit-hub-detail-actions-single">
                <button class="transit-hub-primary" type="button" data-action="manage-project-updates" ${aboutPending ? 'disabled' : ''}>${escapeHtml(updateActionText)}</button>
            </div>
        </section>
    `;
}

export function renderAbout({ aboutStatus, aboutPending }) {
    return `
        <section class="transit-hub-view">
            <header class="transit-hub-detail-top">
                <button class="transit-hub-back" type="button" data-action="back-home">返回</button>
                <div class="transit-hub-detail-head">
                    <div class="transit-hub-detail-title-line">
                        <h2 class="transit-hub-title">关于</h2>
                    </div>
                    <div class="transit-hub-subtitle">咕咕助手 - 中转管理</div>
                </div>
                <div></div>
            </header>

            ${renderStatusSection(aboutStatus, aboutPending)}

            <section class="transit-hub-panel transit-hub-about-hero">
                <div class="transit-hub-group-head">
                    <div class="transit-hub-section-title">项目信息</div>
                </div>
                <div class="transit-hub-about-grid">
                    ${ABOUT_LINKS.map(item => `
                        <div class="transit-hub-about-row">
                            <div class="transit-hub-about-main">
                                <div class="transit-hub-about-label">${escapeHtml(item.label)}</div>
                                <div class="transit-hub-about-value">${escapeHtml(item.value)}</div>
                            </div>
                            ${item.href
                                ? `<button class="transit-hub-icon-action" type="button" data-action="open-external" data-url="${escapeHtml(item.href)}" aria-label="打开${escapeHtml(item.label)}" title="打开${escapeHtml(item.label)}">
                                    <i class="${item.icon}"></i>
                                </button>`
                                : `<span class="transit-hub-about-icon"><i class="${item.icon}"></i></span>`}
                        </div>
                    `).join('')}
                </div>
            </section>

            <section class="transit-hub-panel">
                <div class="transit-hub-group-head">
                    <div class="transit-hub-section-title">开源协议</div>
                </div>
                <div class="transit-hub-about-license">AGPL-3.0-or-later</div>
                <div class="transit-hub-detail-meta">你可以免费使用、修改和分发本项目；公开分发修改版或以网络服务形式提供时，需要继续提供对应源码与协议文本。</div>
            </section>
        </section>
    `;
}
