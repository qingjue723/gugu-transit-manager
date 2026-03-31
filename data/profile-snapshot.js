import { main_api } from '../../../../../script.js';
import { extension_settings } from '../../../../extensions.js';
import { SlashCommandAbortController } from '../../../../slash-commands/SlashCommandAbortController.js';
import { SlashCommandDebugController } from '../../../../slash-commands/SlashCommandDebugController.js';
import { SlashCommandParser } from '../../../../slash-commands/SlashCommandParser.js';
import { SlashCommandScope } from '../../../../slash-commands/SlashCommandScope.js';
import { ALLOW_EMPTY, CC_COMMANDS, CURRENT_PROFILE_ID, TC_COMMANDS } from '../constants.js';
import { getSiteKey, normalizeBaseUrl } from './site-url.js';

function getNamedArgs() {
    return {
        _scope: new SlashCommandScope(),
        _abortController: new SlashCommandAbortController(),
        _debugController: new SlashCommandDebugController(),
        _parserFlags: {},
        _hasUnnamedArgument: false,
        quiet: 'true',
    };
}

function getCurrentCommands() {
    return main_api === 'openai' ? CC_COMMANDS : TC_COMMANDS;
}

export function readSavedProfiles() {
    const profiles = extension_settings.connectionManager?.profiles;
    if (!Array.isArray(profiles)) {
        return [];
    }

    return profiles
        .map(profile => ({
            id: String(profile.id || ''),
            name: String(profile.name || '未命名配置'),
            apiType: String(profile.api || ''),
            mode: String(profile.mode || ''),
            model: String(profile.model || ''),
            baseUrl: normalizeBaseUrl(profile['api-url']),
            siteKey: getSiteKey(profile['api-url']),
            secretId: String(profile['secret-id'] || ''),
        }))
        .filter(profile => profile.id && profile.baseUrl && profile.siteKey);
}

export function getSelectedProfileId() {
    return String(extension_settings.connectionManager?.selectedProfile || '');
}

export async function readCurrentProfileSnapshot() {
    const profile = { id: CURRENT_PROFILE_ID, mode: main_api === 'openai' ? 'cc' : 'tc' };

    for (const command of getCurrentCommands()) {
        const commandHandler = SlashCommandParser.commands[command];
        if (!commandHandler?.callback) {
            continue;
        }

        try {
            const value = await commandHandler.callback(getNamedArgs(), '');
            if (value || (ALLOW_EMPTY.includes(command) && value === '')) {
                profile[command] = value;
            }
        } catch (error) {
            console.warn('[Transit Hub] 读取当前配置失败:', command, error);
        }
    }

    profile.apiType = String(profile.api || '');
    profile.baseUrl = normalizeBaseUrl(profile['api-url']);
    profile.siteKey = getSiteKey(profile.baseUrl);
    profile.secretId = String(profile['secret-id'] || '');
    profile.name = String(profile.model || profile.apiType || '当前配置');
    profile.model = String(profile.model || '');
    return profile.baseUrl && profile.siteKey ? profile : null;
}
