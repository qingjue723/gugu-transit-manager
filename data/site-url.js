const SITE_SUFFIX_PATTERNS = [
    /\/v1$/i,
    /\/chat\/completions$/i,
    /\/completions$/i,
    /\/responses$/i,
    /\/embeddings$/i,
];

function stripApiSuffix(pathname) {
    let nextPath = pathname.replace(/\/+$/, '') || '/';
    let changed = true;

    while (changed) {
        changed = false;
        for (const pattern of SITE_SUFFIX_PATTERNS) {
            if (!pattern.test(nextPath)) {
                continue;
            }

            nextPath = nextPath.replace(pattern, '') || '/';
            changed = true;
        }
    }

    return nextPath === '/' ? '/' : nextPath.replace(/\/+$/, '');
}

export function normalizeBaseUrl(value) {
    const trimmed = String(value ?? '').trim();
    if (!trimmed) {
        return '';
    }

    try {
        const parsed = new URL(trimmed);
        const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
        parsed.pathname = pathname;
        parsed.search = '';
        parsed.hash = '';
        return parsed.toString().replace(/\/$/, pathname === '/' ? '/' : '');
    } catch {
        return trimmed;
    }
}

export function getSiteKey(value) {
    const normalized = normalizeBaseUrl(value);
    if (!normalized) {
        return '';
    }

    try {
        const parsed = new URL(normalized);
        parsed.pathname = stripApiSuffix(parsed.pathname);
        parsed.search = '';
        parsed.hash = '';
        return parsed.toString().replace(/\/$/, parsed.pathname === '/' ? '/' : '');
    } catch {
        return normalized;
    }
}

export function getSiteRootUrl(value) {
    return getSiteKey(value);
}

export function joinUrl(baseUrl, path) {
    if (!baseUrl || !path) {
        return '';
    }

    try {
        const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
        return new URL(path, base).toString();
    } catch {
        return '';
    }
}

export function trimUrlForDisplay(value) {
    if (!value) {
        return '';
    }

    try {
        const parsed = new URL(value);
        if (parsed.pathname === '/') {
            parsed.pathname = '';
            return parsed.toString().replace(/\/$/, '');
        }

        parsed.pathname = parsed.pathname.replace(/\/+$/, '');
        return parsed.toString();
    } catch {
        return String(value).replace(/\/+$/, '');
    }
}
