import { BALANCE_HISTORY_LIMIT, REFRESH_EVENT_HISTORY_LIMIT, REQUEST_HISTORY_LIMIT } from '../constants.js';

function trimHistory(items, limit) {
    return Array.isArray(items) ? items.slice(0, limit) : [];
}

function buildRefreshHistory(site, timestamp, ok) {
    const entry = { at: timestamp, ok: Boolean(ok) };
    const currentHistory = trimHistory(site.state?.refreshHistory, REFRESH_EVENT_HISTORY_LIMIT);
    return trimHistory([entry, ...currentHistory], REFRESH_EVENT_HISTORY_LIMIT);
}

export function describeRefreshError(error) {
    const message = String(error?.message || error || '刷新失败。');
    if (/aborted due to timeout|The operation was aborted/i.test(message)) return '请求超时（70 秒）';
    if (/HTTP 504/i.test(message)) return '站点返回 504 网关超时';
    if (/HTTP 401/i.test(message)) return '鉴权失败（401）';
    if (/HTTP 403/i.test(message)) return '请求被拒绝（403）';
    if (/HTTP 404/i.test(message)) return '接口不存在（404）';
    return message;
}

function buildBalanceHistory(site, balance, timestamp) {
    const amount = Number(balance?.amount);
    const usedAmount = Number(balance?.usedAmount);
    if (!balance || (!Number.isFinite(amount) && !Number.isFinite(usedAmount))) {
        return trimHistory(site.state?.balanceHistory, BALANCE_HISTORY_LIMIT);
    }

    const nextEntry = {
        at: timestamp,
        amount: Number.isFinite(amount) ? amount : null,
        usedAmount: Number.isFinite(usedAmount) ? usedAmount : null,
    };
    const currentHistory = trimHistory(site.state?.balanceHistory, BALANCE_HISTORY_LIMIT);
    const latestEntry = currentHistory[0] || null;
    if (latestEntry
        && latestEntry.amount === nextEntry.amount
        && latestEntry.usedAmount === nextEntry.usedAmount) {
        return currentHistory;
    }

    return trimHistory([nextEntry, ...currentHistory], BALANCE_HISTORY_LIMIT);
}

export function buildSuccessState(site, snapshot, timestamp) {
    return {
        balance: snapshot.balance ?? null,
        usage: snapshot.usage
            ? { ...snapshot.usage, fetchedAt: timestamp }
            : (site.state?.usage || null),
        models: Array.isArray(snapshot.models)
            ? { items: snapshot.models, fetchedAt: timestamp }
            : (site.state?.models || null),
        error: null,
        health: 'ok',
        detectedAdapterId: site.state?.detectedAdapterId || '',
        detectedReason: site.state?.detectedReason || '',
        requestHistory: trimHistory(site.state?.requestHistory, REQUEST_HISTORY_LIMIT),
        balanceHistory: buildBalanceHistory(site, snapshot.balance, timestamp),
        refreshHistory: buildRefreshHistory(site, timestamp, true),
        lastProfileId: site.refreshProfile?.id || '',
        refresh: {
            lastRefreshAt: timestamp,
            lastSuccessAt: timestamp,
            refreshCount: Number(site.state?.refresh?.refreshCount || 0) + 1,
            failureCount: Number(site.state?.refresh?.failureCount || 0),
        },
    };
}

export function buildFailureState(site, error, timestamp) {
    return {
        ...site.state,
        error: { message: describeRefreshError(error), at: timestamp },
        health: 'failed',
        requestHistory: trimHistory(site.state?.requestHistory, REQUEST_HISTORY_LIMIT),
        balanceHistory: trimHistory(site.state?.balanceHistory, BALANCE_HISTORY_LIMIT),
        refreshHistory: buildRefreshHistory(site, timestamp, false),
        refresh: {
            lastRefreshAt: timestamp,
            lastSuccessAt: site.state?.refresh?.lastSuccessAt || '',
            refreshCount: Number(site.state?.refresh?.refreshCount || 0) + 1,
            failureCount: Number(site.state?.refresh?.failureCount || 0) + 1,
        },
        lastProfileId: site.refreshProfile?.id || site.state?.lastProfileId || '',
    };
}

export function appendRequestRecord(site, record) {
    return {
        ...site.state,
        requestHistory: trimHistory([record, ...(site.state?.requestHistory || [])], REQUEST_HISTORY_LIMIT),
        balanceHistory: trimHistory(site.state?.balanceHistory, BALANCE_HISTORY_LIMIT),
        refreshHistory: trimHistory(site.state?.refreshHistory, REFRESH_EVENT_HISTORY_LIMIT),
    };
}

export function shouldToastLowBalance(site, nextBalance) {
    const threshold = Number(site?.meta?.lowBalanceAlertThreshold);
    const nextAmount = Number(nextBalance?.amount);
    const previousAmount = Number(site?.state?.balance?.amount);
    if (!Number.isFinite(threshold) || !Number.isFinite(nextAmount) || nextAmount > threshold) {
        return false;
    }

    return !Number.isFinite(previousAmount) || previousAmount > threshold;
}
