export interface CloudSaveResult {
    ok: boolean;
    value: string | null;
    error?: string;
}

function isClient() {
    return typeof window !== "undefined";
}

export async function cloudSaveGet(key: string): Promise<CloudSaveResult> {
    if (!isClient()) return { ok: false, value: null, error: "not-client" };
    try {
        return await $fetch<CloudSaveResult>("/api/cloud-save", {
            query: { key },
        });
    } catch (error) {
        return {
            ok: false,
            value: null,
            error: error instanceof Error ? error.message : String(error),
        };
    }
}

export async function cloudSavePut(key: string, value: string): Promise<void> {
    if (!isClient()) return;
    try {
        await $fetch("/api/cloud-save", {
            method: "POST",
            body: { key, value },
        });
    } catch {
        // Cloud save is best-effort; localStorage remains the source of truth.
    }
}

export async function cloudSaveDelete(key: string): Promise<void> {
    if (!isClient()) return;
    try {
        await $fetch("/api/cloud-save", {
            method: "DELETE",
            body: { key },
        });
    } catch {
        // best-effort
    }
}
