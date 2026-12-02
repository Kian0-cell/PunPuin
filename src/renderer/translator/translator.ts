import { addStyle, button, type ElType, image, pack, view } from "dkh-ui";
import initScreenShots from "../screenShot/screenShot";

function iconEl(src: IconType) {
    return image(getImgUrl(`${src}.svg`), "icon").class("icon");
}

import { renderOn, renderSend } from "../../../lib/ipc";
import store from "../../../lib/store/renderStore";
import { t } from "../../../lib/translate/translate";
import type { IconType } from "../../iconTypes";
import { writeText } from "../lib/clipboard";
import { loadTranslator } from "../lib/translate";
import { defaultOcrId, loadOCR } from "../ocr/ocr";
import { getImgUrl, initStyle, setTitle } from "../root/root";

initStyle(store);

setTitle(t("屏幕翻译"));

const screenShots = initScreenShots(
    {
        c: store.get("额外截屏器.命令"),
        path: store.get("额外截屏器.位置"),
    },
    undefined,
    undefined,
    store.get("使用XDGDesktopPortal"),
);

const translateE = loadTranslator(store) || (async (input: string[]) => input);

type Rect = { x: number; y: number; w: number; h: number };
let rect: Rect = { x: 0, y: 0, w: 0, h: 0 };

let screenId = Number.NaN;

let display: Electron.Display[];

const frequencyTime: number = store.get("屏幕翻译.dTime") || 3000;
const bgColor = store.get("屏幕翻译.color.bg") || "rgb(255,255,255,0.5)";
const textColor = store.get("屏幕翻译.color.text") || "#000";

let pause = false;

async function screenshot(id: number, rect: Rect) {
    const l = (await screenShots(display)).screen;
    const screen = l.find((i) => i.id === id) || l[0];
    if (!screen) return null;
    const img = (await screen.capture()).toImageData();
    if (!img) return null;
    const canvas = document.createElement("canvas");

    canvas.width = img.width;
    canvas.height = img.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("can get canvas context");
    ctx.putImageData(img, 0, 0);
    return ctx.getImageData(rect.x, rect.y, rect.w, rect.h);
}

const MAX_CACHE_SIZE = 500;
const tCache: Map<string, string> = new Map();

function setCache(key: string, value: string) {
    if (tCache.has(key)) {
        tCache.delete(key);
    } else if (tCache.size >= MAX_CACHE_SIZE) {
        const oldest = tCache.keys().next().value;
        if (oldest !== undefined) tCache.delete(oldest);
    }
    tCache.set(key, value);
}

async function translate(text: { text: string; el: ElType<HTMLDivElement> }[]) {
    const toTran: typeof text = [];
    for (const i of text) {
        const t = tCache.get(i.text);
        if (t) {
            i.el.el.innerText = t;
        } else {
            toTran.push(i);
        }
    }

    if (toTran.length === 0) return;

    const tt = await translateE(toTran.map((i) => i.text));
    const len = Math.min(tt.length, toTran.length);
    for (let i = 0; i < len; i++) {
        const tran = tt[i];
        const srcText = toTran[i].text;
        setCache(srcText, tran);
        toTran[i].el.el.innerText = tran;
    }
}

const sl = () =>
    new Promise((resolve) => {
        setTimeout(() => {
            resolve("");
        }, 100);
    });

let inFlight = false;

async function run() {
    if (!OCR || inFlight) return;
    inFlight = true;
    try {
        const data = await screenshot(screenId, rect);
        if (!data) return;
        document.body.style.opacity = "1";

        const ocrData = await OCR.ocr(data);

        textEl.clear();
        const textL: { text: string; el: ElType<HTMLDivElement> }[] = [];
        for (const _i of ocrData.columns.flatMap((c) => c.parragraphs)) {
            if (_i.src.length === 0) continue;
            const lineHeight = _i.src
                .map((i) => i.box[3][1] - i.box[0][1])
                .reduce((a, b) => (a + b) / 2);
            const i = _i.parse;
            const text = i.text;
            const x0 = i.box[0][0];
            const y0 = i.box[0][1];
            const x1 = i.box[2][0];
            const y1 = i.box[2][1];
            const item = view()
                .class("translator-text-item")
                .style({
                    position: "absolute",
                    left: `${x0}px`,
                    top: `${y0}px`,
                    width: `${x1 - x0}px`,
                    height: `${y1 - y0}px`,
                    lineHeight: `${lineHeight}px`,
                    fontSize: `${lineHeight}px`,
                    color: textColor,
                    background: bgColor,
                });
            textEl.add(item);
            textL.push({ el: item, text });
        }
        await translate(textL);
    } catch (err) {
        console.error("屏幕翻译执行失败", err);
    } finally {
        inFlight = false;
    }
}

let refreshTimer: null | ReturnType<typeof setTimeout> = null;
const runRun = () => {
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = null;
    if (pause) return;
    run();
    refreshTimer = setTimeout(() => {
        refreshTimer = null;
        runRun();
    }, frequencyTime);
};

pack(document.body).style({
    overflow: "hidden",
});

const playIcon = iconEl("pause");
const playEl = button(playIcon).on("click", () => {
    pause = !pause;
    playIcon.el.src = pause ? getImgUrl("recume.svg") : getImgUrl("pause.svg");
    runRun();
});

const runEl = button(iconEl("ocr")).on("click", async () => {
    mainEl.el.style.opacity = "0";
    try {
        await sl();
        await sl();
        await run();
    } finally {
        mainEl.el.style.opacity = "1";
    }
});

addStyle({
    ".translator-tools": {
        position: "absolute",
        top: "8px",
        right: "8px",
        zIndex: 10,
        display: "flex",
        alignItems: "center",
        padding: "4px",
        gap: "3px",
        borderRadius: "999px",
        background: "var(--surface-glass)",
        backdropFilter: "blur(22px) saturate(185%)",
        border: "1px solid var(--glass-border)",
        boxShadow: "var(--shadow), inset 0 1px 0 var(--glass-highlight)",
    },
    ".translator-tools > *": {
        // @ts-ignore
        "-webkit-app-region": "no-drag",
    },
    ".translator-tools button": {
        width: "26px !important",
        height: "26px !important",
        padding: "0 !important",
        borderRadius: "999px !important",
        border: "none !important",
        outline: "none !important",
        background: "transparent !important",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        transition:
            "background-color 0.16s ease, transform 0.2s var(--ease-spring)",
    },
    ".translator-tools button:hover": {
        backgroundColor: "var(--bar-hover-color) !important",
        transform: "scale(1.06)",
    },
    ".translator-tools button:active": {
        transform: "scale(0.92)",
    },
    ".translator-tools button:focus-visible": {
        outline: "none !important",
        boxShadow:
            "0 0 0 2px color-mix(in srgb, var(--font-color) 24%, transparent) !important",
    },
    ".translator-text-item": {
        borderRadius: "6px",
        padding: "0 4px",
        backdropFilter: "blur(6px)",
    },
});

const toolsEl = view("x")
    .class("translator-tools")
    .add([
        playEl,
        runEl,
        button(iconEl("copy")).on("click", () => {
            const text = textEl.el.innerText;
            writeText(text);
        }),
        button(iconEl("close")).on("click", () =>
            renderSend("windowClose", []),
        ),
    ]);

let OCR: Awaited<ReturnType<typeof import("esearch-ocr").init>> | null = null;

const ocrX = loadOCR(store, store.get("OCR.类型") || defaultOcrId);

OCR = ocrX ? await ocrX.ocr.init(ocrX.config) : null;

const mainEl = view().style({
    position: "absolute",
    overflow: "hidden",
    width: "100vw",
    height: "100vh",
});
const textEl = view().style({
    position: "relative",
    // @ts-ignore
    "-webkit-app-region": "drag",
    width: "100vw",
    height: "100vh",
    background: bgColor,
    backdropFilter: "blur(6px)",
    borderRadius: "10px",
    color: textColor,
});
mainEl.add([textEl]);

mainEl.addInto();

mainEl.add(toolsEl);

renderOn("translatorInit", ([id, _display, _rect]) => {
    display = _display;
    screenId = id;
    rect = _rect;
    runRun();
});
