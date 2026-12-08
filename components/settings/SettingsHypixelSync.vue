<template>
    <div class="hypixel-sync">
        <h2>Auto-Sync from Hypixel API</h2>
        <p>
            Sync your in-game progress (collections, museum, slayers, dungeons, minions, pets,
            essence) automatically. Progress is mapped onto your current template's goals.
        </p>

        <div class="row">
            <label for="hs-username">Minecraft username or UUID</label>
            <input id="hs-username" v-model.trim="sync.username" placeholder="YourIGN" />
        </div>
        <div class="row">
            <label for="hs-key">Hypixel API key (optional)</label>
            <input
                id="hs-key"
                type="password"
                v-model.trim="sync.apiKey"
                placeholder="Leave blank to use the shared key"
            />
            <small>
                Get a key at
                <a href="https://developer.hypixel.net/" target="_blank" rel="noopener">developer.hypixel.net</a>.
                Your key is sent only to this app's server to call the Hypixel API.
            </small>
        </div>

        <div class="row">
            <AppButton icon="refresh" @click="sync.loadProfiles" :disabled="!sync.username || sync.syncing">
                Load profiles
            </AppButton>
        </div>

        <div v-if="sync.profiles.length" class="row">
            <label for="hs-profile">Profile</label>
            <select id="hs-profile" v-model="sync.profileId">
                <option v-for="p in sync.profiles" :key="p.id" :value="p.id">
                    {{ p.cuteName }}{{ p.selected ? ' (selected)' : '' }}{{ p.gameMode ? ` - ${p.gameMode}` : '' }}
                </option>
            </select>
        </div>

        <div class="row">
            <AppButton icon="sync" type="positive" @click="sync.sync" :disabled="!sync.profileId || sync.syncing">
                {{ sync.syncing ? 'Syncing...' : 'Sync progress now' }}
            </AppButton>
        </div>

        <p v-if="sync.status" class="status">{{ sync.status }}</p>
        <p v-if="sync.error" class="error">{{ sync.error }}</p>
        <p v-if="sync.lastResult" class="hint">
            {{ sync.lastResult.matched }} goals matched. Goals not present in the current template were
            skipped.
        </p>
    </div>
</template>

<script setup lang="ts">
const sync = useHypixelSync();
</script>

<style scoped lang="scss">
@use "~/assets/base";

.hypixel-sync {
    display: flex;
    flex-flow: column nowrap;
    gap: 0.75rem;
    max-width: 40rem;
}

h2 {
    margin-bottom: 0;
}

.row {
    display: flex;
    flex-flow: column nowrap;
    gap: 0.35rem;
}

input,
select {
    padding: 0.5rem;
    border-radius: 0.35rem;
    border: 1px solid base.$accent-background;
    background: transparent;
    color: inherit;
}

small {
    opacity: 0.75;
}

.status {
    color: green;
}
.error {
    color: red;
}
.hint {
    opacity: 0.75;
    font-style: italic;
}
</style>
