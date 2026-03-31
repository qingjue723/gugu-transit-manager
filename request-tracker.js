const TRACKED_ENDPOINTS = new Set([
    '/api/backends/chat-completions/generate',
    '/api/backends/text-completions/generate',
]);

function normalizeUrl(input) {
    if (input instanceof Request) {
        return String(input.url || '');
    }

    return String(input || '');
}

function getTrackedPath(url) {
    if (!url) {
        return '';
    }

    try {
        return new URL(url, window.location.origin).pathname;
    } catch {
        return '';
    }
}

function parseBody(init) {
    if (!init || typeof init.body !== 'string') {
        return null;
    }

    try {
        return JSON.parse(init.body);
    } catch {
        return null;
    }
}

function tryParseJson(text) {
    if (!text) {
        return null;
    }

    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

function trimText(value, maxLength = 2000) {
    const text = String(value || '');
    if (text.length <= maxLength) {
        return text;
    }

    return `${text.slice(0, maxLength)}…`;
}

function extractErrorMessage(payload, fallback) {
    if (payload && typeof payload === 'object') {
        const direct = payload.error?.message || payload.error || payload.message || payload.detail;
        if (direct) {
            return String(direct);
        }
    }

    return fallback;
}

async function readErrorResponse(response) {
    try {
        const rawText = await response.clone().text();
        const json = tryParseJson(rawText);
        return {
            responseBody: json ?? trimText(rawText),
            error: extractErrorMessage(json, response.statusText || `HTTP ${response.status}`),
        };
    } catch {
        return {
            responseBody: null,
            error: response.statusText || `HTTP ${response.status}`,
        };
    }
}

function buildRecord(input, init) {
    const url = normalizeUrl(input);
    const path = getTrackedPath(url);
    if (!TRACKED_ENDPOINTS.has(path)) {
        return null;
    }

    return {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        endpoint: path,
        method: String(init?.method || 'GET').toUpperCase(),
        requestBody: parseBody(init),
        createdAt: new Date().toISOString(),
    };
}

export function installRequestTracker(onRecord) {
    if (globalThis.__transitHubRequestTrackerInstalled) {
        return;
    }

    globalThis.__transitHubRequestTrackerInstalled = true;
    const originalFetch = globalThis.fetch.bind(globalThis);

    globalThis.fetch = async function transitHubTrackedFetch(input, init) {
        const record = buildRecord(input, init);

        try {
            const response = await originalFetch(input, init);
            if (record) {
                const errorPayload = response.ok ? {} : await readErrorResponse(response);
                void onRecord({
                    ...record,
                    ok: response.ok,
                    status: response.status,
                    statusText: response.statusText || '',
                    ...errorPayload,
                });
            }
            return response;
        } catch (error) {
            if (record) {
                void onRecord({
                    ...record,
                    ok: false,
                    status: 0,
                    statusText: '',
                    error: String(error?.message || error || '请求失败'),
                    responseBody: null,
                });
            }
            throw error;
        }
    };
}
