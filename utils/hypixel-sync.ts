// Maps Hypixel SkyBlock API profile data onto our template goal IDs.

interface CollectionResource {
    collections: Record<string, {
        name: string;
        items: Record<string, {
            name: string;
            maxTiers: number;
            tiers: { tier: number; amountRequired: number }[];
        }>;
    }>;
}
interface ItemResource { items: { id: string; name: string }[] }

function slug(s: string) {
    return String(s).toLowerCase().replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

export interface SyncResult {
    completion: Record<string, number>;
    matched: number;
    unmatched: string[];
}

/**
 * Build a goal-id -> completion map from the raw /v2/skyblock/profiles response
 * for a single member. Only sets goals that are present in `goalSet`.
 */
export function mapProfileToGoals(
    profile: Record<string, any>,
    uuid: string,
    goalSet: Set<string>,
    collectionResource: CollectionResource,
    itemResource: ItemResource,
): SyncResult {
    const completion: Record<string, number> = {};
    const unmatched: string[] = [];
    let matched = 0;

    function complete(id: string, value = 1) {
        if (!goalSet.has(id)) return false;
        completion[id] = value;
        matched++;
        return true;
    }

    const member = profile?.members?.[uuid.replace(/-/g, '')] || Object.values(profile?.members || {})[0];
    if (!member) return { completion, matched, unmatched };

    // ---------- Collections ----------
    // API member.collection: { ITEM_ID: amount }. Resources give tier thresholds.
    const collAmounts: Record<string, number> = member.collection || {};
    const itemIdToName = new Map<string, string>();
    const itemIdToTiers = new Map<string, { tier: number; amountRequired: number }[]>();
    for (const section of Object.values(collectionResource.collections || {})) {
        for (const [itemId, data] of Object.entries(section.items || {})) {
            itemIdToName.set(itemId, data.name);
            itemIdToTiers.set(itemId, data.tiers || []);
        }
    }
    for (const [itemId, amount] of Object.entries(collAmounts)) {
        const name = itemIdToName.get(itemId) || itemId;
        const tiers = itemIdToTiers.get(itemId) || [];
        for (const t of tiers) {
            if (amount >= t.amountRequired) {
                const id = `collection_${slug(name)}_${t.tier}`;
                if (goalSet.has(id)) complete(id, 1);
            }
        }
    }

    // ---------- Museum ----------
    // Museum endpoint is separate; handled in mapMuseumToGoals.

    // ---------- Crafted Minions ----------
    // member.player_data.crafted_generators: ["WHEAT_1", ...]
    const crafted = member.player_data?.crafted_generators || member.crafted_generators || [];
    for (const gen of crafted) {
        const m = String(gen).match(/^(.+)_(\d+)$/);
        if (!m) continue;
        const minionSlug = slug(m[1]);
        const tier = Number(m[2]);
        // Match minion goals by name prefix; try exact id then name-based
        const direct = `minion_${minionSlug}_${tier}`;
        if (goalSet.has(direct)) { complete(direct, 1); continue; }
        for (const gid of goalSet) {
            if (!gid.startsWith('minion_')) continue;
            // goal id like minion_wheat_7 or minion_cobblestone_11
            const gm = gid.match(/^minion_(.+)_(\d+)$/);
            if (gm && gm[1] === minionSlug && Number(gm[2]) <= tier) complete(gid, 1);
        }
    }

    // ---------- Slayers ----------
    const slayers = member.slayer?.slayer_bosses || member.slayer_bosses || {};
    const bossMap: Record<string, string> = {
        zombie: 'revenant', spider: 'tarantula', wolf: 'sven',
        enderman: 'voidgloom', blaze: 'inferno', vampire: 'riftstalker',
    };
    // Slayer level milestones from claimed levels / total xp
    let highestLevel = 0;
    for (const [boss, data] of Object.entries(slayers)) {
        const claimed = (data as any)?.claimed_levels || {};
        for (const key of Object.keys(claimed)) {
            const m = key.match(/^level_(\d+)/);
            if (m) highestLevel = Math.max(highestLevel, Number(m[1]));
        }
    }
    for (let lvl = 1; lvl <= Math.min(highestLevel, 5); lvl++) complete(`slayer_level_${lvl}`, 1);

    for (const [boss, data] of Object.entries(slayers)) {
        const prefix = bossMap[boss];
        if (!prefix) continue;
        for (let tier = 0; tier <= 4; tier++) {
            const kills = (data as any)?.[`boss_kills_tier_${tier}`] || 0;
            if (kills > 0) {
                const goalTier = tier + 1;
                const id = `slayer_${prefix}_${goalTier}`;
                if (goalSet.has(id)) complete(id, 1);
            }
        }
    }

    // ---------- Kuudra / Arachne are not standard slayer bosses; skip. ----------

    // ---------- Dungeons ----------
    const dungeons = member.dungeons || {};
    const catacombs = dungeons.dungeon_types?.catacombs || {};
    const master = dungeons.dungeon_types?.master_catacombs || {};
    const cataXp = catacombs.experience || 0;
    // Approximate Catacombs level from XP (level thresholds grow; use known table roughly)
    const CATA_XP = [0, 50, 150, 300, 500, 750, 1000, 1500, 2000, 3500, 5000, 7500, 10000, 15000, 20000, 30000, 40000, 50000, 60000, 80000, 100000, 120000, 140000, 160000, 200000, 250000, 300000, 350000, 400000, 500000, 600000, 700000, 800000, 1000000, 1200000, 1400000, 1600000, 2000000, 2400000, 2800000, 3200000, 3600000, 4000000, 4800000, 5600000, 6400000, 7200000, 8000000];
    let cataLevel = 0;
    for (const xp of CATA_XP) if (cataXp >= xp) cataLevel++;
    cataLevel -= 1; // index correction
    for (let lvl = 1; lvl <= Math.min(cataLevel, 5); lvl++) complete(`catacombs_level_${lvl}`, 1);
    const classXp = dungeons.player_classes || {};
    let maxClassLevel = 0;
    for (const data of Object.values(classXp)) {
        const xp = (data as any)?.experience || 0;
        let cl = 0;
        for (const req of CATA_XP) if (xp >= req) cl++;
        maxClassLevel = Math.max(maxClassLevel, cl - 1);
    }
    for (let lvl = 1; lvl <= Math.min(maxClassLevel, 5); lvl++) complete(`catacombs_class_${lvl}`, 1);
    // Floor completions
    const floorCompletions = catacombs.tier_completions || {};
    for (let floor = 0; floor <= 7; floor++) {
        if ((floorCompletions[String(floor)] || 0) > 0) complete(`dungeon_catacombs_${floor}`, 1);
    }
    const masterCompletions = master.tier_completions || {};
    for (let floor = 1; floor <= 7; floor++) {
        if ((masterCompletions[String(floor)] || 0) > 0) complete(`dungeon_master_catacombs_${floor}`, 1);
    }

    // ---------- Pets (per-rarity) ----------
    const pets = member.pets?.pets || [];
    for (const pet of pets) {
        const type = slug(pet.type || '');
        const rarity = String(pet.tier || '').toLowerCase();
        const raritySlug = rarity === 'common' ? 'common' : rarity === 'uncommon' ? 'uncommon' : rarity === 'rare' ? 'rare' : rarity === 'epic' ? 'epic' : rarity === 'legendary' ? 'legendary' : rarity === 'mythic' ? 'mythic' : null;
        if (!raritySlug) continue;
        const id = `pet_${type}_${raritySlug}`;
        if (goalSet.has(id)) complete(id, 1);
    }

    // ---------- Essence shops ----------
    const essence = member.currencies?.essence || {};
    for (const [type, data] of Object.entries(essence)) {
        const current = (data as any)?.current || 0;
        const id = `essence_${slug(type)}`;
        if (current > 0 && goalSet.has(id)) complete(id, 1);
    }

    return { completion, matched, unmatched };
}

/** Map museum donation item IDs to museum goals. */
export function mapMuseumToGoals(
    museum: Record<string, any>,
    goalSet: Set<string>,
    itemResource: ItemResource,
): SyncResult {
    const completion: Record<string, number> = {};
    let matched = 0;
    const idToName = new Map(itemResource.items.map((i) => [i.id, i.name]));
    const items = museum?.profile?.items || museum?.items || {};
    for (const itemId of Object.keys(items)) {
        const name = idToName.get(itemId);
        if (!name) continue;
        const id = `museum_${slug(name)}`;
        if (goalSet.has(id)) { completion[id] = 1; matched++; }
    }
    return { completion, matched, unmatched: [] };
}
