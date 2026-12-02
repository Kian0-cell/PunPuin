export {
    BLOCKED_OBJECT_KEYS,
    isSafeHttpUrl,
    safeJSONParse,
    sanitizeObjectDeep,
    tryD,
    tryx,
    tryxAwait,
    typedEntries,
    typedKeys,
};

const BLOCKED_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function isSafeHttpUrl(raw: string, allowMailto = false): boolean {
    if (typeof raw !== "string") return false;
    try {
        const u = new URL(raw);
        return (
            u.protocol === "http:" ||
            u.protocol === "https:" ||
            (allowMailto && u.protocol === "mailto:")
        );
    } catch {
        return false;
    }
}

function sanitizeObjectDeep<T>(value: T): T {
    if (Array.isArray(value)) {
        return value.map((item) => sanitizeObjectDeep(item)) as unknown as T;
    }
    if (value && typeof value === "object") {
        const proto = Object.getPrototypeOf(value);
        if (proto === Object.prototype || proto === null) {
            const out: Record<string, unknown> = {};
            for (const key of Object.keys(value)) {
                if (BLOCKED_OBJECT_KEYS.has(key)) continue;
                out[key] = sanitizeObjectDeep(
                    (value as Record<string, unknown>)[key],
                );
            }
            return out as T;
        }
    }
    return value;
}

// biome-ignore lint/suspicious/noExplicitAny: 相信ai
type Entry<T> = T extends any ? { [K in keyof T]: [K, T[K]] }[keyof T] : never;
function typedEntries<T extends object>(obj: T) {
    return Object.entries(obj) as Exclude<Entry<T>, undefined>[];
}

function typedKeys<T extends object>(obj: T): (keyof T)[] {
    return Object.keys(obj) as (keyof T)[];
}

function tryx<T>(fn: () => T): [T, null] | [null, Error] {
    try {
        return [fn(), null];
    } catch (e) {
        return [null, e as Error];
    }
}

async function tryxAwait<T>(
    fn: () => Promise<T>,
): Promise<[T, null] | [null, Error]> {
    try {
        return [await fn(), null];
    } catch (e) {
        return [null, e as Error];
    }
}

function tryD<T>(fn: () => T, defaultV: T): T {
    try {
        return fn();
    } catch {
        return defaultV;
    }
}

function safeJSONParse<T>(x: string | null | undefined, defaultV: T): T {
    return tryD(() => JSON.parse(x ?? ""), defaultV);
}
