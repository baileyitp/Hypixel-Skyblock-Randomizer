export default defineNuxtPlugin(async () => {
    await restoreFromCloud();
});

/**
 * Restores progress from the cloud save (Neon) into localStorage as a cache.
 * Once cloud data exists, Neon becomes the source of truth for progress.
 */
async function restoreFromCloud() {
    try {
        const allProfilesRes = await cloudSaveGet("allProfiles");
        if (!allProfilesRes.ok) {
            // Cloud not configured / unavailable; keep using localStorage.
            return;
        }

        const allProfilesRaw = allProfilesRes.value;
        if (allProfilesRaw) {
            localStorage.setItem("allProfiles", allProfilesRaw);
        }

        let profiles: { name: string }[] = [];
        try {
            profiles = JSON.parse(allProfilesRaw ?? "[]");
        } catch {
            profiles = [];
        }

        const currentProfileRes = await cloudSaveGet("currentProfile");
        if (currentProfileRes.value) {
            localStorage.setItem("currentProfile", currentProfileRes.value);
        }

        const current = localStorage.getItem("currentProfile");
        if (current) {
            const saveRes = await cloudSaveGet(`profile:${current}`);
            if (saveRes.ok && saveRes.value) {
                localStorage.setItem(`profile:${current}`, saveRes.value);
            }

            const templateRes = await cloudSaveGet(`profileTemplate:${current}`);
            if (templateRes.ok && templateRes.value) {
                localStorage.setItem(`profileTemplate:${current}`, templateRes.value);
            }
        }

        // Restore saved profiles' progress when available.
        for (const profile of profiles) {
            const [saveRes, templateRes] = await Promise.all([
                cloudSaveGet(`profile:${profile.name}`),
                cloudSaveGet(`profileTemplate:${profile.name}`),
            ]);
            if (saveRes.ok && saveRes.value) {
                localStorage.setItem(`profile:${profile.name}`, saveRes.value);
            }
            if (templateRes.ok && templateRes.value) {
                localStorage.setItem(`profileTemplate:${profile.name}`, templateRes.value);
            }
        }
    } catch {
        // best-effort restore; fall back to localStorage
    }
}
