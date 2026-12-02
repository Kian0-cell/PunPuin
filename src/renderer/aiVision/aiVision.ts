import {
    addStyle,
    button,
    ele,
    frame,
    image,
    input,
    label,
    pack,
    select,
    textarea,
    view,
} from "dkh-ui";
import { Remarkable } from "remarkable";
import { renderSend } from "../../../lib/ipc";
import store from "../../../lib/store/renderStore";
import { t } from "../../../lib/translate/translate";
import type { IconType } from "../../iconTypes";
import { type aiData, runAI } from "../lib/ai";
import { writeText } from "../lib/clipboard";
import {
    Class,
    cssColor,
    cssVar,
    getImgUrl,
    initStyle,
    showToast,
} from "../root/root";

initStyle(store);

document.title = t("AI 视觉");

const md = new Remarkable({ breaks: true });
(
    md.inline as typeof md.inline & { validateLink: (url: string) => boolean }
).validateLink = (url: string) => /^https?:\/\//i.test(url.trim());
md.renderer.rules.image = () => "";

const content: Map<string, aiData> = new Map();

function iconEl(src: IconType) {
    return button().add(image(getImgUrl(`${src}.svg`), "icon").class("icon"));
}

const model = store.get("AI.在线模型");

const paddingVar = cssVar("o-padding");
const inputEl = textarea()
    .style({
        width: "100%",
        "max-height": "3lh",
        // @ts-ignore
        "field-sizing": "content",
        padding: paddingVar,
        border: "none",
        outline: "none",
        boxShadow: "none",
        background: "transparent",
    })
    .attr({
        autofocus: true,
        placeholder: t("输入问题，Enter 发送 / Shift+Enter 换行..."),
    });
const fileInputEl = input("file").attr({ accept: "image/*" });
const selectModelEl = select(
    model.map((x) => ({ value: x.name, label: x.name })),
).class("ai-model-select");
const promptsEl = view("x", "wrap")
    .style({ gap: "6px" })
    .add(
        [
            {
                name: t("文字识别"),
                p: "识别图片上的文字，保持原有段落格式输出",
            },
            { name: t("翻译图片"), p: "将图片中的所有文字翻译成简体中文" },
            { name: t("总结要点"), p: "用简洁的要点总结图片中的核心信息" },
        ].map((x) =>
            button(x.name)
                .class("ai-prompt-chip")
                .on("click", (e) => {
                    if (e.ctrlKey) {
                        inputEl.el.setRangeText(x.p);
                    } else {
                        setItem(x.p, "text");
                        newChatItem(currentId);
                        runAIX();
                    }
                }),
        ),
    );
// todo 自定义

const sendBtn = button(t("发送"))
    .class("ai-send-btn")
    .on("click", () => {
        if (!inputEl.gv.trim() && !content.get(currentId)?.content.img) return;
        runAIX();
        inputEl.sv("");
    });

const clearChatBtn = iconEl("reload")
    .class("ai-icon-capsule")
    .attr({ title: t("清空对话") })
    .on("click", () => {
        content.clear();
        for (const node of showList.el.querySelectorAll(".chat-item")) {
            node.remove();
        }
        currentId = uuid();
        if (model.length === 0) emptyGuideEl.style({ display: "flex" });
        showToast(t("已开启新对话"), "info", 1200);
    });

const stopEl = iconEl("close")
    .class("ai-icon-capsule")
    .attr({ title: "停止生成" })
    .bindSet((show: boolean, el) => {
        const El = pack(el);
        if (show) {
            El.style({ display: "" });
        } else {
            El.style({ display: "none" });
        }
    })
    .sv(false);

let currentId = uuid();

const emptyGuideEl = view("y")
    .class("ai-empty-guide")
    .style({
        display: model.length === 0 ? "flex" : "none",
    })
    .add([
        ele("strong").add(t("尚未配置 AI 在线模型")),
        view()
            .style({ fontSize: "12.5px", color: cssColor.font.light })
            .add(
                t("请在 设置 → 人工智能 → 在线模型 中添加支持视觉的模型后使用"),
            ),
    ]);

const showList = view("y")
    .style({
        "flex-grow": 1,
        "overflow-y": "auto",
        padding: "14px",
        gap: "12px",
    })
    .add(emptyGuideEl);

showList.on("click", (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const anchor = target.closest<HTMLAnchorElement>("a[href]");
    if (!anchor) return;
    e.preventDefault();
    try {
        const u = new URL(anchor.href);
        if (u.protocol === "http:" || u.protocol === "https:") {
            renderSend("openUrl", [u.toString()]);
        }
    } catch {}
});

function uuid() {
    return crypto.randomUUID().slice(0, 8);
}

function newChatItem(id: string) {
    const c = content.get(id);
    emptyGuideEl.style({ display: "none" });

    let chatItem = showList.query(`[data-id="${id}"]`);
    if (!chatItem) {
        chatItem = view().data({ id }).class("chat-item");
        showList.add(chatItem);
    }
    const copyMsgBtn = iconEl("copy").attr({ title: "复制内容" });
    const toolBar = frame("tool", {
        _: view("x").class(Class.smallSize, Class.transition, "ai-msg-toolbar"),
        copy: copyMsgBtn,
        reflash: iconEl("reload").attr({ title: "重新生成" }),
        edit: iconEl("super_edit").attr({ title: "编辑" }),
        delete: iconEl("close").attr({ title: "删除" }),
    });

    toolBar.els.copy.on("click", async () => {
        const cur = content.get(id)?.content.text;
        if (!cur) return;
        await writeText(cur);
        copyMsgBtn.attr({ title: t("已复制") });
        showToast(t("已复制"), "success");
    });
    toolBar.els.delete.on("click", () => {
        content.delete(id);
        chatItem.remove();
        setModelList(content.values().some((x) => x.content.img));
    });
    toolBar.els.edit.on("click", () => {
        const c = content.get(id);
        if (!c) return;
        inputEl.sv(c.content.text);
        currentId = id;
    });
    toolBar.els.reflash.on("click", () => {
        const keys = Array.from(content.keys());
        const nowIndex = keys.indexOf(id);
        // 在ai回答上重载，从上一个信息开始生成，覆盖当前信息
        if (content.get(id)?.role === "assistant") {
            const endIndex = nowIndex - 1;
            if (endIndex < 0) return;
            currentId = keys[endIndex];
            runAIX(id, true); // 由于删除，currentId可能为assistant
        }
        // 在用户信息上重载，从用户信息开始，覆盖下一条信息
        if (content.get(id)?.role === "user") {
            currentId = id;
            const nextId = keys[nowIndex + 1] || uuid();
            runAIX(nextId);
        }
    });

    const contentEl = view().class("chat-bubble");

    chatItem.clear().add([toolBar.el, contentEl]);

    if (!c) return;
    chatItem.class(c.role);
    if (c.content.img) {
        contentEl.add(
            image(c.content.img, "").style({
                "max-width": "300px",
                "max-height": "300px",
                borderRadius: "14px",
                marginBottom: c.content.text ? "8px" : "0",
            }),
        );
    }
    const div = view().el;
    div.innerHTML = md.render(c.content.text);
    contentEl.add(div);
}

function setModelList(isVision: boolean) {
    const oldData = selectModelEl.gv || model[0]?.name || "";
    const list = isVision ? model.filter((x) => x.supportVision) : model;
    const elList = list.map((x) =>
        ele("option").attr({
            value: x.name,
            innerText: x.name,
            selected: x.name === oldData,
        }),
    );
    selectModelEl.clear().add(elList);
}

async function runAIX(targetId?: string, force = false) {
    const x = model.find((x) => x.name === selectModelEl.gv) || model[0];
    if (!x) {
        emptyGuideEl.style({ display: "flex" });
        return;
    }
    const clipContent: typeof content = new Map();
    for (const [id, c] of content) {
        clipContent.set(id, c);
        if (id === currentId) break;
    }
    const message = Array.from(clipContent.values());
    if (message.length === 0 || (!force && message.at(-1)?.role !== "user")) {
        pickLastItem();
        return;
    }

    const a = runAI(message, x);

    const id = targetId ?? uuid();

    stopEl.sv(true);
    stopEl.el.onclick = () => {
        a.stop();
        stopEl.sv(false);
    };

    a.stream((text, end) => {
        content.set(id, {
            role: "assistant",
            content: { text: text },
        });
        newChatItem(id);
        pickLastItem();
        if (end) stopEl.sv(false);
    });

    try {
        await a.text;
    } catch (err) {
        console.error(err);
        const msg = err instanceof Error ? err.message : String(err);
        showToast(msg, "error", 3000);
    } finally {
        stopEl.sv(false);
    }
}

function pickLastItem() {
    const lastId = Array.from(content.keys()).at(-1);
    if (lastId && content.get(lastId)?.role === "user") {
        currentId = lastId;
    } else {
        const userId = uuid();
        currentId = userId;
        setItem("", "text");
    }
}

function setItem(data: string, type: "text" | "image_url") {
    const id = currentId;
    let oldData: aiData;
    if (content.has(id)) {
        // @ts-ignore
        oldData = content.get(id);
    } else {
        oldData = {
            role: "user",
            content: {
                text: "",
            },
        };
        content.set(id, oldData);
    }
    if (type === "image_url") {
        oldData.content.img = data;
    } else {
        oldData.content.text = data;
    }

    if (type === "image_url") setModelList(true);
}

// @ts-ignore
window.setImg = (url: string) => {
    const id = uuid();
    currentId = id;
    setItem(url, "image_url");
    newChatItem(id);
};

inputEl
    .on("input", () => {
        const text = inputEl.gv;
        const id = currentId;
        setItem(text, "text");
        newChatItem(id);
    })
    .on("keyup", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            runAIX();
            inputEl.sv("");
        }
    });

function loadImageFile(file: File) {
    const id = currentId;
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (ev) => {
        if (!ev.target || typeof ev.target.result !== "string") return;
        setItem(ev.target.result, "image_url");
        newChatItem(id);
        showToast(t("已导入图片，可直接提问或点击快捷指令"), "success", 1600);
    };
}

fileInputEl.on("change", (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    loadImageFile(file);
    fileInputEl.el.value = "";
});

window.addEventListener("paste", (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (file) {
                e.preventDefault();
                loadImageFile(file);
                return;
            }
        }
    }
});

addStyle({
    body: {
        background: cssColor.bg,
        margin: "0",
    },
    ".ai-shell": {
        height: "100vh",
        position: "relative",
        transition: "background-color 0.18s ease",
    },
    ".ai-shell.drag-over": {
        outline:
            "2px dashed color-mix(in srgb, var(--font-color) 36%, transparent)",
        "outline-offset": "-8px",
        backgroundColor: "color-mix(in srgb, var(--font-color) 4%, var(--bg))",
    },
    ".ai-header": {
        display: "flex",
        "align-items": "center",
        "justify-content": "space-between",
        gap: "10px",
        padding: "10px 14px",
        "border-bottom": "1px solid var(--glass-border)",
        background: "var(--surface-glass)",
        "backdrop-filter": "blur(22px) saturate(185%)",
        "box-shadow": "inset 0 -1px 0 var(--border-subtle)",
        "flex-shrink": 0,
    },
    ".ai-hint-pill": {
        display: "inline-flex",
        alignItems: "center",
        padding: "3px 10px",
        borderRadius: "999px",
        fontSize: "11.5px",
        fontWeight: 500,
        lineHeight: "1.35",
        backgroundColor:
            "color-mix(in srgb, var(--font-color) 7%, transparent)",
        color: "var(--font-color-l)",
        border: "1px solid var(--border-subtle)",
        whiteSpace: "nowrap",
    },
    ".ai-model-select": {
        height: "28px !important",
        "border-radius": "999px !important",
        "padding-inline": "11px 14px !important",
        "font-size": "12px !important",
        "font-weight": "500 !important",
        "background-color":
            "color-mix(in srgb, var(--font-color) 6%, transparent) !important",
        outline: "1px solid var(--border-subtle) !important",
        "box-shadow": "inset 0 1px 0 var(--glass-highlight)",
    },
    ".ai-model-select:hover": {
        "background-color":
            "color-mix(in srgb, var(--font-color) 11%, transparent) !important",
        "outline-color":
            "color-mix(in srgb, var(--font-color) 20%, transparent) !important",
    },
    ".ai-model-select:focus-visible": {
        "outline-color":
            "color-mix(in srgb, var(--font-color) 32%, transparent) !important",
        "box-shadow":
            "0 0 0 3px color-mix(in srgb, var(--font-color) 10%, transparent) !important",
    },
    ".ai-icon-capsule": {
        width: "28px !important",
        height: "28px !important",
        padding: "0 !important",
        "border-radius": "999px !important",
        "background-color":
            "color-mix(in srgb, var(--font-color) 6%, transparent) !important",
        outline: "1px solid var(--border-subtle) !important",
        "box-shadow": "inset 0 1px 0 var(--glass-highlight)",
        transition:
            "background-color 0.16s ease, outline-color 0.16s ease, transform 0.2s var(--ease-spring)",
    },
    ".ai-icon-capsule:hover": {
        "background-color":
            "color-mix(in srgb, var(--font-color) 12%, transparent) !important",
        "outline-color":
            "color-mix(in srgb, var(--font-color) 20%, transparent) !important",
    },
    ".ai-icon-capsule:focus-visible": {
        "outline-color":
            "color-mix(in srgb, var(--font-color) 32%, transparent) !important",
        "box-shadow":
            "0 0 0 3px color-mix(in srgb, var(--font-color) 10%, transparent) !important",
    },
    ".ai-upload-btn": {
        display: "inline-flex !important",
        alignItems: "center",
        height: "28px !important",
        "padding-inline": "12px !important",
        "border-radius": "999px !important",
        "font-size": "12px !important",
        "font-weight": "500 !important",
        "background-color":
            "color-mix(in srgb, var(--font-color) 6%, transparent) !important",
        outline: "1px solid var(--border-subtle) !important",
        "box-shadow": "inset 0 1px 0 var(--glass-highlight)",
        cursor: "pointer",
        transition:
            "background-color 0.16s ease, outline-color 0.16s ease, transform 0.2s var(--ease-spring)",
    },
    ".ai-upload-btn:hover": {
        "background-color":
            "color-mix(in srgb, var(--font-color) 12%, transparent) !important",
        "outline-color":
            "color-mix(in srgb, var(--font-color) 20%, transparent) !important",
    },
    ".ai-prompt-chip": {
        height: "28px !important",
        "padding-inline": "11px !important",
        "border-radius": "999px !important",
        "font-size": "12px !important",
        "font-weight": "500 !important",
        "background-color":
            "color-mix(in srgb, var(--font-color) 6%, transparent) !important",
        outline: "1px solid var(--border-subtle) !important",
        color: "var(--font-color-l) !important",
        transition:
            "background-color 0.16s ease, color 0.16s ease, outline-color 0.16s ease, transform 0.2s var(--ease-spring)",
    },
    ".ai-prompt-chip:hover": {
        "background-color":
            "color-mix(in srgb, var(--font-color) 12%, transparent) !important",
        "outline-color":
            "color-mix(in srgb, var(--font-color) 20%, transparent) !important",
        color: "var(--font-color) !important",
    },
    ".ai-prompt-chip:focus-visible": {
        "outline-color":
            "color-mix(in srgb, var(--font-color) 32%, transparent) !important",
        "box-shadow":
            "0 0 0 3px color-mix(in srgb, var(--font-color) 10%, transparent) !important",
    },
    ".ai-send-btn": {
        height: "28px !important",
        "padding-inline": "15px !important",
        "border-radius": "999px !important",
        "font-size": "12px !important",
        "font-weight": "600 !important",
        border: "none !important",
        outline: "none !important",
        background:
            "color-mix(in srgb, var(--font-color) 92%, var(--bg)) !important",
        color: "var(--bg) !important",
        "box-shadow":
            "var(--shadow-sm), inset 0 1px 0 color-mix(in srgb, var(--bg) 28%, transparent)",
        transition:
            "transform 0.2s var(--ease-spring), opacity 0.16s ease, box-shadow 0.16s ease",
    },
    ".ai-send-btn:hover": {
        opacity: 0.9,
        transform: "translateY(-0.5px)",
        "box-shadow": "var(--shadow)",
    },
    ".ai-send-btn:active": {
        transform: "scale(0.94)",
    },
    ".ai-send-btn:focus-visible": {
        outline: "none !important",
        "box-shadow":
            "0 0 0 3px color-mix(in srgb, var(--font-color) 22%, transparent) !important",
    },
    ".ai-composer": {
        margin: "0 12px 12px",
        gap: "4px",
        padding: "6px 8px 8px",
        "border-radius": "22px",
        background: "var(--surface-glass)",
        "backdrop-filter": "blur(22px) saturate(185%)",
        border: "1px solid var(--glass-border)",
        "box-shadow": "var(--shadow), inset 0 1px 0 var(--glass-highlight)",
        transition:
            "border-color var(--transition), box-shadow var(--transition)",
    },
    ".ai-composer:focus-within": {
        "border-color":
            "color-mix(in srgb, var(--font-color) 28%, transparent)",
        "box-shadow":
            "var(--shadow), inset 0 1px 0 var(--glass-highlight), 0 0 0 3px color-mix(in srgb, var(--font-color) 8%, transparent)",
    },
    ".ai-composer textarea:focus-visible": {
        outline: "none !important",
        "box-shadow": "none !important",
    },
    ".ai-empty-guide": {
        padding: "22px 24px",
        gap: "8px",
        alignItems: "center",
        textAlign: "center",
        margin: "auto",
        maxWidth: "420px",
        borderRadius: "22px",
        background: "var(--surface-glass)",
        backdropFilter: "blur(20px) saturate(180%)",
        border: "1px solid var(--glass-border)",
        boxShadow: "var(--shadow), inset 0 1px 0 var(--glass-highlight)",
    },
    ".chat-item": {
        "max-width": "84%",
        display: "flex",
        "flex-direction": "column",
        gap: "5px",
        animation: "punCardIn 0.22s var(--ease-out-expo)",
    },
    ".ai-msg-toolbar": {
        display: "inline-flex",
        alignItems: "center",
        gap: "2px",
        padding: "3px",
        borderRadius: "999px",
        background: "var(--surface-glass)",
        backdropFilter: "blur(18px) saturate(180%)",
        border: "1px solid var(--glass-border)",
        boxShadow: "var(--shadow-sm), inset 0 1px 0 var(--glass-highlight)",
        width: "fit-content",
    },
    ".ai-msg-toolbar button": {
        width: "24px !important",
        height: "24px !important",
        padding: "0 !important",
        borderRadius: "999px !important",
        background: "transparent !important",
        outline: "none !important",
        border: "none !important",
        transition:
            "background-color 0.16s ease, transform 0.2s var(--ease-spring)",
    },
    ".ai-msg-toolbar button:hover": {
        backgroundColor: "var(--bar-hover-color) !important",
    },
    ".chat-bubble": {
        padding: "12px 16px",
        "border-radius": "18px",
        border: "1px solid var(--glass-border)",
        "background-color": "var(--surface-glass)",
        "backdrop-filter": "blur(18px) saturate(180%)",
        "box-shadow": "var(--shadow-sm), inset 0 1px 0 var(--glass-highlight)",
        "line-height": "1.6",
        "user-select": "text",
        "overflow-x": "auto",
    },
    ".user .chat-bubble": {
        background:
            "color-mix(in srgb, var(--font-color) 11%, var(--surface-glass))",
        "border-color":
            "color-mix(in srgb, var(--font-color) 20%, transparent)",
        "box-shadow": "var(--shadow), inset 0 1px 0 var(--glass-highlight)",
    },
    ".system": {
        width: "100%",
    },
    ".user": {
        "margin-left": "auto",
        "align-items": "flex-end",
    },
    ".assistant": {
        "margin-right": "auto",
        "align-items": "flex-start",
    },
    ".chat-item:not(:hover) #tool_tool": {
        opacity: 0,
        "pointer-events": "none",
    },
    ".user :not(button)>img": {
        "margin-left": "auto",
    },
    ".chat-bubble ul": {
        "list-style-type": "circle",
        "padding-inline-start": "20px",
    },
    ".chat-bubble p": {
        "margin-block": "0.4em",
    },
    ".chat-bubble pre": {
        padding: "11px 13px",
        "border-radius": "12px",
        "background-color":
            "color-mix(in srgb, var(--font-color) 5%, transparent)",
        border: "1px solid var(--border-subtle)",
        "font-family": "var(--monospace)",
        "font-size": "12.5px",
        "overflow-x": "auto",
    },
});

const composerCard = view("y")
    .class("ai-composer")
    .add([
        view("x", "wrap")
            .style({
                gap: "6px",
                alignItems: "center",
                padding: "4px 6px 0",
            })
            .class(Class.smallSize)
            .add([
                label([
                    fileInputEl.style({ display: "none" }),
                    t("上传图片"),
                ]).class("b-like", "ai-upload-btn"),
                promptsEl,
                view().style({ flex: "1" }),
                stopEl,
                sendBtn,
            ]),
        inputEl,
    ]);

const aiHeader = view("x")
    .class("ai-header")
    .add([
        view("x")
            .style({ alignItems: "center", gap: "8px" })
            .add([
                view().class("pun-live-dot"),
                ele("strong")
                    .style({ fontSize: "14px", letterSpacing: "-0.01em" })
                    .add(t("AI 视觉工作台")),
                ele("span")
                    .class("ai-hint-pill")
                    .add(t("支持拖入 / Ctrl+V 粘贴图片")),
            ]),
        view("x")
            .class(Class.smallSize)
            .style({ alignItems: "center", gap: "6px" })
            .add([selectModelEl, clearChatBtn]),
    ]);

const aiShell = view("y")
    .class("ai-shell")
    .add([aiHeader, showList, composerCard])
    .addInto();

aiShell
    .on("dragover", (e) => {
        e.preventDefault();
        aiShell.el.classList.add("drag-over");
    })
    .on("dragleave", () => {
        aiShell.el.classList.remove("drag-over");
    })
    .on("drop", (e) => {
        e.preventDefault();
        aiShell.el.classList.remove("drag-over");
        const file = e.dataTransfer?.files?.[0];
        if (file?.type.startsWith("image/")) {
            loadImageFile(file);
        }
    });
