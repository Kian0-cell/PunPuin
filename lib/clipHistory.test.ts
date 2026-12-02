import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
    addClipHistory,
    clearClipHistory,
    deleteClipHistory,
    listClipHistory,
    resolveClipHistoryFile,
} from "./clipHistory";

const tempDirs: string[] = [];

function makeTempDir() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "punpun-clip-hist-"));
    tempDirs.push(dir);
    return dir;
}

afterEach(() => {
    while (tempDirs.length > 0) {
        const d = tempDirs.pop();
        if (d) fs.rmSync(d, { recursive: true, force: true });
    }
});

describe("clipHistory", () => {
    it("records real PNG buffers in reverse chronological order and resolves files", () => {
        const dir = makeTempDir();
        const a = addClipHistory(dir, {
            buffer: Buffer.from("fake-png-1"),
            width: 800,
            height: 600,
            action: "copy",
            now: 1000,
        });
        const b = addClipHistory(dir, {
            buffer: Buffer.from("fake-png-2-longer"),
            width: 1920,
            height: 1080,
            action: "save",
            savedPath: "D:/shot.png",
            now: 6000,
        });
        expect(a).not.toBeNull();
        expect(b).not.toBeNull();

        const list = listClipHistory(dir);
        expect(list).toHaveLength(2);
        expect(list[0].id).toBe(b?.id);
        expect(list[0].savedPath).toBe("D:/shot.png");
        expect(list[1].id).toBe(a?.id);
        expect(fs.existsSync(list[0].filePath)).toBe(true);
        expect(resolveClipHistoryFile(dir, a!.id)?.width).toBe(800);
    });

    it("deduplicates identical consecutive screenshots within the window", () => {
        const dir = makeTempDir();
        const buf = Buffer.from("same-image-bytes");
        const first = addClipHistory(dir, {
            buffer: buf,
            width: 400,
            height: 300,
            action: "copy",
            now: 10000,
        });
        const second = addClipHistory(dir, {
            buffer: buf,
            width: 400,
            height: 300,
            action: "save",
            savedPath: "D:/saved.png",
            now: 11200,
        });
        expect(second?.id).toBe(first?.id);
        const list = listClipHistory(dir);
        expect(list).toHaveLength(1);
        expect(list[0].savedPath).toBe("D:/saved.png");
    });

    it("rotates old screenshots past maxItems and removes files on delete/clear", () => {
        const dir = makeTempDir();
        const e1 = addClipHistory(dir, {
            buffer: Buffer.from("img-1"),
            width: 10,
            height: 10,
            action: "copy",
            now: 1000,
            maxItems: 2,
        })!;
        const e2 = addClipHistory(dir, {
            buffer: Buffer.from("img-22"),
            width: 20,
            height: 20,
            action: "ding",
            now: 6000,
            maxItems: 2,
        })!;
        const e3 = addClipHistory(dir, {
            buffer: Buffer.from("img-333"),
            width: 30,
            height: 30,
            action: "quick_clip",
            now: 12000,
            maxItems: 2,
        })!;

        expect(fs.existsSync(e1.filePath)).toBe(false);
        expect(listClipHistory(dir).map((x) => x.id)).toEqual([e3.id, e2.id]);

        expect(deleteClipHistory(dir, e2.id)).toBe(true);
        expect(fs.existsSync(e2.filePath)).toBe(false);
        expect(listClipHistory(dir)).toHaveLength(1);

        expect(clearClipHistory(dir)).toBe(1);
        expect(fs.existsSync(e3.filePath)).toBe(false);
        expect(listClipHistory(dir)).toHaveLength(0);
    });

    it("prunes older entries and PNG files when a smaller custom maxItems is applied", () => {
        const dir = makeTempDir();
        const e1 = addClipHistory(dir, {
            buffer: Buffer.from("shot-alpha"),
            width: 100,
            height: 100,
            action: "copy",
            now: 1000,
            maxItems: 10,
        })!;
        const e2 = addClipHistory(dir, {
            buffer: Buffer.from("shot-bravo"),
            width: 120,
            height: 100,
            action: "save",
            now: 6000,
            maxItems: 10,
        })!;
        const e3 = addClipHistory(dir, {
            buffer: Buffer.from("shot-charlie"),
            width: 140,
            height: 100,
            action: "ding",
            now: 12000,
            maxItems: 10,
        })!;
        const e4 = addClipHistory(dir, {
            buffer: Buffer.from("shot-delta"),
            width: 160,
            height: 100,
            action: "ocr",
            now: 18000,
            maxItems: 2,
        })!;

        expect(listClipHistory(dir).map((x) => x.id)).toEqual([e4.id, e3.id]);
        expect(fs.existsSync(e1.filePath)).toBe(false);
        expect(fs.existsSync(e2.filePath)).toBe(false);
        expect(fs.existsSync(e3.filePath)).toBe(true);
        expect(fs.existsSync(e4.filePath)).toBe(true);
    });

    it("blocks path traversal entries in poisoned index.json from resolve/list/delete/clear", () => {
        const dir = makeTempDir();
        const secretPath = path.join(dir, "secret.txt");
        fs.writeFileSync(secretPath, "top-secret", "utf8");

        const histDir = path.join(dir, "clip_history");
        fs.mkdirSync(histDir, { recursive: true });
        fs.writeFileSync(
            path.join(histDir, "index.json"),
            JSON.stringify([
                {
                    id: "evil-1",
                    file: "../secret.txt",
                    createdAt: 1000,
                    width: 10,
                    height: 10,
                    sizeBytes: 10,
                    action: "copy",
                },
                {
                    id: "evil-2",
                    file: "..\\secret.txt",
                    createdAt: 1001,
                    width: 10,
                    height: 10,
                    sizeBytes: 10,
                    action: "copy",
                },
            ]),
            "utf8",
        );

        expect(listClipHistory(dir)).toEqual([]);
        expect(resolveClipHistoryFile(dir, "evil-1")).toBeNull();
        expect(resolveClipHistoryFile(dir, "evil-2")).toBeNull();
        expect(deleteClipHistory(dir, "evil-1")).toBe(false);
        expect(clearClipHistory(dir)).toBe(0);
        expect(fs.existsSync(secretPath)).toBe(true);
        expect(fs.readFileSync(secretPath, "utf8")).toBe("top-secret");
    });

    it("does not wipe history when maxItems is NaN", () => {
        const dir = makeTempDir();
        const e1 = addClipHistory(dir, {
            buffer: Buffer.from("keep-1"),
            width: 50,
            height: 50,
            action: "copy",
            now: 1000,
        })!;
        const e2 = addClipHistory(dir, {
            buffer: Buffer.from("keep-22"),
            width: 60,
            height: 60,
            action: "save",
            now: 6000,
            maxItems: Number.NaN,
        })!;

        expect(listClipHistory(dir).map((x) => x.id)).toEqual([e2.id, e1.id]);
        expect(fs.existsSync(e1.filePath)).toBe(true);
        expect(fs.existsSync(e2.filePath)).toBe(true);
    });
});
