import type { setting } from "../../src/ShareTypes";
import { BLOCKED_OBJECT_KEYS } from "../utils";
import type { GetValue, SettingPath } from "./renderStore";

export { xget, xset };

function hasBlockedSegment(pathx: string[]): boolean {
    return pathx.some((p) => BLOCKED_OBJECT_KEYS.has(p));
}

function xset<P extends SettingPath>(
    store: Record<string, unknown>,
    keyPath: P,
    value: GetValue<setting, P> | (unknown & {}),
): void {
    const pathx = keyPath.split(".");
    if (hasBlockedSegment(pathx)) return;
    let obj = store;
    for (let i = 0; i < pathx.length; i++) {
        const p = pathx[i];
        if (i === pathx.length - 1) {
            obj[p] = value;
        } else {
            const nextIsIndex =
                pathx[i + 1] !== "" && !Number.isNaN(Number(pathx[i + 1]));
            const cur = Object.hasOwn(obj, p) ? obj[p] : undefined;
            if (Array.isArray(cur) && nextIsIndex) {
                obj = cur as unknown as Record<string, unknown>;
                continue;
            }
            if (cur?.constructor !== Object) {
                obj[p] = nextIsIndex ? [] : {};
            }
            obj = obj[p] as Record<string, unknown>;
        }
    }
}
function xget<P extends SettingPath>(
    store: Record<string, unknown>,
    keyPath: P,
): GetValue<setting, P> {
    const pathx = keyPath.split(".");
    if (hasBlockedSegment(pathx)) {
        return undefined as GetValue<setting, P>;
    }
    let cur: unknown = store;
    for (const p of pathx) {
        if (cur === null || cur === undefined || typeof cur !== "object") {
            return undefined as GetValue<setting, P>;
        }
        if (!Object.hasOwn(cur, p)) {
            return undefined as GetValue<setting, P>;
        }
        cur = (cur as Record<string, unknown>)[p];
    }
    return cur as GetValue<setting, P>;
}
