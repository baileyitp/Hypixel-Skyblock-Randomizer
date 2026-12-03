import { sql } from "@vercel/postgres";

export function hasDatabase(): boolean {
    return Boolean(
        process.env.DATABASE_URL ||
            process.env.POSTGRES_URL ||
            process.env.POSTGRES_URL_NON_POOLING ||
            process.env.NEON_DATABASE_URL,
    );
}

export async function ensureCloudSaveTable(): Promise<void> {
    await sql`
        CREATE TABLE IF NOT EXISTS skyblock_saves (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    `;
}
