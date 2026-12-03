import { sql } from "@vercel/postgres";

export default defineEventHandler(async (event) => {
    if (!hasDatabase()) {
        return { ok: false, value: null, error: "database-not-configured" };
    }

    const key = getQuery(event).key;
    if (!key || typeof key !== "string") {
        throw createError({ statusCode: 400, statusMessage: "key required" });
    }

    try {
        await ensureCloudSaveTable();
        const result = await sql`
            SELECT value FROM skyblock_saves WHERE key = ${key} LIMIT 1
        `;
        const value = result.rows[0]?.value ?? null;
        return { ok: true, value };
    } catch (error) {
        return {
            ok: false,
            value: null,
            error: error instanceof Error ? error.message : String(error),
        };
    }
});
