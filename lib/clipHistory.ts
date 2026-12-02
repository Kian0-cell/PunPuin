import fs from "node:fs";
import path from "node:path";

export type ClipHistoryAction =
    | "copy"
    | "save"
    | "ding"
    | "ocr"
    | "search"
    | "quick_clip"
    | "long"
    | "other";

export type ClipHistoryItem = {
    id: string;
    file: string;
    createdAt: number;
    width: number;
    height: number;
    sizeBytes: number;
    action: ClipHistoryAction;
    savedPath?: string;
    sig?: string;
};

export type ClipHistoryEntry = ClipHistoryItem & {
    filePath: string;
};

const INDEX_FILE = "index.json";
const DEFAULT_MAX_ITEMS = 100;
const DEDUP_WINDOW_MS = 3500;

export function getClipHistoryDir(userDataDir: string) {
    return path.join(userDataDir, "clip_history");
}

function indexPathOf(dir: string) {
    return path.join(dir, INDEX_FILE);
}

function safeHistoryPath(dir: string, file: string): string | null {
    if (
        typeof file !== "string" ||
        file.length === 0 ||
        path.basename(file) !== file ||
        file.includes("..") ||
        file.includes("/") ||
        file.includes("\\")
    ) {
        return null;
    }
    const base = path.resolve(dir);
    const full = path.resolve(dir, file);
    if (!full.startsWith(base + path.sep)) return null;
    return full;
}

function bufferSignature(buf: Buffer) {
    let h1 = 0x811c9dc5;
    const len = buf.length;
    const step = Math.max(1, Math.floor(len / 512));
    for (let i = 0; i < len; i += step) {
        h1 ^= buf[i];
        h1 = Math.imul(h1, 0x01000193);
    }
    return `${len}:${(h1 >>> 0).toString(16)}`;
}

function readRawIndex(dir: string): ClipHistoryItem[] {
    const p = indexPathOf(dir);
    if (!fs.existsSync(p)) return [];
    try {
        const parsed = JSON.parse(fs.readFileSync(p, "utf8"));
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(
            (x): x is ClipHistoryItem =>
                Boolean(x) &&
                typeof x.id === "string" &&
                typeof x.file === "string" &&
                typeof x.createdAt === "number" &&
                safeHistoryPath(dir, x.file) !== null,
        );
    } catch {
        return [];
    }
}

function writeRawIndex(dir: string, items: ClipHistoryItem[]) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(indexPathOf(dir), JSON.stringify(items, null, 2), "utf8");
}

export function listClipHistory(userDataDir: string): ClipHistoryEntry[] {
    const dir = getClipHistoryDir(userDataDir);
    const items = readRawIndex(dir);
    const alive: ClipHistoryEntry[] = [];
    let dirty = false;
    for (const item of items) {
        const filePath = safeHistoryPath(dir, item.file);
        if (filePath && fs.existsSync(filePath)) {
            alive.push({ ...item, filePath });
        } else {
            dirty = true;
        }
    }
    if (dirty) {
        writeRawIndex(
            dir,
            alive.map(({ filePath: _fp, ...rest }) => rest),
        );
    }
    return alive;
}

export function addClipHistory(
    userDataDir: string,
    input: {
        buffer: Buffer;
        width: number;
        height: number;
        action: ClipHistoryAction;
        savedPath?: string;
        now?: number;
        maxItems?: number;
    },
): ClipHistoryEntry | null {
    if (!input.buffer || input.buffer.length === 0) return null;
    const dir = getClipHistoryDir(userDataDir);
    fs.mkdirSync(dir, { recursive: true });

    const now = input.now ?? Date.now();
    const rawMax = input.maxItems;
    const maxItems =
        typeof rawMax === "number" && Number.isFinite(rawMax)
            ? Math.max(1, Math.floor(rawMax))
            : DEFAULT_MAX_ITEMS;
    const sig = bufferSignature(input.buffer);
    const current = readRawIndex(dir);

    // 避免同一张截图在「保存并复制」等组合动作中重复写入两条历史
    const latest = current[0];
    const latestPath = latest ? safeHistoryPath(dir, latest.file) : null;
    if (
        latest &&
        latestPath &&
        latest.sig === sig &&
        Math.abs(now - latest.createdAt) <= DEDUP_WINDOW_MS
    ) {
        if (input.savedPath && !latest.savedPath) {
            latest.savedPath = input.savedPath;
            writeRawIndex(dir, current);
        }
        return { ...latest, filePath: latestPath };
    }

    const id = `${now}_${Math.random().toString(36).slice(2, 8)}`;
    const file = `${id}.png`;
    const filePath = safeHistoryPath(dir, file);
    if (!filePath) return null;
    fs.writeFileSync(filePath, input.buffer);

    const item: ClipHistoryItem = {
        id,
        file,
        createdAt: now,
        width: Math.max(0, Math.round(input.width)),
        height: Math.max(0, Math.round(input.height)),
        sizeBytes: input.buffer.length,
        action: input.action,
        ...(input.savedPath ? { savedPath: input.savedPath } : {}),
        sig,
    };

    const next = [item, ...current];
    const removed = next.splice(maxItems);
    for (const old of removed) {
        const oldPath = safeHistoryPath(dir, old.file);
        if (!oldPath) continue;
        try {
            fs.rmSync(oldPath, { force: true });
        } catch {}
    }
    writeRawIndex(dir, next);
    return { ...item, filePath };
}

export function deleteClipHistory(userDataDir: string, id: string): boolean {
    const dir = getClipHistoryDir(userDataDir);
    const current = readRawIndex(dir);
    const target = current.find((i) => i.id === id);
    if (!target) return false;
    const targetPath = safeHistoryPath(dir, target.file);
    if (targetPath) {
        try {
            fs.rmSync(targetPath, { force: true });
        } catch {}
    }
    writeRawIndex(
        dir,
        current.filter((i) => i.id !== id),
    );
    return true;
}

export function clearClipHistory(userDataDir: string): number {
    const dir = getClipHistoryDir(userDataDir);
    const current = readRawIndex(dir);
    for (const item of current) {
        const itemPath = safeHistoryPath(dir, item.file);
        if (!itemPath) continue;
        try {
            fs.rmSync(itemPath, { force: true });
        } catch {}
    }
    writeRawIndex(dir, []);
    return current.length;
}

export function resolveClipHistoryFile(
    userDataDir: string,
    id: string,
): ClipHistoryEntry | null {
    const dir = getClipHistoryDir(userDataDir);
    const item = readRawIndex(dir).find((i) => i.id === id);
    if (!item) return null;
    const filePath = safeHistoryPath(dir, item.file);
    if (!filePath || !fs.existsSync(filePath)) return null;
    return { ...item, filePath };
}
