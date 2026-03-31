const DEFAULT_REFRESH_INTERVAL_MINUTES = 30;

export const REFRESH_MODE_INTERVAL = 'interval';
export const REFRESH_MODE_MANUAL = 'manual';
export const UNGROUPED_LABEL = '未分组';

const META_TEXT_FIELDS = [
    'homepage',
    'refreshBaseUrl',
    'benefit',
    'status',
    'source',
    'panelAccessToken',
    'panelUserId',
    'adapterId',
    'note',
];

const STATE_MERGE_FIELDS = [
    'balance',
    'usage',
    'models',
    'error',
    'health',
    'detectedAdapterId',
    'detectedReason',
    'requestHistory',
    'balanceHistory',
    'refreshHistory',
];

export function normalizePositiveNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? number : null;
}

export function normalizeRefreshMode(value) {
    return String(value || '').trim() === REFRESH_MODE_INTERVAL ? REFRESH_MODE_INTERVAL : REFRESH_MODE_MANUAL;
}

export function normalizeGroupName(value) {
    return String(value || '').trim();
}

export function deriveRefreshPolicy(meta) {
    return {
        mode: normalizeRefreshMode(meta?.autoRefreshMode),
        intervalMinutes: normalizePositiveNumber(meta?.autoRefreshIntervalMinutes) || DEFAULT_REFRESH_INTERVAL_MINUTES,
    };
}

export function mergeMeta(target, source) {
    for (const key of META_TEXT_FIELDS) {
        if (!target[key] && source[key]) {
            target[key] = String(source[key]);
        }
    }

    if (!target.group && source?.group) {
        target.group = normalizeGroupName(source.group);
    }

    if (!target.autoRefreshMode && source?.autoRefreshMode) {
        target.autoRefreshMode = normalizeRefreshMode(source.autoRefreshMode);
    }

    if (target.muteError === undefined && source?.muteError !== undefined) {
        target.muteError = Boolean(source.muteError);
    }

    if (target.pinned === undefined && source?.pinned !== undefined) {
        target.pinned = Boolean(source.pinned);
    }

    if (target.muteError === undefined && source?.disableAutoRefresh !== undefined) {
        target.muteError = Boolean(source.disableAutoRefresh);
    }

    if (target.autoRefreshIntervalMinutes === undefined) {
        const interval = normalizePositiveNumber(source?.autoRefreshIntervalMinutes);
        if (interval !== null) {
            target.autoRefreshIntervalMinutes = interval;
        }
    }

    if (target.lowBalanceAlertThreshold === undefined) {
        const threshold = normalizePositiveNumber(source?.lowBalanceAlertThreshold);
        if (threshold !== null) {
            target.lowBalanceAlertThreshold = threshold;
        }
    }
}

export function mergeState(target, source) {
    for (const key of STATE_MERGE_FIELDS) {
        if (source[key] !== undefined && source[key] !== null && target[key] == null) {
            target[key] = source[key];
        }
    }

    if (!target.refresh && source.refresh) {
        target.refresh = source.refresh;
    }

    if (!target.lastProfileId && source.lastProfileId) {
        target.lastProfileId = source.lastProfileId;
    }
}
