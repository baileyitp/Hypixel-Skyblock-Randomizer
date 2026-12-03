import { sql } from "@vercel/postgres";

export default defineEventHandler(async (event) => {
    if (!hasDatabase()) {
        return { ok: false, error: "database-not-configured" };
    }

    const body = await readBody<{ key?: string; value?: string }>(event);
    const key = body?.key;
    const value = body?.value;
    if (!key || typeof key !== "string") {
        throw createError({ statusCode: 400, statusMessage: "key required" });
    }
    if (typeof value !== "string") {
        throw createError({ statusCode: 400, statusMessage: "value required" });
    }

    try {
        await ensureCloudSaveTable();
        await sql`
            INSERT INTO skyblock_saves (key, value, updated_at)
            VALUES (${key}, ${value}, now())
            ON CONFLICT (key) DO UPDATE
            SET value = EXCLUDED.value, updated_at = now()
        `;
        return { ok: true };
    } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
});
