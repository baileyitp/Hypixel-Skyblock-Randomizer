interface StoragePersistenceWrapper {
    isPersistent: Ref<boolean>;
    request(): Promise<boolean>;
}

let _cache: StoragePersistenceWrapper | null = null;

export function useStoragePersistence(): StoragePersistenceWrapper {
    if (_cache) {
        return _cache;
    }

    if (!navigator.storage?.persist) {
        // dummy object
        _cache = {
            isPersistent: ref(true),
            async request() {
                return true;
            },
        };
        return _cache;
    }

    const isPersistent = ref(true);

    async function request() {
        if (!navigator.storage?.persist) return true;
        const result = await navigator.storage.persist();
        isPersistent.value = result;
        console.log("persistence request returned", result);
        return result;
    }

    navigator.storage.persisted().then(async (result) => {
        console.log("initial persistence query returned", result);
        isPersistent.value = result;
        if (!result) {
            // Best-effort auto-request (may be granted in high-engagement contexts).
            try {
                await request();
            } catch {
                // ignore
            }
        }
    });

    // Retry on first user gesture if still not persistent.
    if (typeof window !== "undefined") {
        const onGesture = async () => {
            if (isPersistent.value) return;
            await request();
            if (isPersistent.value) {
                window.removeEventListener("pointerdown", onGesture, true);
                window.removeEventListener("keydown", onGesture, true);
            }
        };
        window.addEventListener("pointerdown", onGesture, true);
        window.addEventListener("keydown", onGesture, true);
    }

    _cache = { isPersistent, request };
    return _cache;
}
