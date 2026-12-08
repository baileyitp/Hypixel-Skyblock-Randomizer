import type { SyncResult } from '~/utils/hypixel-sync';

export interface HypixelSyncSettings {
    apiKey: string;
    username: string; // Minecraft IGN or UUID
}

export interface HypixelSyncState {
    profiles: { id: string; cuteName: string; selected: boolean; gameMode?: string }[];
    profileId: string;
}

export const useHypixelSync = defineStore('hypixel-sync', () => {
    const apiKey = ref(localStorage.getItem('hypixel:apiKey') ?? '');
    const username = ref(localStorage.getItem('hypixel:username') ?? '');
    const profileId = ref(localStorage.getItem('hypixel:profileId') ?? '');
    const profiles = ref<HypixelSyncState['profiles']>([]);
    const status = ref('');
    const error = ref('');
    const syncing = ref(false);
    const lastResult = ref<SyncResult | null>(null);

    watch(apiKey, (v) => localStorage.setItem('hypixel:apiKey', v));
    watch(username, (v) => localStorage.setItem('hypixel:username', v));
    watch(profileId, (v) => localStorage.setItem('hypixel:profileId', v));

    async function proxy<T>(endpoint: string, extra: Record<string, string> = {}): Promise<T> {
        const headers: Record<string, string> = {};
        if (apiKey.value.trim()) headers['x-hypixel-api-key'] = apiKey.value.trim();
        const query = new URLSearchParams({ endpoint, ...extra });
        const res = await $fetch<T>(`/api/hypixel?${query.toString()}`, { headers });
        return res;
    }

    async function resolveUuid(): Promise<string> {
        const input = username.value.trim();
        if (/^[0-9a-f]{32}$/i.test(input.replace(/-/g, ''))) return input.replace(/-/g, '');
        // Use Mojang API to resolve IGN -> UUID
        const res = await $fetch<{ id: string; name: string }>(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(input)}`);
        if (!res?.id) throw new Error('Could not resolve username to UUID');
        return res.id;
    }

    async function loadProfiles() {
        error.value = '';
        status.value = '';
        try {
            const uuid = await resolveUuid();
            const data = await proxy<any>('skyblock/profiles', { uuid });
            if (!data.success) throw new Error(data.cause || 'API request failed');
            profiles.value = (data.profiles || []).map((p: any) => ({
                id: p.profile_id,
                cuteName: p.cute_name || p.profile_id,
                selected: Boolean(p.selected),
                gameMode: p.game_mode,
            }));
            if (!profileId.value && profiles.value.length) {
                profileId.value = (profiles.value.find((p) => p.selected) || profiles.value[0]).id;
            }
            status.value = `Found ${profiles.value.length} profile(s)`;
        } catch (e) {
            error.value = e instanceof Error ? e.message : String(e);
        }
    }

    async function sync() {
        error.value = '';
        status.value = '';
        syncing.value = true;
        try {
            const randomizer = useRandomizerStore();
            const queue = profileId.value || (await resolveAndSelect());
            if (!queue) throw new Error('Select a profile first');

            const uuid = await resolveUuid();
            const templates = await Promise.all([
                proxy<any>('resources/skyblock/collections'),
                proxy<any>('resources/skyblock/items'),
            ]);
            const [profilesData, museumData] = await Promise.all([
                proxy<any>('skyblock/profiles', { uuid }),
                proxy<any>('skyblock/museum', { profile: queue }),
            ]);
            if (!profilesData.success) throw new Error(profilesData.cause || 'Failed to load profiles');

            const profile = (profilesData.profiles || []).find((p: any) => p.profile_id === queue);
            if (!profile) throw new Error('Profile not found');

            const goalSet = new Set(randomizer.templateData?.goals.map((g) => g.id) || []);
            const profileResult = mapProfileToGoals(profile, uuid, goalSet, templates[0], templates[1]);
            const museumResult = mapMuseumToGoals(museumData, goalSet, templates[1]);

            const merged: Record<string, number> = { ...profileResult.completion };
            for (const [id, v] of Object.entries(museumResult.completion)) merged[id] = v;

            // Apply only goals that exist in the active template.
            for (const [id, v] of Object.entries(merged)) {
                if (goalSet.has(id)) randomizer.completion[id] = v;
            }

            lastResult.value = {
                completion: merged,
                matched: profileResult.matched + museumResult.matched,
                unmatched: [...profileResult.unmatched, ...museumResult.unmatched],
            };
            status.value = `Synced ${lastResult.value.matched} goals`;
        } catch (e) {
            error.value = e instanceof Error ? e.message : String(e);
        } finally {
            syncing.value = false;
        }
    }

    async function resolveAndSelect(): Promise<string> {
        await loadProfiles();
        return profileId.value;
    }

    return {
        apiKey, username, profileId, profiles, status, error, syncing, lastResult,
        loadProfiles, sync,
    };
});
