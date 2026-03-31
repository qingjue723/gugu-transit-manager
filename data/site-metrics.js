import { normalizePositiveNumber } from './site-normalizers.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

function parseHistoryTime(value) {
    const time = new Date(value).getTime();
    return Number.isFinite(time) ? time : 0;
}

function findWindowBaseline(history, cutoffTime) {
    const items = Array.isArray(history) ? history : [];
    if (!items.length) {
        return null;
    }

    let earliestInWindow = null;
    for (const item of items) {
        const itemTime = parseHistoryTime(item?.at);
        if (!itemTime) {
            continue;
        }

        if (itemTime <= cutoffTime) {
            return item;
        }

        earliestInWindow = item;
    }

    return earliestInWindow || items[items.length - 1] || null;
}

function getReferenceTime(site) {
    const value = site.state?.refresh?.lastSuccessAt || site.state?.refresh?.lastRefreshAt || '';
    return parseHistoryTime(value) || Date.now();
}

function createCurrentBalanceEntry(site, referenceTime) {
    const amount = Number(site.state?.balance?.amount);
    const usedAmount = Number(site.state?.balance?.usedAmount);
    if (!Number.isFinite(amount) && !Number.isFinite(usedAmount)) {
        return null;
    }

    return {
        at: new Date(referenceTime).toISOString(),
        amount: Number.isFinite(amount) ? amount : null,
        usedAmount: Number.isFinite(usedAmount) ? usedAmount : null,
    };
}

function getTimelineEntries(site, referenceTime) {
    const entries = [];
    const currentEntry = createCurrentBalanceEntry(site, referenceTime);
    if (currentEntry) {
        entries.push(currentEntry);
    }

    const history = Array.isArray(site.state?.balanceHistory) ? site.state.balanceHistory : [];
    for (const item of history) {
        if (!item?.at || entries[0]?.at === item.at) {
            continue;
        }

        entries.push(item);
    }

    return entries;
}

function getWindowRequestStats(site, cutoffTime) {
    const history = Array.isArray(site.state?.requestHistory) ? site.state.requestHistory : [];
    const requests = history.filter(item => parseHistoryTime(item?.createdAt) >= cutoffTime);
    return {
        count: requests.length,
        latestAt: requests[0]?.createdAt || '',
    };
}

function getWindowRequestErrorCount(site, cutoffTime) {
    const history = Array.isArray(site.state?.requestHistory) ? site.state.requestHistory : [];
    return history.filter(item => parseHistoryTime(item?.createdAt) >= cutoffTime && item?.ok === false).length;
}

function buildWindowStats(site, windowMs) {
    const referenceTime = getReferenceTime(site);
    const timeline = getTimelineEntries(site, referenceTime);
    const currentBalance = Number(site.state?.balance?.amount);
    const currentUsed = Number(site.state?.balance?.usedAmount);
    const cutoffTime = referenceTime - windowMs;
    const baseline = findWindowBaseline(timeline, cutoffTime);
    const withinWindow = timeline.filter(item => parseHistoryTime(item?.at) >= cutoffTime);
    const baselineBalance = Number(baseline?.amount);
    const baselineUsed = Number(baseline?.usedAmount);
    const requestStats = getWindowRequestStats(site, cutoffTime);
    const errorCount = getWindowRequestErrorCount(site, cutoffTime);

    return {
        balanceDelta: Number.isFinite(currentBalance) && Number.isFinite(baselineBalance)
            ? currentBalance - baselineBalance
            : Number.isFinite(currentBalance) ? 0 : null,
        usedDelta: Number.isFinite(currentUsed) && Number.isFinite(baselineUsed)
            ? currentUsed - baselineUsed
            : Number.isFinite(currentUsed) ? 0 : null,
        requestCount: requestStats.count,
        errorCount,
        latestRequestAt: requestStats.latestAt,
    };
}

export function buildSiteStats(site) {
    const day = buildWindowStats(site, DAY_MS);
    const week = buildWindowStats(site, WEEK_MS);

    return {
        balanceDelta24h: day.balanceDelta,
        usedDelta24h: day.usedDelta,
        windows: {
            day,
            week,
        },
    };
}

export function buildSiteAlerts(site) {
    const alerts = [];
    const threshold = normalizePositiveNumber(site.meta?.lowBalanceAlertThreshold);
    const amount = Number(site.state?.balance?.amount);
    const failureCount = Number(site.state?.refresh?.failureCount || 0);

    if (threshold !== null && Number.isFinite(amount) && amount <= threshold) {
        alerts.push({
            type: 'balance',
            label: '余额低',
            message: `剩余 ${amount}，已低于提醒阈值 ${threshold}`,
        });
    }

    if (site.state?.error?.message && failureCount >= 3) {
        alerts.push({
            type: 'failure',
            label: `连错${failureCount}`,
            message: `已连续失败 ${failureCount} 次`,
        });
    }

    return alerts;
}
