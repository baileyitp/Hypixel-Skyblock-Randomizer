export default defineNuxtPlugin(async () => {
    await restoreFromCloudIfLocalEmpty();
});

async function restoreFromCloudIfLocalEmpty() {
    try {
        const hasLocalProfiles =
            Boolean(localStorage.getItem("allProfiles")) ||
            Boolean(localStorage.getItem("currentProfile"));
        if (hasLocalProfiles) return;

        const [allProfilesRes, currentProfileRes] = await Promise.all([
            cloudSaveGet("allProfiles"),
            cloudSaveGet("currentProfile"),
        ]);
        if (!allProfilesRes.ok) return; // database not configured / unavailable

        const allProfilesRaw = allProfilesRes.value;
        if (allProfilesRaw) localStorage.setItem("allProfiles", allProfilesRaw);
        if (currentProfileRes.value) {
            localStorage.setItem("currentProfile", currentProfileRes.value);
        }

        let profiles: { name: string }[] = [];
        try {
            profiles = JSON.parse(allProfilesRaw ?? "[]");
        } catch {
            profiles = [];
        }

        for (const profile of profiles) {
            const [saveRes, templateRes] = await Promise.all([
                cloudSaveGet(`profile:${profile.name}`),
                cloudSaveGet(`profileTemplate:${profile.name}`),
            ]);
            if (saveRes.value) localStorage.setItem(`profile:${profile.name}`, saveRes.value);
            if (templateRes.value) {
                localStorage.setItem(`profileTemplate:${profile.name}`, templateRes.value);
            }
        }
    } catch {
        // best-effort restore
    }
}
