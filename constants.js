export const MODULE_NAME = 'third-party/gugu-transit-manager';
export const EXTENSION_NAME = 'gugu-transit-manager';
export const SETTINGS_KEY = 'transitHub';
export const MENU_ENTRY_ID = 'transit_hub_menu_entry';
export const UI_TITLE = '咕咕助手 - 中转管理';
export const HELPER_BASE_URL = '/api/plugins/transit_hub_server';
export const CURRENT_PROFILE_ID = '__transit_current__';
export const CURRENT_ONLY_KEY = '__transit_current_only__';
export const UNKNOWN_ADAPTER_ID = '';
export const TRANSIT_INSTALL_MARKER_FILE = '.install-marker.json';
export const TRANSIT_MARKER_TTL_MS = 10 * 60 * 1000;

export const DEFAULT_SETTINGS = {
    version: 8,
    siteMetaByUrl: {},
    siteStateByUrl: {},
};

export const REQUEST_HISTORY_LIMIT = 7;
export const BALANCE_HISTORY_LIMIT = 20;
export const REFRESH_EVENT_HISTORY_LIMIT = 50;

export const ADAPTERS = [
    { id: 'new-api', displayName: 'New API 系', defaults: { homepage: '/' } },
    { id: 'one-api', displayName: 'One API 系', defaults: { homepage: '/' } },
    { id: 'one-hub', displayName: 'One Hub 系', defaults: { homepage: '/' } },
    { id: 'done-hub', displayName: 'Done Hub 系', defaults: { homepage: '/' } },
    { id: 'veloera', displayName: 'Veloera 面板', defaults: { homepage: '/' } },
    { id: 'sub2api', displayName: 'Sub2API 面板', defaults: { homepage: '/' } },
];

export const LINK_LABELS = {
    homepage: '站点页面',
    benefit: '福利站',
    status: '模型状态',
    source: '发布页',
};

export const ALLOW_EMPTY = ['stop-strings', 'start-reply-with'];

export const CC_COMMANDS = [
    'api',
    'preset',
    'api',
    'api-url',
    'model',
    'proxy',
    'stop-strings',
    'start-reply-with',
    'reasoning-template',
    'prompt-post-processing',
    'secret-id',
    'regex-preset',
];

export const TC_COMMANDS = [
    'api',
    'preset',
    'api-url',
    'model',
    'sysprompt',
    'sysprompt-state',
    'instruct',
    'context',
    'instruct-state',
    'tokenizer',
    'stop-strings',
    'start-reply-with',
    'reasoning-template',
    'secret-id',
    'regex-preset',
];
