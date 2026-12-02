import { matchFitLan } from "xtranslator";
import { Class, cssColor, getImgUrl, initStyle, showToast } from "../root/root";

const fs = require("node:fs") as typeof import("fs");

import { initFastText } from "@xushengfeng/fasttext_wasm";
import {
    addStyle,
    button,
    ele,
    frame,
    image,
    p,
    pack,
    pText,
    spacer,
    txt,
    view,
} from "dkh-ui";

import store from "../../../lib/store/renderStore";
import { t } from "../../../lib/translate/translate";
import type { IconType } from "../../iconTypes";
import { writeText } from "../lib/clipboard";
import { getEngineLans, getTranslators } from "../lib/translate";

initStyle(store);

document.title = t("翻译");

function iconButton(img: IconType) {
    return button(image(getImgUrl(`${img}.svg`), "icon").class("icon"));
}

addStyle({
    ".tr-input-card": {
        flexShrink: 0,
        overflow: "hidden",
        borderRadius: "22px",
        background: "var(--surface-glass)",
        backdropFilter: "blur(22px) saturate(185%)",
        border: "1px solid var(--glass-border)",
        boxShadow: "var(--shadow), inset 0 1px 0 var(--glass-highlight)",
        transition:
            "border-color var(--transition), box-shadow var(--transition)",
    },
    ".tr-input-card:focus-within": {
        borderColor: "color-mix(in srgb, var(--font-color) 28%, transparent)",
        boxShadow:
            "var(--shadow), inset 0 1px 0 var(--glass-highlight), 0 0 0 3px color-mix(in srgb, var(--font-color) 8%, transparent)",
    },
    ".tr-input-card textarea:focus-visible": {
        outline: "none !important",
        boxShadow: "none !important",
    },
    ".tr-kbd": {
        display: "inline-flex",
        alignItems: "center",
        padding: "2px 8px",
        borderRadius: "999px",
        fontSize: "11px",
        lineHeight: "1.35",
        fontFamily: "var(--monospace)",
        color: "var(--font-color-ll)",
        background: "color-mix(in srgb, var(--font-color) 6%, transparent)",
        border: "1px solid var(--border-subtle)",
        boxShadow: "none",
    },
    ".tr-clear-btn": {
        width: "24px !important",
        height: "24px !important",
        padding: "0 !important",
        borderRadius: "999px !important",
        fontSize: "14px",
        lineHeight: "1",
        backgroundColor: "transparent !important",
        outline: "none !important",
        border: "none !important",
        color: "var(--font-color-l)",
        alignItems: "center",
        justifyContent: "center",
        transition:
            "background-color 0.16s ease, color 0.16s ease, transform 0.2s var(--ease-spring)",
    },
    ".tr-clear-btn:hover": {
        backgroundColor: "var(--hover-color) !important",
        color: "var(--font-color)",
    },
    ".tr-clear-btn:focus-visible": {
        outline: "none !important",
        boxShadow:
            "0 0 0 2px color-mix(in srgb, var(--font-color) 22%, transparent) !important",
    },
    ".tr-lang-pill": {
        justifyContent: "center",
        alignItems: "center",
        alignSelf: "center",
        flexShrink: 0,
        padding: "4px 6px",
        borderRadius: "999px",
        gap: "4px",
        background: "var(--surface-glass)",
        backdropFilter: "blur(22px) saturate(185%)",
        border: "1px solid var(--glass-border)",
        boxShadow: "var(--shadow-sm), inset 0 1px 0 var(--glass-highlight)",
    },
    ".tr-lang-select": {
        height: "30px !important",
        borderRadius: "999px !important",
        paddingInline: "12px 14px !important",
        backgroundColor: "transparent !important",
        outline: "none !important",
        border: "none !important",
        fontSize: "13px",
        fontWeight: 500,
        transition: "background-color 0.16s ease, color 0.16s ease",
    },
    ".tr-lang-select:hover": {
        backgroundColor:
            "color-mix(in srgb, var(--font-color) 8%, transparent) !important",
    },
    ".tr-lang-select:focus-visible": {
        outline: "none !important",
        boxShadow:
            "0 0 0 2px color-mix(in srgb, var(--font-color) 20%, transparent) !important",
    },
    ".tr-lang-swap": {
        width: "30px !important",
        height: "30px !important",
        padding: "0 !important",
        borderRadius: "999px !important",
        backgroundColor:
            "color-mix(in srgb, var(--font-color) 6%, transparent) !important",
        outline: "none !important",
        border: "none !important",
        transition:
            "background-color 0.16s ease, transform 0.2s var(--ease-spring)",
    },
    ".tr-lang-swap:hover": {
        backgroundColor:
            "color-mix(in srgb, var(--font-color) 12%, transparent) !important",
    },
    ".tr-lang-swap:focus-visible": {
        outline: "none !important",
        boxShadow:
            "0 0 0 2px color-mix(in srgb, var(--font-color) 20%, transparent) !important",
    },
    ".tr-result-card": {
        width: "100%",
        padding: "14px 16px",
        borderRadius: "20px",
        background: "var(--surface-glass)",
        backdropFilter: "blur(20px) saturate(180%)",
        border: "1px solid var(--glass-border)",
        boxShadow: "var(--shadow-sm), inset 0 1px 0 var(--glass-highlight)",
        transition:
            "border-color var(--transition), box-shadow var(--transition)",
    },
    ".tr-result-card:hover": {
        borderColor: "color-mix(in srgb, var(--font-color) 20%, transparent)",
    },
    ".tr-tool-btn": {
        width: "28px !important",
        height: "28px !important",
        padding: "0 !important",
        borderRadius: "999px !important",
        backgroundColor: "transparent !important",
        outline: "none !important",
        border: "none !important",
        transition:
            "background-color 0.16s ease, transform 0.2s var(--ease-spring)",
    },
    ".tr-tool-btn:hover": {
        backgroundColor: "var(--hover-color) !important",
    },
    ".tr-tool-btn:focus-visible": {
        outline: "none !important",
        boxShadow:
            "0 0 0 2px color-mix(in srgb, var(--font-color) 20%, transparent) !important",
    },
    ".tr-engine-badge": {
        display: "inline-flex",
        alignItems: "center",
        padding: "3px 10px",
        borderRadius: "999px",
        fontSize: "11.5px",
        fontWeight: 600,
        lineHeight: "1.35",
        backgroundColor:
            "color-mix(in srgb, var(--font-color) 7%, transparent)",
        color: "var(--font-color-l)",
        border: "1px solid var(--border-subtle)",
        whiteSpace: "nowrap",
    },
    ".tr-empty-card": {
        margin: "auto",
        padding: "20px 26px",
        borderRadius: "20px",
        background: "var(--surface-glass)",
        backdropFilter: "blur(20px) saturate(180%)",
        border: "1px solid var(--glass-border)",
        boxShadow: "var(--shadow-sm), inset 0 1px 0 var(--glass-highlight)",
        textAlign: "center",
        color: "var(--font-color-l)",
        fontSize: "13px",
    },
});

pack(document.body)
    .style({
        display: "flex",
        flexDirection: "column",
        height: "100vh",
        margin: "0",
        padding: "12px",
        gap: "10px",
    })
    .class(Class.gap);

const charCount = txt("0 字").style({
    fontSize: "11.5px",
    color: cssColor.font.llight,
    fontFamily: "var(--monospace)",
});

const clearInputBtn = button("×")
    .class("tr-clear-btn")
    .attr({ title: "清空" })
    .on("click", () => {
        input.el.value = "";
        updateCharCount();
        results.clear();
        input.el.focus();
    });

const input = ele("textarea")
    .attr({ placeholder: t("输入或粘贴需要翻译的文本...") })
    .style({
        width: "100%",
        padding: "14px 16px 8px",
        border: "none",
        // @ts-ignore
        "field-sizing": "content",
        "min-height": "3.5lh",
        maxHeight: "36vh",
        outline: "none",
        boxShadow: "none",
        transition: "none",
        background: "transparent",
    });

function updateCharCount() {
    const len = input.el.value.trim().length;
    charCount.sv(`${len} ${t("字")}`);
    clearInputBtn.style({ display: len > 0 ? "inline-flex" : "none" });
}

const inputCard = view("y")
    .class("tr-input-card")
    .add([
        input,
        view("x")
            .style({
                alignItems: "center",
                justifyContent: "space-between",
                padding: "4px 14px 10px",
            })
            .add([
                view("x")
                    .style({ alignItems: "center", gap: "8px" })
                    .add([
                        charCount,
                        ele("kbd")
                            .class("tr-kbd")
                            .add(t("Ctrl+Enter 立即翻译")),
                    ]),
                clearInputBtn,
            ]),
    ]);

const lans = view("x").class("tr-lang-pill");

const setLan = (el: HTMLSelectElement, lan: string) => {
    const supportLans = Array.from(el.querySelectorAll("option")).map(
        (i) => i.value,
    );
    const matchLan = matchFitLan(lan, supportLans) ?? supportLans[0];
    el.value = matchLan;
};

const lansFrom = ele("select")
    .class("tr-lang-select")
    .on("change", () => {
        translate(input.el.value);
    })
    .bindGet((el) => el.value)
    .bindSet((lan: string, el) => setLan(el, lan));
const lansTo = ele("select")
    .class("tr-lang-select")
    .on("change", () => {
        translate(input.el.value);
    })
    .bindGet((el) => el.value)
    .bindSet((lan: string, el) => setLan(el, lan));

const swapLangBtn = iconButton("replace")
    .class("tr-lang-swap")
    .attr({ title: "互换语言" })
    .on("click", () => {
        const fromV = lansFrom.gv;
        const toV = lansTo.gv;
        if (!toV || fromV === "auto") return;
        const ic = swapLangBtn.el.querySelector<HTMLElement>(".icon");
        if (ic) {
            ic.animate(
                [
                    { transform: "rotate(0deg)" },
                    { transform: "rotate(180deg)" },
                ],
                { duration: 260, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
            );
        }
        lansFrom.sv(toV);
        lansTo.sv(fromV);
        translate(input.el.value);
    });

input.on("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        translate(input.el.value);
    }
});

const results = view("y").style({
    gap: "12px",
    padding: "2px 2px 10px",
    overflow: "auto",
});

lans.add([lansFrom, swapLangBtn, lansTo]);

inputCard.addInto();
lans.addInto();
results.addInto();

type saveData = {
    from: string;
    to: string;
    fromT: string;
    toT: string;
    engine: string;
};

function translate(_text: string) {
    results.clear();
    const text = _text.trim();
    if (!text) return;

    const fromLan = lansFrom.gv;
    const toLan = lansTo.gv;

    for (const [cardIdx, i] of fyq.entries()) {
        const copy = iconButton("copy").class("tr-tool-btn");
        const save = iconButton("star")
            .class("tr-tool-btn")
            .style({
                display:
                    showCang.fetch.length || showCang.文件.length ? "" : "none",
            });
        const reTry = iconButton("reload")
            .class("tr-tool-btn")
            .on("click", () => {
                f();
            });
        const checkEl = iconButton("replace")
            .class("tr-tool-btn")
            .style({
                display: fromLan === "auto" ? "none" : "", // todo 读取自动语言
            });
        const e = frame(`result${i.id}`, {
            _: view()
                .class("tr-result-card")
                .style({
                    animation: `punCardIn 0.24s var(--ease-out-expo) ${Math.min(cardIdx * 45, 220)}ms both`,
                }),
            title: {
                _: view("x")
                    .style({
                        "align-items": "center",
                        marginBottom: "8px",
                        paddingBottom: "8px",
                        borderBottom: "1px solid var(--border-subtle)",
                    })
                    .class(Class.smallSize)
                    .class(Class.gap),
                copy,
                save,
                reTry,
                checkEl,
                _spacer: spacer(),
                name: txt(i.name).class("tr-engine-badge"),
            },
            content: pText(t("翻译中...")).class("pun-shimmer-text").style({
                lineHeight: "1.6",
                userSelect: "text",
            }),
            reTrans: pText("").style({
                marginBlockStart: "8px",
                color: cssColor.font.light,
                fontSize: "0.92em",
            }),
        });
        results.add(e.el);
        const c = e.els.content;
        let currentTranslated = "";
        copy.on("click", () => {
            if (!currentTranslated) return;
            void writeText(currentTranslated);
            copy.attr({ title: t("已复制") });
            showToast(t("已复制"), "success");
        });
        save.on("click", () => {
            if (!currentTranslated) return;
            saveW({
                from: fromLan,
                to: toLan,
                fromT: text,
                toT: currentTranslated,
                engine: i.name,
            });
            showToast(t("已保存"), "success");
        });
        const f = () => {
            currentTranslated = "";
            c.el.classList.add("pun-shimmer-text");
            c.sv(t("翻译中..."));
            const ff = fanyiqi.get(i.id);
            if (!ff) throw `翻译器"${i.id}"不存在`;
            ff
                // @ts-ignore
                .run(text, fromLan, toLan)
                .then((_ttext: string) => {
                    e.el.style({ order: 0 });
                    const ttext = _ttext.trim();
                    currentTranslated = ttext;
                    c.el.classList.remove("pun-shimmer-text");
                    c.sv(ttext);
                    checkEl.el.onclick = async () => {
                        try {
                            const ret = await ff
                                // @ts-ignore
                                .run(ttext, toLan, fromLan);
                            e.els.reTrans.sv(ret);
                        } catch (err) {
                            console.error(err);
                            const msg =
                                err instanceof Error
                                    ? err.message
                                    : String(err);
                            e.els.reTrans.sv(msg);
                        }
                    };
                })
                .catch((err: unknown) => {
                    console.error(err);
                    const msg =
                        err instanceof Error ? err.message : String(err);
                    c.el.classList.remove("pun-shimmer-text");
                    e.el.style({ order: 1 });
                    if (msg.includes("[1]")) {
                        c.sv(
                            `${t("不支持输入语言")} ${getLansName([fromLan])[0].text}`,
                        );
                    } else if (msg.includes("[2]")) {
                        c.sv(
                            `${t("不支持输出语言")} ${getLansName([toLan])[0].text}`,
                        );
                    } else if (i.type === "bergamot") {
                        c.sv(msg);
                    } else
                        c.sv(t("翻译失败，请重试，点击查看错误信息")).on(
                            "click",
                            () => {
                                c.sv(String(err));
                            },
                            { once: true },
                        );
                });
        };
        f();
    }
    const cl = c常用语言.filter((i) => i !== fromLan && i !== toLan);
    store.set(
        "翻译.常用语言",
        [toLan, fromLan, ...cl].filter((i) => i !== "auto").slice(0, 5),
    );

    if (fyq.length === 0) {
        results.add(
            view()
                .class("tr-empty-card")
                .add(p(t("请在设置添加翻译器"))),
        );
    }
}

function saveW(obj: saveData) {
    try {
        saveFile(obj);
    } catch (error) {
        console.error("保存到文件失败", error);
    }
    try {
        saveFetch(obj);
    } catch (error) {
        console.error("保存到网络失败", error);
    }
    // todo 提示
}

function saveTemplate(t: string, obj: saveData) {
    return t
        .replaceAll("${from}", obj.from)
        .replaceAll("${to}", obj.to)
        .replaceAll("${fromT}", obj.fromT)
        .replaceAll("${toT}", obj.toT)
        .replaceAll("${engine}", obj.engine);
}

function saveFile(obj: saveData) {
    const filesx = showCang.文件;
    for (const i of filesx) {
        fs.appendFile(i.path, `\n${saveTemplate(i.template, obj)}`, (err) => {
            if (err) console.error("保存到文件失败", i.path, err);
        });
    }
}

function saveFetch(obj: saveData) {
    const webx = showCang.fetch;
    for (const i of webx) {
        fetch(saveTemplate(i.url, obj), {
            method: i.method,
            body: saveTemplate(i.body, obj),
            headers: i.headers,
        })
            .then((res) => {
                if (!res.ok) {
                    console.error("保存到网络失败", res.status, res.statusText);
                }
            })
            .catch((err) => {
                console.error("保存到网络失败", err);
            });
    }
}

function getLansName(l: string[]) {
    const mainLan = store.get("语言.语言");
    const trans = new Intl.DisplayNames(mainLan, { type: "language" });
    const lansName = l.map((i) => ({
        text: i === "auto" ? t("自动") : (trans.of(i) ?? i),
        lan: i,
    }));
    return lansName.toSorted((a, b) => a.text.localeCompare(b.text, mainLan));
}

function pick2First(list: { text: string; lan: string }[], toPick: string[]) {
    const baseList = list.filter((i) => !toPick.includes(i.lan));
    const first = toPick.map(
        (i) => list.find((j) => j.lan === i) || { text: i, lan: i },
    );
    return first.concat(baseList);
}

function detectLan(text: string) {
    const fromLan = fasttext.identify(text)?.alpha2 ?? "auto";
    console.log("检测语言：", fromLan);

    const configuredTo = store.get("屏幕翻译.语言.to");
    const mConfigured = configuredTo
        ? matchFitLan(fromLan, [configuredTo])
        : undefined;
    let toLan: string;
    if (configuredTo && !mConfigured) {
        toLan = configuredTo;
    } else {
        const m = matchFitLan(fromLan, c常用语言);
        toLan =
            c常用语言.filter((i) => i !== m).at(0) ??
            store.get("语言.语言") ??
            "zh-Hans";
    }
    lansFrom.sv(fromLan);
    lansTo.sv(toLan);
}

const inputText = (() => {
    const raw = new URLSearchParams(location.search).get("text") || "";
    try {
        return decodeURIComponent(raw);
    } catch {
        return raw;
    }
})().trim();

const fyq = store.get("翻译.翻译器");
const fanyiqi = new Map(
    fyq.map((f) => {
        const e = getTranslators(store, f);
        return [f.id, e];
    }),
);

const showCang = store.get("翻译.收藏");

const allFromLan = Array.from(
    new Set(fyq.flatMap((f) => getEngineLans(f.type)?.lan ?? [])),
);
const allToLan = Array.from(
    new Set(fyq.flatMap((f) => getEngineLans(f.type)?.targetLan ?? [])),
);

console.log("allFromLan", allFromLan);
console.log("allToLan", allToLan);

const c常用语言 = store.get("翻译.常用语言");

lansFrom.add(
    pick2First(getLansName(allFromLan), ["auto", ...c常用语言]).map((v) =>
        ele("option").add(txt(v.text)).attr({ value: v.lan }),
    ),
);
lansTo.add(
    pick2First(getLansName(allToLan), c常用语言).map((v) =>
        ele("option").add(txt(v.text)).attr({ value: v.lan }),
    ),
);

input.el.value = inputText;
updateCharCount();

const ft = (await initFastText()).FastText();
const fasttext = await ft.loadModel();

if (inputText) {
    detectLan(inputText);
    translate(inputText);
} else {
    lansFrom.sv("auto");
    lansTo.sv(store.get("语言.语言"));
}

let composing = false;
input
    .on("compositionstart", () => {
        composing = true;
    })
    .on("compositionend", () => {
        composing = false;
    });

let lastTrans: ReturnType<typeof setTimeout> | undefined;
let lastDetect: ReturnType<typeof setTimeout> | undefined;

input.on("input", () => {
    updateCharCount();
    if (composing) return;
    if (lastTrans) clearTimeout(lastTrans);
    lastTrans = setTimeout(() => {
        translate(input.el.value);
    }, 1200);
    if (lastDetect) clearTimeout(lastDetect);
    lastDetect = setTimeout(() => {
        detectLan(input.el.value);
    }, 250);
});
