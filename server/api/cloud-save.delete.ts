import { sql } from "@vercel/postgres";

export default defineEventHandler(async (event) => {
    if (!hasDatabase()) {
        return { ok: false, error: "database-not-configured" };
    }

    const body = await readBody<{ key?: string }>(event).catch(() => null);
    const queryKey = getQuery(event).key;
    const key = body?.key ?? queryKey;
    if (!key || typeof key !== "string") {
        throw createError({ statusCode: 400, statusMessage: "key required" });
    }

    try {
        await ensureCloudSaveTable();
        await sql`DELETE FROM skyblock_saves WHERE key = ${key}`;
        return { ok: true };
    } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
});
