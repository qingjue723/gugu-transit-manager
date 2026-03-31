export async function switchConnectionProfile(profileId) {
    const dropdown = document.getElementById('connection_profiles');
    if (!(dropdown instanceof HTMLSelectElement)) {
        throw new Error('未找到酒馆连接配置下拉框。');
    }

    const option = Array.from(dropdown.options).find(item => item.value === profileId);
    if (!option) {
        throw new Error('目标配置不存在。');
    }

    if (dropdown.value === profileId) {
        return;
    }

    dropdown.value = profileId;
    dropdown.dispatchEvent(new Event('change', { bubbles: true }));
}
