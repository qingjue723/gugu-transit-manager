import { ADAPTERS } from '../constants.js';

export function escapeHtml(value) {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

export function withTitle(text) {
    return `title="${escapeHtml(text || '')}"`;
}

export function formatAmount(value) {
    const amount = Number(value);
    if (!Number.isFinite(amount)) {
        return '--';
    }

    if (Math.abs(amount) >= 1000) return amount.toFixed(0);
    if (Math.abs(amount) >= 100) return amount.toFixed(1);
    return amount.toFixed(2);
}

export function formatCount(value) {
    const count = Number(value);
    return Number.isFinite(count) ? String(count) : '--';
}

export function formatDelta(value) {
    const amount = Number(value);
    if (!Number.isFinite(amount)) {
        return '--';
    }

    const prefix = amount > 0 ? '+' : '';
    return `${prefix}${formatAmount(amount)}`;
}

export function formatDateTime(value) {
    if (!value) {
        return '未刷新';
    }

    try {
        const target = new Date(value);
        const timestamp = target.getTime();
        if (!Number.isFinite(timestamp)) {
            return String(value);
        }

        const now = Date.now();
        const diffMs = Math.max(0, now - timestamp);
        const diffSeconds = Math.floor(diffMs / 1000);
        const diffMinutes = Math.floor(diffSeconds / 60);
        const diffHours = Math.floor(diffMinutes / 60);
        const diffDays = Math.floor(diffHours / 24);

        if (diffSeconds < 10) {
            return '刚刚';
        }

        if (diffMinutes < 60) {
            return `${Math.max(1, diffMinutes)}分钟前`;
        }

        if (diffHours < 24) {
            return `${diffHours}小时前`;
        }

        if (diffDays < 7) {
            return `${diffDays}天前`;
        }

        const year = target.getFullYear();
        const month = String(target.getMonth() + 1).padStart(2, '0');
        const day = String(target.getDate()).padStart(2, '0');
        const hour = String(target.getHours()).padStart(2, '0');
        const minute = String(target.getMinutes()).padStart(2, '0');
        return `${year}/${month}/${day} ${hour}:${minute}`;
    } catch {
        return String(value);
    }
}

export function formatDisplayUrl(value) {
    if (!value) {
        return '--';
    }

    try {
        const parsed = new URL(String(value));
        const pathname = parsed.pathname.replace(/\/+$/, '');
        return `${parsed.host}${pathname}`;
    } catch {
        return String(value)
            .replace(/^https?:\/\//i, '')
            .replace(/\/+$/, '');
    }
}

export function formatSource(source) {
    if (source === 'manual') return '手动';
    if (source === 'detected') return '已探测';
    return '自动';
}

export function getDeltaTone(value) {
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount === 0) {
        return '';
    }

    return amount < 0 ? 'down' : 'up';
}

export function getAdapterName(adapterId) {
    return ADAPTERS.find(item => item.id === adapterId)?.displayName || adapterId || '未识别';
}
