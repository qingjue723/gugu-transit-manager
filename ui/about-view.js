import { escapeHtml } from './formatters.js';

const ABOUT_LINKS = [
    {
        label: '作者',
        value: '清绝',
        href: '',
        icon: 'fa-regular fa-user',
    },
    {
        label: '文档',
        value: 'blog.qjyg.de',
        href: 'https://blog.qjyg.de',
        icon: 'fa-solid fa-book-open',
    },
    {
        label: '前端仓库',
        value: 'canaan723/gugu-transit-manager',
        href: 'https://github.com/canaan723/gugu-transit-manager',
        icon: 'fa-brands fa-github',
    },
    {
        label: '插件仓库',
        value: 'canaan723/gugu-transit-manager-plugin',
        href: 'https://github.com/canaan723/gugu-transit-manager-plugin',
        icon: 'fa-brands fa-github',
    },
];

export function renderAbout() {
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
