const API_BASE = 'https://api.hypixel.net/v2';

const ALLOWED_ENDPOINTS = new Set([
    'skyblock/profiles',
    'skyblock/profile',
    'skyblock/museum',
    'skyblock/garden',
    'resources/skyblock/collections',
    'resources/skyblock/items',
]);

export default defineEventHandler(async (event) => {
    const query = getQuery(event);
    const endpoint = String(query.endpoint || '');
    if (!ALLOWED_ENDPOINTS.has(endpoint)) {
        throw createError({ statusCode: 400, statusMessage: 'endpoint not allowed' });
    }

    // Prefer user-provided key (sent as header); fall back to shared env key.
    const userKey = getHeader(event, 'x-hypixel-api-key');
    const key = userKey || process.env.HYPIXEL_API_KEY;
    if (!key) {
        return { success: false, cause: 'No Hypixel API key configured' };
    }

    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
        if (k === 'endpoint' || typeof v !== 'string') continue;
        params.set(k, v);
    }
    // The Hypixel API uses header auth, but also accepts key query param.
    params.set('key', key);

    try {
        const response = await fetch(`${API_BASE}/${endpoint}?${params.toString()}`, {
            headers: { 'API-Key': key },
        });
        const body = await response.json();
        setResponseStatus(event, response.status);
        return body;
    } catch (error) {
        return {
            success: false,
            cause: error instanceof Error ? error.message : String(error),
        };
    }
});
