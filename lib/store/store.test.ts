import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { xget, xset } from "./parse";
import Store from "./store";

function createStore(config: Record<string, unknown>) {
    const dir = mkdtempSync(join(tmpdir(), "esearch-store-"));
    const configPath = join(dir, "config.json");
    writeFileSync(configPath, JSON.stringify(config));
    return new Store({
        configPath,
        defaultData: {
            网络: {
                github镜像: {
                    启用: false,
                    api: "https://api.github.com/",
                    base: "https://github.com/",
                },
            },
        },
    });
}

describe("Store", () => {
    it("读取对象时用默认值补齐缺失字段", () => {
        const store = createStore({
            网络: { github镜像: { 启用: true, base: "https://mirror/" } },
        });
        expect(store.get("网络.github镜像")).toEqual({
            启用: true,
            api: "https://api.github.com/",
            base: "https://mirror/",
        });
    });

    it("读取单个字段和数组时保持原值", () => {
        const store = createStore({
            引擎: { 搜索: [{ name: "a", url: "https://a/" }] },
        });
        expect(store.get("网络.github镜像.api")).toBe(
            "https://api.github.com/",
        );
        expect(store.get("引擎.搜索")).toEqual([
            { name: "a", url: "https://a/" },
        ]);
    });

    it("blocks __proto__, constructor, and prototype pollution in xset/xget/setAll", () => {
        const obj: Record<string, unknown> = {};
        // @ts-expect-error testing untrusted key paths
        xset(obj, "__proto__.polluted", "yes");
        // @ts-expect-error testing untrusted key paths
        xset(obj, "constructor.prototype.polluted", "yes");
        // @ts-expect-error testing untrusted key paths
        xset(obj, "a.prototype.polluted", "yes");

        expect(({} as { polluted?: unknown }).polluted).toBeUndefined();
        // @ts-expect-error testing untrusted key paths
        expect(xget(obj, "__proto__.polluted")).toBeUndefined();
        // @ts-expect-error testing untrusted key paths
        expect(xget(obj, "constructor.prototype")).toBeUndefined();
        // @ts-expect-error testing untrusted key paths
        expect(xget(obj, "toString")).toBeUndefined();

        const store = createStore({});
        const payload = JSON.parse(
            '{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}},"safe":{"nested":{"prototype":"bad","ok":1}}}',
        );
        store.setAll(payload);
        expect(({} as { polluted?: unknown }).polluted).toBeUndefined();
        const saved = JSON.parse(readFileSync(store.path(), "utf8"));
        expect(Object.hasOwn(saved, "__proto__")).toBe(false);
        expect(Object.hasOwn(saved, "constructor")).toBe(false);
        expect(saved.safe).toEqual({ nested: { ok: 1 } });

        // @ts-expect-error testing invalid input
        store.setAll(["not-an-object"]);
        // @ts-expect-error testing invalid input
        store.setAll(null);
        expect(JSON.parse(readFileSync(store.path(), "utf8")).safe).toEqual({
            nested: { ok: 1 },
        });
    });

    it("preserves existing arrays when xset writes to a numeric index", () => {
        const obj: Record<string, unknown> = { items: ["first", "second"] };
        // @ts-expect-error testing numeric path segment
        xset(obj, "items.1", "updated");
        expect(Array.isArray(obj.items)).toBe(true);
        expect(obj.items).toEqual(["first", "updated"]);
    });
});
