import {
    a,
    addClass,
    addStyle,
    alert,
    button,
    confirm,
    dynamicList,
    dynamicSelect,
    type ElType,
    ele,
    image,
    input,
    label,
    noI18n,
    p,
    pack,
    radioGroup,
    select,
    setProperties,
    setProperty,
    setTranslate,
    spacer,
    textarea,
    trackPoint,
    txt,
    view,
} from "dkh-ui";
import type {
    ClipHistoryAction,
    ClipHistoryEntry,
} from "../../../lib/clipHistory";
import { IMAGE_SEARCH_ENGINES } from "../../../lib/imageSearch";
import type { GetValue, SettingPath } from "../../../lib/store/renderStore";
import store from "../../../lib/store/renderStore";
import { getLanName, getLans, lan, t } from "../../../lib/translate/translate";
import type { GithubUrlType, setting, 功能 } from "../../ShareTypes";
import { clipDrawTools } from "../lib/clipDrawTools";
import { colorPicker } from "../lib/colorPicker";
import {
    BERGAMOT_LANGS,
    BergamotTranslator,
    FreeTranslator,
    getEngineLans,
    getTranslators,
} from "../lib/translate";
import {
    Class,
    cssColor,
    cssVar,
    getImgUrl,
    initStyle,
    monoFont,
    setTitle,
    showToast,
} from "../root/root";

const { shell, webUtils } = require("electron") as typeof import("electron");
const path = require("node:path") as typeof import("path");
const os = require("node:os") as typeof import("os");
const fs = require("node:fs") as typeof import("fs");

import Fuse from "fuse.js";
import { hexToCSSFilter } from "hex-to-css-filter";
import translator, { matchFitLan } from "xtranslator";
import logoBlack from "../../../assets/logo/bw/32x32_black.png";
import logoWhite from "../../../assets/logo/bw/32x32_white.png";
import _package from "../../../package.json?raw";
import logo from "../assets/icon.svg";
import testPhoto from "../assets/sample_picture.svg";

const packageJson = JSON.parse(_package);
const isMac = process.platform === "darwin";

function isSafeHttpUrl(raw: string): boolean {
    try {
        const u = new URL(raw);
        return u.protocol === "http:" || u.protocol === "https:";
    } catch {
        return false;
    }
}

function formatShortcutBadge(raw?: string): string {
    const value = raw?.trim();
    if (!value) return "-";
    if (!isMac) return value;
    const symbolMap: Record<string, string> = {
        Control: "⌃",
        Ctrl: "⌃",
        Alt: "⌥",
        Option: "⌥",
        Shift: "⇧",
        Command: "⌘",
        Cmd: "⌘",
        CommandOrControl: "⌘",
        CmdOrCtrl: "⌘",
        Super: "⌘",
        Enter: "↩",
        Return: "↩",
        Escape: "Esc",
    };
    return value
        .split("+")
        .filter(Boolean)
        .map((part) => symbolMap[part] ?? part)
        .join("");
}

import { githubMirrorList } from "../../../lib/github_mirror";
import {
    renderInvoke,
    renderOn,
    renderSend,
    renderSendSync,
} from "../../../lib/ipc";
import {
    ele2jsKeyCode,
    jsKey2ele,
    jsKeyCodeDisplay,
    macKeyFomat,
} from "../../../lib/key.js";
import { xget, xset } from "../../../lib/store/parse";
import time_format from "../../../lib/time_format";
import { safeJSONParse, tryD, tryx, tryxAwait } from "../../../lib/utils";
import type { IconType, RawIconType } from "../../iconTypes";
import { runAI } from "../lib/ai";
import { isDeepStrictEqual } from "../lib/isDeepStrictEqual";
import { defaultOcrId } from "../ocr/ocr";
import { ocrList } from "../ocr/ocr_omni";

let yauzl: typeof import("yauzl") | null = null;

export { isDeepStrictEqual };

type Engines = keyof typeof translator.e | "llm" | "bergamot" | "free";

type JustElmentK =
    | "_autostart"
    | "_qsq"
    | "_theme"
    | "_filename"
    | "_clear_history"
    | "_clear_browswer"
    | "_setting_file"
    | "_config_backup"
    | "_default_setting"
    | "_location"
    | "_logs"
    | "_inpaint"
    | "_version"
    | "_exit";

type KeyPath = JustElmentK | SettingPath;

type settingItem<t extends SettingPath> = {
    [key in t]: {
        name: string;
        desc?: string;
        el: (value: GetValue<setting, key>) => ElType<HTMLElement>;
    };
};

const oldStore = store.getAll();
const nowStore = structuredClone(oldStore);
const nowStoreK = new Set<SettingPath>();

let defaultSetting: null | setting = null;

const settingMemKey = "设置记忆";

const mainLan = getSet("语言.语言");
const displayLan = new Intl.DisplayNames(mainLan, {
    type: "language",
});

const tools: { key: 功能; icon: string; title: string }[] = [
    { key: "close", icon: getImgUrl("close.svg"), title: t("关闭") },
    { key: "screens", icon: getImgUrl("screen.svg"), title: t("屏幕管理") },
    { key: "ocr", icon: getImgUrl("ocr.svg"), title: t("文字识别") },
    { key: "search", icon: getImgUrl("search.svg"), title: t("以图搜图") },
    { key: "QR", icon: getImgUrl("scan.svg"), title: t("二维码") },
    { key: "open", icon: getImgUrl("open.svg"), title: t("其他应用打开") },
    { key: "ding", icon: getImgUrl("ding.svg"), title: t("屏幕贴图") },
    {
        key: "dingLive",
        icon: getImgUrl("live_ding.svg"),
        title: t("动态贴图"),
    },
    { key: "record", icon: getImgUrl("record.svg"), title: t("录屏") },
    { key: "long", icon: getImgUrl("long_clip.svg"), title: t("广截屏") },
    {
        key: "translate",
        icon: getImgUrl("translate.svg"),
        title: t("屏幕翻译"),
    },
    {
        key: "editor",
        icon: getImgUrl("super_edit.svg"),
        title: t("高级图片编辑"),
    },
    { key: "copy", icon: getImgUrl("copy.svg"), title: t("复制") },
    { key: "save", icon: getImgUrl("save.svg"), title: t("保存") },
];

function getToolsN(k: 功能) {
    return (tools.find((i) => i.key === k) as (typeof tools)[0]).title;
}

const drawTools = clipDrawTools.map((i) => ({
    key: i.key,
    icon: i.icon ? getImgUrl(`${i.icon}.svg` as RawIconType) : undefined,
    title: t(i.title),
}));

const s: Partial<settingItem<SettingPath>> = {
    工具栏跟随: {
        name: "工具栏跟随",
        el: (v) =>
            xSelect<typeof v>(
                [{ value: "展示内容优先" }, { value: "效率优先" }],
                "工具栏跟随",
            ),
    },
    "工具栏.按钮大小": {
        name: "按钮大小",
        el: () => xNumber("px", { min: 4 }),
    },
    "工具栏.按钮图标比例": {
        name: "图标比例",
        el: () => xNumber("", { min: 0.01, max: 1, step: 0.01 }),
    },
    "工具栏.功能": {
        name: "按钮显示和排序",
        desc: "拖拽以控制按键顺序和显示",
        el: () => sortTool().class(blockSetting),
    },
    "图像编辑.编辑栏.功能": {
        name: "按钮显示和排序",
        desc: "拖拽以控制按键顺序和显示",
        el: () => sortTool(drawTools, { hideWrap: true }).class(blockSetting),
    },
    "工具栏.初始位置": {
        name: "工具栏位置",
        el: (v) => {
            const el = xGroup("y").class(blockSetting);
            const iEvent = () => el.el.dispatchEvent(new CustomEvent("input"));
            const l = input().addInto(el).on("input", iEvent);
            const t = input().addInto(el).on("input", iEvent);
            const b = xGroup("x").addInto(el);
            button("左上")
                .addInto(b)
                .on("click", () => {
                    l.sv("10px");
                    t.sv("100px");
                    iEvent();
                });
            button("右上")
                .addInto(b)
                .on("click", () => {
                    const size = getSet("工具栏.按钮大小");
                    l.sv(`calc(100vw - 10px - ${size} * 2 - 8px)`);
                    t.sv("100px");
                    iEvent();
                });
            return el
                .bindGet(() => {
                    return {
                        left: l.gv,
                        top: t.gv,
                    };
                })
                .bindSet((_v: typeof v) => {
                    l.sv(_v.left);
                    t.sv(_v.top);
                });
        },
    },
    "工具栏.稍后出现": {
        name: "稍后出现",
        desc: "截屏时，工具栏和绘制栏都会隐藏，直到调整完框选",
        el: () => xSwitch(),
    },
    "鼠标跟随栏.显示": {
        name: "显示鼠标跟随栏",
        el: () => xSwitch(),
    },
    "取色器.显示": {
        name: "显示取色器",
        el: () => xSwitch(),
    },
    "取色器.大小": {
        name: "取色器大小",
        el: () => xNumber("", { min: 1, step: 2 }),
    },
    "取色器.像素大小": {
        name: "取色器像素大小",
        el: () => xNumber("px", { min: 1 }),
    },
    "取色器.默认格式": {
        name: "取色器默认格式",
        el: () =>
            xSelect(
                [
                    { value: "HEX", name: noI18n("HEX") },
                    { value: "RGB", name: noI18n("rgb") },
                    { value: "HSL", name: noI18n("hsl") },
                    { value: "HSV", name: noI18n("hsv") },
                    { value: "HWB", name: noI18n("hwb") },
                    { value: "LAB", name: noI18n("lab") },
                    { value: "LCH", name: noI18n("lch") },
                    { value: "OKLAB", name: noI18n("Oklab") },
                    { value: "OKLCH", name: noI18n("Oklch") },
                    { value: "CMYK", name: noI18n("CMYK") },
                ],
                "取色器默认格式",
            ),
    },
    "框选.颜色.边框": {
        name: "选区边框颜色",
        desc: "截屏智能识别框与选区边框的高亮颜色（默认蓝色）",
        el: () => {
            const presets = [
                { name: "科技蓝", color: "#2563EB" },
                { name: "青碧", color: "#06B6D4" },
                { name: "翠绿", color: "#10B981" },
                { name: "紫罗兰", color: "#8B5CF6" },
                { name: "琥珀橙", color: "#F59E0B" },
                { name: "珊瑚红", color: "#EF4444" },
            ];
            const picker = xColor();
            const wrap = view("x", "wrap").style({
                alignItems: "center",
                gap: "8px",
            });
            const swatchRow = view("x").style({
                alignItems: "center",
                gap: "6px",
            });
            const swatchEls = presets.map((item) => {
                const sw = button()
                    .attr({ title: item.name })
                    .style({
                        width: "22px",
                        height: "22px",
                        padding: "0",
                        borderRadius: "999px",
                        backgroundColor: item.color,
                        outline: "2px solid transparent",
                        outlineOffset: "1px",
                    })
                    .on("click", () => {
                        picker.sv(item.color);
                        updateActive(item.color);
                        wrap.el.dispatchEvent(new CustomEvent("input"));
                    });
                return { color: item.color, el: sw };
            });
            function updateActive(val: string) {
                const norm = (val || "").trim().toLowerCase();
                for (const s of swatchEls) {
                    const active = s.color.toLowerCase() === norm;
                    s.el.style({
                        outlineColor: active
                            ? "var(--font-color)"
                            : "transparent",
                        transform: active ? "scale(1.12)" : "scale(1)",
                    });
                }
            }
            swatchRow.add(swatchEls.map((s) => s.el));
            picker.on("input", () => {
                updateActive(picker.gv);
                wrap.el.dispatchEvent(new CustomEvent("input"));
            });
            wrap.add([swatchRow, picker]);
            return wrap
                .bindGet(() => picker.gv)
                .bindSet((v: string) => {
                    const val = v || "#2563EB";
                    picker.sv(val);
                    updateActive(val);
                });
        },
    },
    "框选.动画": {
        name: "选区平滑动画",
        desc: "悬停切换识别区域、锁定与微调选区时启用平滑过渡动画",
        el: () => xSwitch(),
    },
    "框选.颜色.遮罩": {
        name: "遮罩颜色",
        el: () => xColor(),
    },
    显示四角坐标: {
        name: "显示四角坐标",
        desc: "截屏框选附近除了框选大小，还会加上左上角和右下角坐标",
        el: () => xSwitch(),
    },
    框选后默认操作: {
        name: "框选后默认操作",
        desc: "框选完鼠标松开一瞬间，执行操作",
        el: () =>
            xSelect(
                [
                    { value: "no", name: "无" },
                    ...tools
                        .filter((i) => i.key !== "close" && i.key !== "screens")
                        .map((i) => ({
                            value: i.key,
                            name: tIconEl(i.icon),
                        })),
                ],
                "框选后默认操作",
            ),
    },
    "框选.识别窗口": {
        name: "识别窗口",
        desc: "如果启用记忆框选，则不生效，除非按[S]键重新启用",
        el: () => xSwitch(),
    },
    "框选.识别窗口元素": {
        name: "智能识别窗口元素",
        desc: "自动检测窗口内的按钮、输入框、标签页、工具栏与面板，滚轮可切换元素与整窗层级",
        el: () => xSwitch(),
    },
    "框选.自动框选.图像识别": {
        name: "框选图像识别",
        desc: "使用算法自动识别边缘轮廓",
        el: () => xSwitch(),
    },
    "框选.自动框选.最小阈值": {
        name: "最小阈值",
        el: () => xNumber("", { min: 0, max: 255 }),
    },
    "框选.自动框选.最大阈值": {
        name: "最大阈值",
        el: () => xNumber("", { min: 0, max: 255 }),
    },
    "框选.记忆.开启": {
        name: "记住框选大小",
        desc: "开启后默认不启用自动框选，除非按[S]键重新启用",
        el: () => xSwitch(),
    },
    "框选.参考线.选区": {
        name: "框选参考线",
        el: (_V) => {
            function x() {
                return input()
                    .bindSet((v: number[], el) => {
                        el.value = (Array.isArray(v) ? v : []).join(", ");
                        i();
                    })
                    .bindGet((el) =>
                        el.value
                            .split(/[,，]/)
                            .filter(Boolean)
                            .map((i) => Number(i)),
                    )
                    .on("input", i);
            }
            function i() {
                el.el.dispatchEvent(new CustomEvent("input"));
            }
            const xEl = x();
            const yEl = x();
            const el = xGroup("y")
                .class(blockSetting)
                .add([
                    xEl,
                    yEl,
                    xGroup("x").add([
                        button(txt("无")).on("click", () => {
                            xEl.sv([]);
                            yEl.sv([]);
                        }),
                        button(txt("九宫格")).on("click", () => {
                            const v = 0.333;
                            xEl.sv([v, 1 - v]);
                            yEl.sv([v, 1 - v]);
                        }),
                        button(txt("黄金比例")).on("click", () => {
                            const v = 0.618;
                            xEl.sv([v, 1 - v]);
                            yEl.sv([v, 1 - v]);
                        }),
                    ]),
                ])
                .bindGet(() => ({
                    x: xEl.gv,
                    y: yEl.gv,
                }))
                .bindSet((v: typeof _V) => {
                    xEl.sv(v.x);
                    yEl.sv(v.y);
                });
            return el;
        },
    },
    "框选.颜色.选区参考线": {
        name: "框选参考线颜色",
        el: () => xColor(),
    },
    "框选.参考线.光标": { name: "光标参考线", el: () => xSwitch() },
    "框选.颜色.光标参考线": { name: "光标参考线颜色", el: () => xColor() },
    "快速截屏.模式": {
        name: "快速截屏模式",
        el: (v) =>
            xSelect<typeof v>(
                [
                    { value: "clip", name: "剪贴板" },
                    { value: "path", name: "目录" },
                ],
                "快速截屏模式",
            ),
    },
    "快速截屏.路径": { name: "快速截屏路径", el: () => xPath(true) },
    "连拍.数": {
        name: "单次连拍数量",
        el: () => xNumber("", { min: 2, max: 25 }),
    },
    "连拍.间隔": {
        name: "连拍间隔时间",
        el: () => xNumber("ms", { min: 10, max: 1000 }),
    },
    "广截屏.模式": {
        name: "广截屏模式",
        el: (v) =>
            xSelect<typeof v>(
                [{ value: "自动" }, { value: "定时" }],
                "广截屏模式",
            ),
    },
    "广截屏.显示模式": {
        name: "广截屏显示模式",
        el: (v) =>
            xSelect<typeof v>(
                [
                    { value: "自动", name: "自动" },
                    { value: "覆盖", name: "覆盖" },
                    { value: "紧凑", name: "紧凑" },
                ],
                "广截屏显示模式",
            ),
    },
    "广截屏.t": {
        name: "广截屏定时间隔",
        el: () => xNumber("ms", { min: 10 }),
    },
    "鼠标快捷键.右键": {
        name: "鼠标右键",
        el: (v) =>
            xSelect<typeof v>(
                [{ value: "取色器" }, { value: "关闭" }],
                "鼠标右键",
            ),
    },
    "鼠标快捷键.双击": {
        name: "鼠标双击",
        el: (v) =>
            xSelect<typeof v>(
                [{ value: "复制" }, { value: "保存" }],
                "鼠标双击",
            ),
    },
    "图像编辑.复制偏移.x": {
        name: "复制偏移x轴",
        el: () => xNumber("px", { min: -50, max: 50 }),
    },
    "图像编辑.复制偏移.y": {
        name: "复制偏移y轴",
        el: () => xNumber("px", { min: -50, max: 50 }),
    },
    "OCR.类型": {
        name: "OCR类型",
        el: () => xSelect(ocrList(store), "OCR类型"),
    },
    "OCR.离线切换": {
        name: "OCR离线切换",
        desc: "离线时切换离线OCR",
        el: () => xSwitch(),
    },
    "OCR.识别段落": {
        name: "识别段落",
        desc: "通过排版识别算法分析段落和阅读顺序，如果遇到错误的段落顺序，可以尝试关闭",
        el: () => xSwitch(),
    },
    "OCR.整体方向识别": {
        name: "整体方向识别",
        desc: "识别整体方向并纠正，不适合竖排文字",
        el: () => xSwitch(),
    },
    "OCR.全局det路径": {
        name: "全局检测模型路径",
        desc: "所有离线OCR模型共用的检测模型路径，留空使用默认模型",
        el: () => xPath(false),
    },
    离线OCR: {
        name: "离线OCR",
        el: () => ocrEl(),
    },
    "在线OCR.baidu.url": {
        name: "百度OCR类型",
        desc: "位置版不起实质效果，但可以扩充免费使用次数:)",
        el: () =>
            xSelect(
                [
                    {
                        value: "https://aip.baidubce.com/rest/2.0/ocr/v1/general",
                        name: "标准含位置版",
                    },
                    {
                        value: "https://aip.baidubce.com/rest/2.0/ocr/v1/general_basic",
                        name: "标准版",
                    },
                    {
                        value: "https://aip.baidubce.com/rest/2.0/ocr/v1/accurate",
                        name: "高精度含位置版",
                    },
                    {
                        value: "https://aip.baidubce.com/rest/2.0/ocr/v1/accurate_basic",
                        name: "高精度版",
                    },
                    {
                        value: "https://aip.baidubce.com/rest/2.0/ocr/v1/formula",
                        name: "公式",
                    },
                    {
                        value: "https://aip.baidubce.com/rest/2.0/ocr/v1/handwriting",
                        name: "手写文字",
                    },
                    {
                        value: "https://aip.baidubce.com/rest/2.0/ocr/v1/table",
                        name: "表格",
                    },
                ],
                "百度OCR类型",
            ),
    },
    "在线OCR.baidu.id": {
        name: "API Key",
        el: () => xSecret(),
    },
    "在线OCR.baidu.secret": {
        name: "Secret Key",
        el: () => xSecret(),
    },
    "在线OCR.youdao.id": {
        name: "应用ID",
        el: () => xSecret(),
    },
    "在线OCR.youdao.secret": {
        name: "应用秘钥",
        el: () => xSecret(),
    },
    "AI.运行后端": {
        name: "运行后端",
        desc: "Windows 默认开启 DirectML 显卡加速识别（支持 NVIDIA / AMD / Intel 显卡），不支持时自动回退 CPU",
        el: (v) =>
            xSelect<typeof v>(
                [
                    { value: "cpu", name: noI18n("CPU") },
                    { value: "webgpu", name: noI18n("WebGPU") },
                    ...(process.platform === "linux"
                        ? [{ value: "cuda" as const, name: noI18n("CUDA") }]
                        : []),
                    ...(process.platform === "darwin"
                        ? [{ value: "coreml" as const, name: noI18n("coreML") }]
                        : []),
                    ...(process.platform === "win32"
                        ? [
                              {
                                  value: "directml" as const,
                                  name: noI18n("DirectML (显卡加速)"),
                              },
                          ]
                        : []),
                ],
                "运行后端",
            ),
    },
    "AI.在线模型": {
        name: "在线模型",
        el: (v) =>
            sortList<(typeof v)[0]>(
                (v) => v.name,
                (_item, dialog) => {
                    const { promise, resolve } =
                        Promise.withResolvers<typeof _item>();
                    const item = _item || {
                        name: "",
                        url: "",
                        key: "",
                        supportVision: false,
                        model: "",
                        type: "chatgpt",
                        config: {},
                    };

                    const nameEl = input().sv(item.name);
                    const urlEl = input().sv(item.url);
                    const keyEl = input().sv(item.key);
                    const modelEl = input().sv(item.model ?? "");
                    const fetchModelList = button("获取模型列表").on(
                        "click",
                        async () => {
                            const [r, error] = await tryxAwait(async () => {
                                const url = urlEl.gv;
                                const key = keyEl.gv;
                                const res = await fetch(
                                    new URL("models", url),
                                    {
                                        headers: {
                                            Authorization: `Bearer ${key}`,
                                        },
                                    },
                                );
                                if (!res.ok) {
                                    throw new Error(
                                        `HTTP ${res.status}: ${res.statusText}`,
                                    );
                                }
                                const data = (await res.json()) as {
                                    data?: { id: string }[];
                                };
                                if (!Array.isArray(data?.data)) {
                                    throw new Error(
                                        "Invalid model list response",
                                    );
                                }
                                modelListEl.clear().add(
                                    data.data.map((i) =>
                                        button()
                                            .add(i.id)
                                            .on("click", () =>
                                                modelEl.sv(i.id),
                                            ),
                                    ),
                                );
                            });
                            if (error) {
                                console.error(error);
                            } else {
                                console.log(r);
                            }
                        },
                    );
                    const modelListEl = xGroup("x").style({
                        width: baseWidth,
                        maxHeight: "200px",
                        overflowY: "auto",
                    });
                    const configEl = textarea()
                        .bindSet((v, el) => {
                            try {
                                el.value = JSON.stringify(v, null, 2);
                            } catch (e) {
                                el.value = "{}";
                            }
                        })
                        .bindGet((el) => {
                            return safeJSONParse<Record<string, unknown>>(
                                el.value,
                                {},
                            );
                        })
                        .sv(item.config)
                        .style(textStyle(6));
                    const supportVision = xSwitch().sv(item.supportVision);

                    const testResult = txt();

                    dialogB(
                        dialog,
                        [
                            xGroup("y").add([
                                view().add(["名称", ele("br"), nameEl]),
                                view().add([noI18n("URL"), ele("br"), urlEl]),
                                view().add([noI18n("key"), ele("br"), keyEl]),
                                view().add([
                                    fetchModelList,
                                    ele("br"),
                                    modelListEl,
                                ]),
                                view().add(["模型名称", ele("br"), modelEl]),
                                view().add([
                                    "请求体自定义",
                                    ele("br"),
                                    configEl,
                                ]),
                                label([supportVision, "支持图像识别"]),
                                view().add([
                                    button("测试").on("click", async () => {
                                        testResult.sv("测试中...");
                                        const [, error] = await tryxAwait(
                                            async () => {
                                                const t = runAI(
                                                    [
                                                        {
                                                            role: "user",
                                                            content: {
                                                                text: "Say this is a test",
                                                            },
                                                        },
                                                    ],
                                                    {
                                                        config: configEl.gv,
                                                        url: urlEl.gv,
                                                        key: keyEl.gv,
                                                        model: modelEl.gv,
                                                    },
                                                ).text;

                                                await t;
                                            },
                                        );
                                        if (error) {
                                            testResult.sv(
                                                noI18n(
                                                    `${t("测试失败：")} ${error.message}`,
                                                ),
                                            );
                                        } else {
                                            testResult.sv("测试成功");
                                        }
                                    }),
                                    testResult,
                                ]),
                            ]),
                        ],
                        () => resolve(null),
                        () =>
                            resolve({
                                name: nameEl.gv,
                                type: "chatgpt",
                                url: urlEl.gv,
                                key: keyEl.gv,
                                model: modelEl.gv,
                                config: configEl.gv,
                                supportVision: supportVision.gv,
                            }),
                    );

                    return promise;
                },
            ),
    },
    "录屏.提示.键盘.开启": {
        name: "录屏键盘提示",
        el: () => xSwitch(),
    },
    "录屏.提示.键盘.位置": {
        name: "键盘提示位置",
        el: (v) => {
            let nv: typeof v = { x: "+", y: "-", offsetX: 0, offsetY: 0 };
            const screenKeyTipEl = view().style({
                width: "500px",
                height: "200px",
                borderRadius: "18px",
                background: "var(--lg-glass-tile, transparent)",
                border: "1px dashed var(--lg-hairline, var(--border-color))",
                position: "relative",
            });
            const screenKeyTipKBD = view()
                .style({ position: "absolute", cursor: "move" })
                .add([
                    ele("kbd").add(noI18n("Ctrl")),
                    ele("kbd").add(noI18n("Shift")),
                    ele("kbd").add(noI18n("I")),
                ])
                .addInto(screenKeyTipEl);

            function setKeyTip() {
                const posi = nv;
                const px = posi.x === "+" ? "right" : "left";
                const py = posi.y === "+" ? "bottom" : "top";
                for (const x of ["left", "right", "top", "bottom"] as const) {
                    screenKeyTipKBD.el.style[x] = "";
                }
                screenKeyTipKBD.style({
                    [px]: `${posi.offsetX}px`,
                    [py]: `${posi.offsetY}px`,
                    fontSize: `${getSet("录屏.提示.键盘.大小") * 16}px`,
                });
            }

            trackPoint(screenKeyTipKBD, {
                start: () => {
                    return {
                        x: 0,
                        y: 0,
                        data: screenKeyTipEl.el.getBoundingClientRect(),
                    };
                },
                ing: (_p, e, { startData: pr }) => {
                    const x = (e.clientX - pr.left) / pr.width;
                    const y = (e.clientY - pr.top) / pr.height;
                    nv.x = x < 0.5 ? "-" : "+";
                    nv.y = y < 0.5 ? "-" : "+";
                    setKeyTip();
                },
                end: () => {
                    screenKeyTipEl.el.dispatchEvent(new CustomEvent("input"));
                },
            });

            return view()
                .class(blockSetting)
                .add(screenKeyTipEl)
                .bindGet(() => nv)
                .bindSet((v) => {
                    nv = v;
                    setKeyTip();
                });
        },
    },
    "录屏.提示.键盘.位置.offsetX": {
        name: "键盘提示偏移x",
        el: () => xNumber("px", { min: 0 }),
    },
    "录屏.提示.键盘.位置.offsetY": {
        name: "键盘提示偏移y",
        el: () => xNumber("px", { min: 0 }),
    },
    "录屏.提示.键盘.大小": {
        name: "键盘提示大小",
        el: () => xNumber("", { min: 0.25, max: 5, step: 0.25 }),
    },
    "录屏.提示.鼠标.开启": {
        name: "鼠标按键提示",
        el: () => xSwitch(),
    },
    "录屏.提示.光标.开启": {
        name: "开启光标提示",
        el: () => xSwitch(),
    },
    "录屏.提示.光标.样式": {
        name: "光标提示样式",
        el: () => ele("textarea").class(blockSetting),
    },
    "录屏.摄像头.开启": {
        name: "开启摄像头",
        el: () => xSwitch(),
    },
    "录屏.摄像头.镜像": {
        name: "镜像",
        el: () => xSwitch(),
    },
    "录屏.摄像头.背景.模式": {
        name: "摄像头背景",
        el: (v) =>
            xSelect<typeof v>(
                [
                    { value: "none", name: "正常" },
                    { value: "hide", name: "隐藏" },
                    { value: "blur", name: "模糊" },
                    { value: "img", name: "图片" },
                    { value: "video", name: "视频" },
                ],
                "摄像头背景",
            ),
    },
    "录屏.摄像头.背景.模糊": {
        name: "背景模糊程度",
        el: () => xNumber("px", { min: 1 }),
    },
    "录屏.摄像头.背景.imgUrl": { name: "背景图片路径", el: () => xPath(false) },
    "录屏.摄像头.背景.videoUrl": {
        name: "背景视频路径",
        el: () => xPath(false),
    },
    "录屏.摄像头.背景.fit": {
        name: "图片或视频填充模式",
        el: (v) =>
            xSelect<typeof v>(
                [
                    { value: "cover", name: "裁剪适应" },
                    { value: "fit", name: "拉伸填充" },
                ],
                "图片或视频填充模式",
            ),
    },
    "录屏.音频.启用系统内录": {
        name: "系统内录",
        desc: "开启才可以在界面进一步选择是否内录",
        el: () => xSwitch(),
    },
    "录屏.转换.码率": {
        name: "码率",
        el: () => xNumber("Mbps"),
    },
    "录屏.转换.帧率": {
        name: "帧率",
        el: () => xNumber("fps"),
    },
    "录屏.超级录屏.编码选择": {
        name: "编码选择",
        desc: "视具体硬件支持",
        el: (v) =>
            xSelect<typeof v>(
                [{ value: "性能优先" }, { value: "内存优先" }],
                "编码选择",
            ),
    },
    "录屏.超级录屏.关键帧间隔": {
        name: "关键帧间隔",
        desc: "越小处理速度越快，但会增加内存占用",
        el: () => xNumber("", { max: 500, min: 1 }),
    },
    "录屏.超级录屏.导出后关闭": {
        name: "导出后关闭",
        el: () => xSwitch(),
    },
    "保存名称.前缀": {
        name: "文件名称前缀",
        el: () => input(),
    },
    "保存名称.时间": {
        name: "文件名称时间",
        el: () => input(),
    },
    "保存名称.后缀": {
        name: "文件名称后缀",
        el: () => input(),
    },
    // 代码提示
    "保存.默认格式": {
        name: "截屏默认格式",
        el: (v) =>
            xSelect<typeof v>(
                [
                    { value: "png", name: "PNG" },
                    { value: "jpg", name: "JPG" },
                    { value: "webp", name: "WebP" },
                    { value: "bmp", name: "BMP" },
                    { value: "avif", name: "AVIF" },
                ],
                "截屏默认格式",
            ),
    },
    "保存.保存并复制": {
        name: "保存并复制",
        el: () => xSwitch(),
    },
    "保存.复制为文件": {
        name: "复制为文件",
        desc: "复制图片时写入缓存文件，可粘贴到文件夹，不再复制为图片",
        el: () => xSwitch(),
    },
    "保存.快速保存": {
        name: "快速保存",
        desc: "按下保存键后，默认保存到上次保存的位置，无需选择",
        el: () => xSwitch(),
    },
    "贴图.窗口.独立窗口": {
        name: "独立窗口",
        desc: "每个贴图使用独立的系统窗口，修改后对新贴图生效",
        el: () => xSwitch(),
    },
    "贴图.窗口.双击": {
        name: "双击",
        desc: "设定双击窗口行为",
        el: (v) =>
            xSelect<typeof v>(
                [{ value: "归位" }, { value: "关闭" }],
                "设定双击窗口行为",
            ),
    },
    "贴图.窗口.变换": {
        name: "窗口变换",
        desc: "为贴图添加如翻转、模糊等变换，通过数字键0-9切换",
        el: (v) =>
            sortList<(typeof v)[0]>(
                (v) => v.split("\n").at(0) ?? "",
                (v, m) => {
                    const { promise, resolve } =
                        Promise.withResolvers<typeof v>();

                    function setStyle() {
                        const style = t.gv;
                        preview.el.setAttribute("style", style);
                    }

                    const t = textarea()
                        .attr({
                            placeholder:
                                "CSS key: value;\ntransform: rotate(0deg);",
                        })
                        .sv(v ?? "")
                        .on("input", () => {
                            setStyle();
                        });
                    const preview = view().add(
                        image(logo, noI18n("logo")).style({ width: "200px" }),
                    );

                    dialogB(
                        m,
                        [
                            t,
                            xGroup().add([
                                "参考：",
                                a(
                                    "https://developer.mozilla.org/zh-CN/docs/Web/CSS/transform",
                                ).add(noI18n("MDN transform")),
                                a(
                                    "https://developer.mozilla.org/zh-CN/docs/Web/CSS/filter",
                                ).add(noI18n("MDN filter")),
                                a(
                                    "https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_filters",
                                ).add(noI18n("MDN SVG filters")),
                            ]),
                            preview,
                        ],
                        () => resolve(null),
                        () => resolve(t.gv),
                    );

                    setStyle();

                    return promise;
                },
            ),
    },
    "贴图.窗口.提示": {
        name: "提示",
        desc: "使用阴影提示贴图窗口",
        el: () => xSwitch(),
    },
    "贴图.动态.帧率": {
        name: "动态贴图帧率",
        desc: "窗口视频流的帧率",
        el: () => xNumber("fps", { min: 1, max: 60 }),
    },
    "贴图.动态.最大数量": {
        name: "动态贴图数量上限",
        desc: "同时存在的动态贴图数量，超过后不再创建",
        el: () => xNumber("", { min: 1, max: 32 }),
    },
    "翻译.翻译器": {
        name: "翻译引擎",
        desc: "适用于屏幕翻译和搜索翻译，第一个为默认引擎",
        el: (v) =>
            sortList<(typeof v)[0]>(
                (v) => v.name,
                // @ts-ignore
                (el, d) => translatorD(el, d),
            ),
    },
    "翻译.Firefox本地模型": {
        name: "Firefox 本地模型",
        desc: "手动下载 Firefox 本地翻译模型",
        el: () => {
            const el = button(iconEl("down"))
                .on("click", openBergamotDialog)
                .attr({
                    title: t("下载/管理模型"),
                });
            return el;
        },
    },
    "屏幕翻译.语言.from": {
        name: "屏幕翻译语言来源",
        el: () => {
            const firstItem = getSet("翻译.翻译器").at(0);
            const e = getEngineLans(firstItem?.type ?? "");
            if (!e) return select([]);
            const fallback =
                matchFitLan("auto", e.lan) ??
                matchFitLan(getSet("语言.语言") ?? "", e.lan) ??
                matchFitLan("en", e.lan) ??
                e.lan[0] ??
                "";
            const list = select(
                getLansName(e.lan).map((i) => ({
                    value: i.lan,
                    name: noI18n(i.text),
                })),
            );
            return list.bindSet((v: string, el) => {
                el.value = matchFitLan(v, e.lan) ?? fallback;
            });
        },
    },
    "屏幕翻译.语言.to": {
        name: "屏幕翻译语言目标",
        el: () => {
            const firstItem = getSet("翻译.翻译器").at(0);
            const e = getEngineLans(firstItem?.type ?? "");
            if (!e) return select([]);
            const fallback =
                matchFitLan(getSet("语言.语言") ?? "", e.targetLan) ??
                matchFitLan("en", e.targetLan) ??
                e.targetLan[0] ??
                "";
            const list = select(
                getLansName(e.targetLan).map((i) => ({
                    value: i.lan,
                    name: noI18n(i.text),
                })),
            );
            return list.bindSet((v: string, el) => {
                el.value = matchFitLan(v, e.targetLan) ?? fallback;
            });
        },
    },
    "屏幕翻译.dTime": {
        name: "自动屏幕翻译定时",
        el: () => xNumber("ms"),
    },
    "屏幕翻译.color.bg": {
        name: "屏幕翻译背景色",
        el: () => xColor(),
    },
    "屏幕翻译.color.text": {
        name: "屏幕翻译文字颜色",
        el: () => xColor(),
    },
    "翻译.收藏.文件": {
        name: "文件生词本",
        el: (v) =>
            sortList<(typeof v)[0]>(
                (v) => path.basename(v.path),
                (el, d) => w文件生词本Dialog(el, d),
            ),
    },
    "翻译.收藏.fetch": {
        name: "在线生词本",
        el: (v) =>
            sortList<(typeof v)[0]>(
                (v) => v.name || new URL(v.url).host,
                (el, d) => z在线生词本Dialog(el, d),
            ),
    },
    "字体.大小": {
        name: "字体大小",
        el: () => xNumber("px", { min: 1 }),
    },
    "编辑器.自动换行": {
        name: "自动换行",
        el: () => xSwitch(),
    },
    "编辑器.拼写检查": {
        name: "拼写检查",
        el: () => xSwitch(),
    },
    "编辑器.行号": {
        name: "行号",
        el: () => xSwitch(),
    },
    "历史记录设置.保留历史记录": {
        name: "保留历史记录",
        el: () => xSwitch(),
    },
    "历史记录设置.自动清除历史记录": {
        name: "自动清除历史记录",
        el: () => xSwitch(),
    }, // todo 隐藏设置
    "历史记录设置.d": {
        name: "历史记录保存天数",
        el: () => xNumber(t("天"), { step: 0.5 }),
    },
    "截图历史.开启": {
        name: "自动记录截图历史",
        desc: "开启后自动保存复制、保存、贴图、快截与识别产生的真实截图",
        el: () => xSwitch(),
    },
    "截图历史.最大数量": {
        name: "历史保留上限",
        desc: "超出上限时自动清理最早的截图与缓存图片（10 ~ 500 张）",
        el: () => xNumber(t("张"), { min: 10, max: 500, step: 10 }),
    },
    时间格式: {
        name: "时间格式",
        el: () => input(),
    },
    "主页面.显示图片区": {
        name: "显示图片区",
        desc: "OCR结果行数大于等于该值，自动显示图片区。0为不显示", // todo 再多一个设置
        el: () => xNumber("", { min: 0, max: 35, step: 1 }),
    },
    "主页面.自动复制OCR": {
        name: "自动复制OCR结果",
        el: () => xSwitch(),
    },
    "主页面.复制OCR后提示": {
        name: "复制OCR后提示",
        el: () => xSwitch(),
    },
    "主页面.复用后聚焦": {
        name: "复用后聚焦",
        desc: "使用OCR等操作复用窗口时，该窗口是否主动弹出聚焦",
        el: () => xSwitch(),
    },
    自动搜索: {
        name: "自动搜索",
        desc: "识屏或直接打开主页面，若文字为一行，则自动搜索",
        el: () => xSwitch(),
    },
    自动打开链接: {
        name: "自动打开链接",
        el: () => xSwitch(),
    },
    自动搜索中文占比: {
        name: "自动搜索中文占比",
        desc: "在中英混合中，数值越小，则整段文字越容易被程序认为是中文主要", // todo 用语言库 区分母语
        el: () => xNumber("", { min: 0.002, max: 1, step: 0.01 }),
    },
    "以图搜图.引擎": {
        name: "以图搜图默认引擎",
        desc: "截屏点击「以图搜图」时默认使用的识图引擎（必应识图与 Yandex 支持直连高速检索，百度识图自动表单提交）",
        el: () =>
            xSelect(
                IMAGE_SEARCH_ENGINES.map((item) => ({
                    value: item.id,
                    name: item.name,
                })),
                "以图搜图默认引擎",
            ),
    },
    "引擎.搜索": {
        name: "搜索引擎",
        el: (v) =>
            sortList<(typeof v)[0]>(
                (v) => v.name,
                (_v, d) => searchEngineDialog(_v, d),
            ),
    },
    "引擎.翻译": {
        name: "翻译引擎",
        el: (v) =>
            sortList<(typeof v)[0]>(
                (v) => v.name,
                (_v, d) => searchEngineDialog(_v, d),
            ),
    },
    浏览器中打开: {
        name: "浏览器中打开",
        desc: "点击搜索或翻译按钮后，将在系统默认浏览器打开搜索结果，否则在一个新的软件窗口打开",
        el: () => xSwitch(),
    },
    "浏览器.标签页.自动关闭": {
        name: "搜索窗口自动关闭",
        desc: "浏览器打开后自动关闭标签页",
        el: () => xSwitch(),
    },
    "浏览器.标签页.小": {
        name: "标签缩小",
        desc: "标签将只显示图标，悬浮查看标题，中键或右键关闭",
        el: () => xSwitch(),
    },
    "浏览器.标签页.灰度": {
        name: "标签图标灰度",
        desc: "标签图标将以灰度图片展示，减少多余颜色的干扰",
        el: () => xSwitch(),
    },
    "快捷键.自动识别.key": {
        name: "自动识别",
        el: () => hotkeyX(["自动识别", "1"]),
    },
    "快捷键.截屏搜索.key": {
        name: "区域截图",
        desc: "唤起框选截屏（支持标注、OCR、翻译、贴图、录屏）",
        el: () => hotkeyX(["截屏搜索", "1"]),
    },
    "快捷键.选中搜索.key": {
        name: "选中搜索",
        el: () => hotkeyX(["选中搜索", "1"]),
    },
    "快捷键.剪贴板搜索.key": {
        name: "剪贴板搜索",
        el: () => hotkeyX(["剪贴板搜索", "1"]),
    },
    "快捷键.快速截屏.key": {
        name: "全屏快速截屏",
        desc: "跳过框选，直接截取整个屏幕到剪贴板或指定文件夹",
        el: () => hotkeyX(["快速截屏", "1"]),
    },
    "快捷键.连拍.key": {
        name: "连拍",
        el: () => hotkeyX(["连拍", "1"]),
    },
    "快捷键.结束广截屏.key": {
        name: "结束广截屏",
        el: () => hotkeyX(["结束广截屏", "1"]),
    },
    "快捷键.剪贴板贴图.key": {
        name: "剪贴板贴图",
        el: () => hotkeyX(["剪贴板贴图", "1"]),
    },
    "快捷键.主页面.key": {
        name: "主页面",
        el: () => hotkeyX(["主页面", "1"]),
    },
    "全局工具快捷键.ocr": {
        name: getToolsN("ocr"),
        el: () => hotkeyX(["ocr", "2"], "ocr"),
    },
    "全局工具快捷键.search": {
        name: getToolsN("search"),
        el: () => hotkeyX(["search", "2"], "search"),
    },
    "全局工具快捷键.QR": {
        name: getToolsN("QR"),
        el: () => hotkeyX(["QR", "2"], "scan"),
    },
    "全局工具快捷键.open": {
        name: getToolsN("open"),
        el: () => hotkeyX(["open", "2"], "open"),
    },
    "全局工具快捷键.ding": {
        name: getToolsN("ding"),
        el: () => hotkeyX(["ding", "2"], "ding"),
    },
    "全局工具快捷键.dingLive": {
        name: getToolsN("dingLive"),
        el: () => hotkeyX(["dingLive", "2"], "live_ding"),
    },
    "全局工具快捷键.record": {
        name: getToolsN("record"),
        el: () => hotkeyX(["record", "2"], "record"),
    },
    "全局工具快捷键.long": {
        name: getToolsN("long"),
        el: () => hotkeyX(["long", "2"], "long_clip"),
    },
    "全局工具快捷键.copy": {
        name: getToolsN("copy"),
        el: () => hotkeyX(["copy", "2"], "copy"),
    },
    "全局工具快捷键.save": {
        name: getToolsN("save"),
        el: () => hotkeyX(["save", "2"], "save"),
    },
    "全局工具快捷键.translate": {
        name: getToolsN("translate"),
        el: () => hotkeyX(["translate", "2"], "translate"),
    },
    "全局工具快捷键.editor": {
        name: getToolsN("editor"),
        el: () => hotkeyX(["editor", "2"], "super_edit"),
    },
    "工具快捷键.close": {
        name: getToolsN("close"),
        el: () => hotkeyP("close"),
    },
    "工具快捷键.ocr": {
        name: getToolsN("ocr"),
        el: () => hotkeyP("ocr"),
    },
    "工具快捷键.search": {
        name: getToolsN("search"),
        el: () => hotkeyP("search"),
    },
    "工具快捷键.QR": {
        name: getToolsN("QR"),
        el: () => hotkeyP("scan"),
    },
    "工具快捷键.open": {
        name: getToolsN("open"),
        el: () => hotkeyP("open"),
    },
    "工具快捷键.ding": {
        name: getToolsN("ding"),
        el: () => hotkeyP("ding"),
    },
    "工具快捷键.dingLive": {
        name: getToolsN("dingLive"),
        el: () => hotkeyP("live_ding"),
    },
    "工具快捷键.record": {
        name: getToolsN("record"),
        el: () => hotkeyP("record"),
    },
    "工具快捷键.long": {
        name: getToolsN("long"),
        el: () => hotkeyP("long_clip"),
    },
    "工具快捷键.copy": {
        name: getToolsN("copy"),
        el: () => hotkeyP("copy"),
    },
    "工具快捷键.save": {
        name: getToolsN("save"),
        el: () => hotkeyP("save"),
    },
    "工具快捷键.translate": {
        name: getToolsN("translate"),
        el: () => hotkeyP("translate"),
    },
    "工具快捷键.editor": {
        name: getToolsN("editor"),
        el: () => hotkeyP("super_edit"),
    },
    "截屏编辑快捷键.more.键": {
        name: "更多",
        el: () => hotkeyP("more"),
    },
    "截屏编辑快捷键.select.副.rect": {
        name: "矩形选择",
        el: () => hotkeyP("rect_select"),
    },
    "截屏编辑快捷键.select.副.free": {
        name: "自由选择",
        el: () => hotkeyP("free_select"),
    },
    "截屏编辑快捷键.select.副.draw": {
        name: "绘制",
        el: () => hotkeyP("draw_select"),
    },
    "截屏编辑快捷键.draw.副.free": {
        name: "画笔",
        el: () => hotkeyP("draw"),
    },
    "截屏编辑快捷键.draw.副.eraser": {
        name: "橡皮",
        el: () => hotkeyP("eraser"),
    },
    "截屏编辑快捷键.draw.副.spray": {
        name: "喷刷",
        el: () => hotkeyP("spray"),
    },
    "截屏编辑快捷键.shape.副.line": {
        name: "线条",
        el: () => hotkeyP("line"),
    },
    "截屏编辑快捷键.shape.副.circle": {
        name: "圆",
        el: () => hotkeyP("circle"),
    },
    "截屏编辑快捷键.shape.副.rect": {
        name: "矩形",
        el: () => hotkeyP("rect"),
    },
    "截屏编辑快捷键.shape.副.frame": {
        name: "框",
        el: () => hotkeyP("frame"),
    },
    "截屏编辑快捷键.shape.副.polyline": {
        name: "折线",
        el: () => hotkeyP("polyline"),
    },
    "截屏编辑快捷键.shape.副.polygon": {
        name: "多边形",
        el: () => hotkeyP("polygon"),
    },
    "截屏编辑快捷键.shape.副.text": {
        name: "文字",
        el: () => hotkeyP("text"),
    },
    "截屏编辑快捷键.shape.副.number": {
        name: "序号",
        el: () => hotkeyP("number"),
    },
    "截屏编辑快捷键.shape.副.arrow": {
        name: "箭头",
        el: () => hotkeyP("arrow"),
    },
    "截屏编辑快捷键.shape.副.mask": {
        name: "遮罩",
        el: () => hotkeyP("mask"),
    },
    "截屏编辑快捷键.filter.副.pixelate": {
        name: "马赛克",
        el: () => hotkeyP("pixelate"),
    },
    "截屏编辑快捷键.filter.副.blur": {
        name: "模糊",
        el: () => hotkeyP("blur"),
    },
    "截屏编辑快捷键.filter.副.brightness": {
        name: "亮度",
        el: () => hotkeyP("brightness"),
    },
    "截屏编辑快捷键.filter.副.contrast": {
        name: "对比度",
        el: () => hotkeyP("contrast"),
    },
    "截屏编辑快捷键.filter.副.saturation": {
        name: "饱和度",
        el: () => hotkeyP("saturation"),
    },
    "截屏编辑快捷键.filter.副.hue": {
        name: "色调",
        el: () => hotkeyP("hue"),
    },
    "截屏编辑快捷键.filter.副.gamma": {
        name: "伽马",
        el: () => hotkeyP(),
    },
    "截屏编辑快捷键.filter.副.noise": {
        name: "噪点",
        el: () => hotkeyP(),
    },
    "截屏编辑快捷键.filter.副.invert": {
        name: "负片",
        el: () => hotkeyP(),
    },
    "截屏编辑快捷键.filter.副.sepia": {
        name: "棕褐色",
        el: () => hotkeyP(),
    },
    "截屏编辑快捷键.filter.副.bw": {
        name: "黑白",
        el: () => hotkeyP(),
    },
    "截屏编辑快捷键.filter.副.brownie": {
        name: "布朗尼",
        el: () => hotkeyP(),
    },
    "截屏编辑快捷键.filter.副.vintage": {
        name: "老式",
        el: () => hotkeyP(),
    },
    "截屏编辑快捷键.filter.副.koda": {
        name: "柯达彩色胶片",
        el: () => hotkeyP(),
    },
    "截屏编辑快捷键.filter.副.techni": {
        name: "特艺色彩",
        el: () => hotkeyP(),
    },
    "截屏编辑快捷键.filter.副.polaroid": {
        name: "宝丽来",
        el: () => hotkeyP(),
    },
    "截屏编辑快捷键.filter.副.gray_average": {
        name: "平均灰度",
        el: () => hotkeyP(),
    },
    "截屏编辑快捷键.filter.副.gray_lightness": {
        name: "亮度",
        el: () => hotkeyP(),
    },
    "截屏编辑快捷键.filter.副.gray_luminosity": {
        name: "亮度",
        el: () => hotkeyP(),
    },
    "大小栏快捷键.左上x": {
        name: "左上x",
        el: () => hotkeyP(),
    },
    "大小栏快捷键.左上y": {
        name: "左上y",
        el: () => hotkeyP(),
    },
    "大小栏快捷键.右下x": {
        name: "右下x",
        el: () => hotkeyP(),
    },
    "大小栏快捷键.右下y": {
        name: "右下y",
        el: () => hotkeyP(),
    },
    "大小栏快捷键.宽": {
        name: "宽",
        el: () => hotkeyP(),
    },
    "大小栏快捷键.高": {
        name: "高",
        el: () => hotkeyP(),
    },
    "其他快捷键.复制颜色": {
        name: "复制颜色",
        el: () => hotkeyP(),
    },
    "其他快捷键.隐藏或显示栏": {
        name: "显示/隐藏工具栏、绘制栏",
        el: () => hotkeyP(),
    },
    "主页面快捷键.搜索": {
        name: "搜索",
        el: () => hotkeyP("search"),
    },
    "主页面快捷键.翻译": {
        name: "翻译",
        el: () => hotkeyP("translate"),
    },
    "主页面快捷键.打开链接": {
        name: "打开链接",
        el: () => hotkeyP("link"),
    },
    "主页面快捷键.删除换行": {
        name: "删除换行",
        el: () => hotkeyP("delete_enter"),
    },
    "主页面快捷键.图片区": {
        name: "图片区",
        el: () => hotkeyP("img"),
    },
    "主页面快捷键.关闭": {
        name: "关闭",
        el: () => hotkeyP("close"),
    },
    启动提示: {
        name: "启动提示",
        desc: "将通过系统通知提示启动",
        el: () => xSwitch(),
    },
    托盘: {
        name: "托盘",
        el: (v) => {
            const blackLogo = () =>
                image(logoBlack, noI18n("logo")).attr({ width: 32 });
            const whiteLogo = () =>
                image(logoWhite, noI18n("logo")).attr({ width: 32 });
            return xSelect<typeof v>(
                [
                    {
                        value: "彩色",
                        name: view().add([
                            image(logo, noI18n("logo")).attr({ width: 32 }),
                            "默认",
                        ]),
                    },
                    {
                        value: "黑",
                        name: view().add([blackLogo(), "黑"]),
                    },
                    {
                        value: "白",
                        name: view().add([whiteLogo(), "白"]),
                    },
                    {
                        value: "跟随系统",
                        name: view().add([
                            isDarkMode() ? blackLogo() : whiteLogo(),
                            "跟随系统",
                        ]),
                    },
                    {
                        value: "跟随系统反",
                        name: view().add([
                            isDarkMode() ? whiteLogo() : blackLogo(),
                            "反向跟随系统",
                        ]),
                    },
                    {
                        value: "无",
                        name: "无",
                    },
                ],
                "托盘",
            );
        },
    },
    "语言.语言": {
        name: "语言",
        el: () => {
            let lans: string[] = getLans();
            const systemLan = renderSendSync("systemLan", []);
            // 提前系统语言
            lans = [systemLan].concat(lans.filter((v) => v !== systemLan));
            const el = xGroup("y");
            const list = xSelect(
                lans.map((i) => ({
                    value: i,
                    name: noI18n(getLanName(i) ?? i),
                })),
                "语言",
            ).on("input", () => {
                lan(list.gv);
                el.el.dispatchEvent(new CustomEvent("input"));
            });
            return el
                .add([list])
                .bindGet(() => list.gv)
                .bindSet((v) => list.sv(v));
        },
    },
    "主搜索功能.自动搜索排除": {
        name: "自动搜索排除",
        desc: "若选中的文字符合文本框的规则，将使用截屏搜索而不是选择搜索",
        el: (_v) =>
            textarea()
                .class(blockSetting)
                .bindGet((el) => el.value.split("\n").filter((i) => i !== ""))
                .bindSet((v: typeof _v, el) => {
                    el.value = (Array.isArray(v) ? v : []).join("\n");
                }),
    },
    "主搜索功能.剪贴板选区搜索": {
        name: "剪贴板选区搜索",
        desc: "使用选区内容",
        el: () => xSwitch(),
    },
    "主搜索功能.截屏搜索延迟": {
        name: "拖盘截屏延迟",
        desc: "有些系统或桌面拖盘消失需要时间，可能会截进去，延迟用来避免这样的情况",
        el: () => xNumber("ms", { min: 0, step: 100 }),
    },
    "全局.主题": {
        name: "主题色",
        el: () => {
            function change() {
                el.el.dispatchEvent(new CustomEvent("input"));
            }
            const themeSelect = xGroup().add(
                themes.map((i) =>
                    button()
                        .style({
                            width: "var(--base-size2)",
                            height: "var(--base-size2)",
                            backgroundColor: `light-dark(${i.light.emphasis}, ${i.dark.emphasis})`,
                        })
                        .on("click", () => {
                            el.sv(i);
                            change();
                        }),
                ),
            );
            const emL = xColor();
            const emD = xColor();
            const brL = xColor();
            const brD = xColor();
            const bL = xColor();
            const bD = xColor();
            const fL = xColor();
            const fD = xColor();
            const fEL = xColor();
            const fED = xColor();
            const el = xGroup("y")
                .class(blockSetting)
                .add([
                    xGroup("y").add([
                        view().add(["强调色", xGroup().add([emL, emD])]),
                        view().add(["透明背景", xGroup().add([brL, brD])]),
                        view().add(["普通背景", xGroup().add([bL, bD])]),
                        view().add(["文字和图标颜色", xGroup().add([fL, fD])]),
                        view().add([
                            "强调色中的内容颜色",
                            xGroup().add([fEL, fED]),
                        ]),
                    ]),
                    themeSelect,
                ])
                .bindGet(() => {
                    const x = {
                        light: {
                            emphasis: emL.gv,
                            barbg: brL.gv,
                            bg: bL.gv,
                            fontColor: fL.gv,
                            fontInEmphasis: fEL.gv,
                            iconColor: "",
                        },
                        dark: {
                            emphasis: emD.gv,
                            barbg: brD.gv,
                            bg: bD.gv,
                            fontColor: fD.gv,
                            fontInEmphasis: fED.gv,
                            iconColor: "",
                        },
                    } satisfies Theme;
                    x.light.iconColor = getIconColor(x.light.fontColor);
                    x.dark.iconColor = getIconColor(x.dark.fontColor);
                    return x;
                })
                .bindSet((v: Theme2) => {
                    emL.sv(v.light.emphasis);
                    emD.sv(v.dark.emphasis);
                    brL.sv(v.light.barbg);
                    brD.sv(v.dark.barbg);
                    bL.sv(v.light.bg);
                    bD.sv(v.dark.bg);
                    fL.sv(v.light.fontColor);
                    fD.sv(v.dark.fontColor);
                    fEL.sv(v.light.fontInEmphasis);
                    fED.sv(v.dark.fontInEmphasis);
                });

            for (const i of [emL, emD, brL, brD, bL, bD, fL, fD, fEL, fED]) {
                i.on("input", () => change());
            }

            return el;
        },
    },
    "全局.模糊": {
        name: "模糊",
        el: () => xNumber("px", { min: 0, max: 50 }),
    },
    "全局.不透明度": {
        name: "不透明度",
        el: () => xNumber("", { min: 0, max: 1, step: 0.05 }),
    },
    "全局.深色模式": {
        name: "深色模式",
        el: (v) =>
            xSelect<typeof v>(
                [
                    { value: "system", name: "跟随系统" },
                    { value: "light", name: "浅色" },
                    { value: "dark", name: "深色" },
                ],
                "深色模式",
            ),
    },
    "全局.缩放": {
        name: "全局缩放",
        el: () => xNumber("", { min: 0.1, max: 3, step: 0.05 }),
    },
    "字体.主要字体": {
        name: "主要字体",
        desc: "适用于大部分文字字体",
        el: () => xFont(),
    },
    "字体.等宽字体": {
        name: "等宽字体",
        desc: "适用于数字、颜色代码等字体",
        el: () => xFont(),
    },
    "代理.mode": {
        name: "代理",
        el: (v) =>
            // @ts-ignore
            xSelect<typeof v>(
                [
                    { value: "system", name: "系统代理" },
                    { value: "fixed_servers", name: "固定服务器" },
                    { value: "pac_script", name: "PAC脚本" },
                    { value: "auto_detect", name: "自动检测" },
                    { value: "direct", name: "无代理" },
                ],
                "代理",
            ),
    },
    "代理.pacScript": {
        name: "PAC URL",
        el: () => input(), // todo 跟随上面设置
    },
    "代理.proxyRules": {
        name: "规则",
        el: () => {
            const els = {
                http: xGroup("y").add([noI18n("HTTP"), input()]),
                https: xGroup("y").add([noI18n("HTTPS"), input()]),
                ftp: xGroup("y").add([noI18n("FTP"), input()]),
                socks: xGroup("y").add([noI18n("SOCKS"), input()]),
            } as const;

            const el = xGroup("y")
                .class(blockSetting)
                .add(Object.values(els))
                .bindGet(() => {
                    return Object.entries(els)
                        .flatMap(([k, el]) => (el.gv ? `${k}=${el.gv}` : []))
                        .join(";");
                })
                .bindSet((v: string) => {
                    for (const rule of v.split(";")) {
                        for (const [x, el] of Object.entries(els)) {
                            if (rule.includes(`${x}=`)) {
                                el.sv(rule.replace(`${x}=`, ""));
                            }
                        }
                    }
                });
            for (const e of Object.values(els)) {
                e.on("input", () =>
                    el.el.dispatchEvent(new CustomEvent("input")),
                );
            }
            return el;
        },
    },
    "代理.proxyBypassRules": {
        name: "排除规则",
        el: () => input(),
    },
    "网络.github镜像.启用": {
        name: "GitHub镜像",
        desc: "加速Github有关网络访问",
        el: () => xSwitch(),
    },
    "网络.github镜像.base": {
        name: "基本",
        desc: "软件资源下载",
        el: () =>
            selectUrl(
                githubMirrorList.base.map((i) => ({
                    name: new URL(i).hostname,
                    url: i,
                })),
                "https://github.com/",
            ),
    },
    "网络.github镜像.api": {
        name: "api",
        desc: "检查更新",
        el: () =>
            selectUrl(
                githubMirrorList.api.map((i) => ({
                    name: new URL(i).hostname,
                    url: i,
                })),
                "https://api.github.com/",
            ),
    },
    硬件加速: {
        name: "硬件加速",
        el: () => xSwitch(),
    },
    渲染模式: {
        name: "渲染模式 / 硬件加速",
        desc: "双显卡笔记本捕获 2K/4K 外接屏若出现核显与独显切换闪烁，建议固定为 D3D11 或集显/独显模式以消除首帧延迟",
        el: () =>
            xSelect(
                [
                    {
                        value: "d3d11",
                        name: "固定 D3D11 渲染（推荐，消除切换闪烁）",
                    },
                    {
                        value: "low_power",
                        name: "固定集显优先（核显直连防闪）",
                    },
                    {
                        value: "high_performance",
                        name: "固定独显优先（2K/4K 外接屏高性能）",
                    },
                    { value: "auto", name: "系统自动调度" },
                    { value: "software", name: "软件渲染（禁用 GPU 加速）" },
                ],
                "渲染模式 / 硬件加速",
            ),
    },
    "额外截屏器.命令": {
        name: "截屏命令",
        el: () => input(),
    },
    "额外截屏器.位置": {
        name: "截屏保存位置",
        el: () => xPath(false),
    },
    使用XDGDesktopPortal: {
        name: "使用 XDG Desktop Portal",
        desc: "在 Linux 上使用 XDG Desktop Portal 进行截屏，适用于 Wayland 等环境，但是在多屏分数缩放可能存在模糊",
        el: () => xSwitch(),
    },
    自定义屏幕属性: {
        name: "自定义屏幕属性",
        el: (v) =>
            sortList<(typeof v)[0]>(
                (v) => String(v.id),
                (_item, dialog) => {
                    const { promise, resolve } =
                        Promise.withResolvers<typeof _item>();
                    const item = _item || { id: Number.NaN, scaleFactor: 1 };
                    const screens = renderSendSync("getScreens", []);
                    const screenSelect = select(
                        screens.map((i) => ({
                            name: i.label || String(i.id),
                            value: String(i.id),
                        })),
                    ).sv(String(item.id));
                    const scaleFactor = xNumber("", { min: 0.1 }).sv(
                        item.scaleFactor,
                    );

                    dialogB(
                        dialog,
                        [screenSelect, view().add(["缩放比例", scaleFactor])],
                        () => resolve(null),
                        () =>
                            resolve({
                                id: Number(screenSelect.gv),
                                scaleFactor: scaleFactor.gv,
                            }),
                    );
                    return promise;
                },
            ),
    },
    保留截屏窗口: {
        name: "保留截屏窗口",
        desc: "内存占用多，截屏快；反之内存占用少，但截屏慢",
        el: () => xSwitch(),
    },
    "更新.频率": {
        name: "检查更新频率",
        el: (v) =>
            xSelect<typeof v>(
                [
                    { value: "manual", name: "手动检查" },
                    { value: "start", name: "启动时检查" },
                ],
                "检查更新频率",
            ),
    },
    "更新.模式": {
        name: "更新模式",
        desc: "适用于启动时检查",
        el: (v) =>
            xSelect<typeof v>(
                [
                    { value: "大版本", name: "大版本" },
                    { value: "小版本", name: "小版本" },
                    { value: "dev", name: "开发版" },
                ],
                "更新模式",
            ),
    },
    "更新.忽略版本": {
        name: "忽略版本",
        desc: "忽略版本号以跳过更新",
        el: () => input(),
    },
    dev: {
        name: "开发者模式",
        el: () => xSwitch(),
    },
};

const xs: Record<
    JustElmentK,
    { name: string; desc?: string; el: () => ElType<HTMLElement> }
> = {
    _autostart: {
        name: "开机自启动",
        el: () =>
            xSwitch()
                .on("input", (_e, el) => {
                    renderSendSync("setAutoStart", [el.gv]);
                    el.sv(Boolean(renderSendSync("getAutoStart", [])));
                })
                .sv(Boolean(renderSendSync("getAutoStart", []))),
    },
    _qsq: {
        name: "取色器预览",
        el: () => {
            const colorSize = getSet("取色器.大小");
            const iSize = getSet("取色器.像素大小");
            const el = view("x", "wrap")
                .add(
                    Array.from({ length: colorSize ** 2 }).map(() => {
                        const l = Math.random() * 40 + 50;
                        return view().style({
                            backgroundColor: `hsl(0,0%,${l}%)`,
                            width: `${iSize}px`,
                            height: `${iSize}px`,
                        });
                    }),
                )
                .style({
                    width: `${iSize * colorSize}px`,
                    height: `${iSize * colorSize}px`,
                });
            return view().class(blockSetting).add(el);
        },
    },
    _inpaint: {
        name: "魔法橡皮模型",
        desc: "高级图片编辑中魔法橡皮使用的模型",
        el: () => inpaintEl(),
    },
    _theme: {
        name: "样式预览",
        el: () =>
            view()
                .class(blockSetting)
                .add(
                    view("x")
                        .style({
                            boxShadow: "var(--shadow)",
                            width: "max-content",
                            borderRadius: "var(--border-radius)",
                            overflow: "hidden",
                        })
                        .add([
                            view()
                                .style({
                                    height: "80px",
                                    backgroundColor: cssColor.bg,
                                })
                                .add([
                                    view().style({
                                        width: "20px",
                                        height: "20px",
                                        backgroundColor:
                                            "var(--emphasis-color)",
                                    }),
                                    view()
                                        .class("pun-no-icon-box")
                                        .add(iconEl("search"))
                                        .style({ background: "transparent" }),
                                    txt("测试文字"),
                                    txt("42", true).class(Class.mono),
                                ]),
                            view()
                                .add([
                                    image(testPhoto, "").style({
                                        width: "80px",
                                    }),
                                    view().class(Class.glassBar).style({
                                        width: "80px",
                                        height: "80px",
                                        position: "absolute",
                                        top: 0,
                                    }),
                                ])
                                .style({ position: "relative" }),
                        ]),
                ),
    },
    _filename: {
        name: "文件名预览",
        el: () => {
            const saveTime = new Date();
            return txt(
                `${getSet("保存名称.前缀")}${time_format(getSet("保存名称.时间"), saveTime)}${getSet("保存名称.后缀")}`,
                true,
            ).class(Class.mono);
        },
    },
    _clear_history: {
        name: "清空所有文字记录",
        el: () =>
            button("清空").on("click", async () => {
                const c = await confirm(
                    "这将清除所有的历史记录\n且不能复原\n确定清除？",
                );
                const configPath = renderSendSync("userDataPath", []);
                if (c)
                    fs.writeFileSync(
                        path.join(configPath, "history.json"),
                        JSON.stringify({ 历史记录: {} }, null, 2),
                    );
            }),
    },
    _clear_browswer: {
        name: "清除数据",
        el: () =>
            xGroup("x").add([
                button("Cookie 等存储数据").on("click", () => {
                    renderSend("clearStorage", []);
                }),
                button("缓存").on("click", () => {
                    renderSend("clearCache", []);
                }),
            ]),
    },
    _setting_file: {
        name: "设置源文件",
        desc: "直接编辑设置源文件，更多自定义设置",
        el: () =>
            button("打开设置源文件").on("click", () => {
                shell.openPath(
                    path.join(
                        renderSendSync("userDataPath", []),
                        "config.json",
                    ),
                );
            }),
    },
    _config_backup: {
        name: "配置备份与还原",
        desc: "将全部 PunPun 设置导出为 JSON 文件备份，或从已有备份一键恢复",
        el: () =>
            xGroup("x").add([
                button("导出配置备份").on("click", () => {
                    void exportConfigBackup();
                }),
                button("导入配置还原").on("click", () => {
                    void importConfigBackup();
                }),
            ]),
    },
    _default_setting: {
        name: "恢复默认设置",
        el: () =>
            xGroup().add([
                button("恢复").on("click", () => {
                    const defaultSetting = getDefaultSetting();
                    for (const [x] of Object.entries(s)) {
                        setSet(
                            x as SettingPath,
                            getFromStore(defaultSetting, x as SettingPath),
                        );
                    }
                    showToast(t("已恢复默认设置"), "success");
                }),
                button("显示更改的设置").on("click", () => {
                    const defaultSetting = getDefaultSetting();
                    const ss = Object.entries(s).filter(
                        ([x]) =>
                            !isSettingItemSame(
                                getSet(x as SettingPath),
                                getFromStore(defaultSetting, x as SettingPath),
                            ),
                    );
                    renderSettingList(ss.map((i) => i[0]));
                }),
            ]),
    },
    _location: {
        name: "位置信息",
        el: () => {
            const configPath = renderSendSync("userDataPath", []);
            const runPath = renderSendSync("runPath", []);
            const portablePath = path.join(runPath, "portable");

            const portableConfigBtn = button("改为便携版");
            const pathInfo = view()
                .class(blockSetting)
                .add([
                    view().add([
                        "配置目录：",
                        "",
                        pathEl(configPath),
                        fs.existsSync(portablePath)
                            ? "便携版"
                            : portableConfigBtn,
                    ]),
                    view().add([
                        "文字记录：",
                        " ",
                        pathEl(path.join(configPath, "history.json")),
                    ]),
                    view().add([
                        "临时目录：",
                        " ",
                        pathEl(path.join(os.tmpdir(), "eSearch")),
                    ]),
                    view().add(["运行目录：", " ", pathEl(runPath)]),
                ]);
            portableConfigBtn.on("click", async () => {
                const c = await confirm("将转为便携版，并迁移数据，重启软件");
                if (!c) return;
                console.log(portablePath);
                try {
                    fs.mkdirSync(portablePath, { recursive: true });
                    renderSendSync("move_user_data", [portablePath]);
                    renderSend("reload", []);
                } catch (error) {
                    // @ts-ignore
                    if (error.code !== "EEXIST") {
                        throw error;
                    }
                    // @ts-ignore
                    alert(`${t("错误")}\n${error.toString()}`);
                }
            });
            return pathInfo;
        },
    },
    _logs: {
        name: "获取日志",
        el: () => {
            const el = xGroup("y").class(blockSetting);
            const b = button("点击获取").on("click", () => {
                const data = renderSendSync("getLogs", []);
                v.sv(JSON.stringify(data, null, 2));
            });
            const v = textarea("暂无日志，点击按钮获取").attr({
                readOnly: true,
            });
            el.add([b, v]);
            return el;
        },
    },
    _version: {
        name: "版本信息",
        el: () => {
            const versionL = ["electron", "node", "chrome", "v8"];
            const moreVersion = view()
                .class(blockSetting)
                .class(Class.mono)
                .add([
                    p(
                        `${t("本机系统内核：")} ${os.type()} ${os.release()}`,
                        true,
                    ),
                    ...versionL.map((i) =>
                        p(`${i}: ${process.versions[i]}`, true),
                    ),
                ]);
            return moreVersion;
        },
    },
    _exit: {
        name: "退出应用",
        el: () => button("退出").on("click", () => renderSend("exit", [])),
    },
};

// todo log没创建的key

const main: {
    pageName: string;
    icon?: IconType;
    settings?: KeyPath[];
    desc?: string;
    items?: { title: string; desc?: string; settings: KeyPath[] }[];
    isMemo?: boolean;
    isClipHistory?: boolean;
    isStyle?: boolean;
    isHotkey?: boolean;
}[] = [
    {
        pageName: "常用",
        icon: "star",
        desc: "快速触发截屏、贴图与常用核心设置",
        isMemo: true,
    },
    {
        pageName: "截图历史",
        icon: "img",
        desc: "自动保存每一次复制、保存、贴图、快截与识别的真实截图，随时一键复用",
        settings: ["截图历史.开启", "截图历史.最大数量"],
        isClipHistory: true,
    },
    {
        pageName: "截屏",
        icon: "rect_select",
        items: [
            {
                title: "工具栏",
                settings: [
                    "工具栏跟随",
                    "工具栏.按钮大小",
                    "工具栏.按钮图标比例",
                    "工具栏.功能",
                    "工具栏.初始位置",
                    "工具栏.稍后出现",
                ],
            },
            {
                title: "编辑栏",
                settings: ["图像编辑.编辑栏.功能"],
            },
            { title: "鼠标跟随栏", settings: ["鼠标跟随栏.显示"] },
            {
                title: "取色器",
                settings: [
                    "取色器.显示",
                    "取色器.大小",
                    "取色器.像素大小",
                    "_qsq",
                    "取色器.默认格式",
                ],
            },
            {
                title: "框选",
                settings: [
                    "框选.颜色.边框",
                    "框选.动画",
                    "框选.颜色.遮罩",
                    "显示四角坐标",
                    "框选后默认操作",
                    "框选.识别窗口",
                    "框选.识别窗口元素",
                    "框选.自动框选.图像识别",
                    "框选.自动框选.最小阈值",
                    "框选.自动框选.最大阈值",
                    "框选.记忆.开启",
                    "框选.参考线.选区",
                    "框选.颜色.选区参考线",
                ],
            },
            {
                title: "光标",
                settings: ["框选.参考线.光标", "框选.颜色.光标参考线"],
            },
            {
                title: "快速截屏",
                settings: ["快速截屏.模式", "快速截屏.路径"],
            },
            { title: "连拍", settings: ["连拍.数", "连拍.间隔"] },
            {
                title: "广截屏",
                settings: ["广截屏.模式", "广截屏.显示模式", "广截屏.t"],
            },
            {
                title: "鼠标快捷键",
                settings: ["鼠标快捷键.右键", "鼠标快捷键.双击"],
            },
            {
                title: "多屏与渲染性能",
                settings: ["渲染模式"],
            },
        ],
    },
    {
        pageName: "图像编辑",
        icon: "draw",
        items: [
            {
                title: "复制偏移",
                desc: "复制完一个元素后，为了分辨，可以让其偏移",
                settings: ["图像编辑.复制偏移.x", "图像编辑.复制偏移.y"],
            },
        ],
    },
    {
        pageName: "文字识别（OCR）",
        icon: "ocr",
        settings: [
            "OCR.类型",
            "OCR.离线切换",
            "主页面.自动复制OCR",
            "主页面.复制OCR后提示",
        ],
        items: [
            {
                title: "离线OCR",
                settings: [
                    "离线OCR",
                    "OCR.全局det路径",
                    "OCR.识别段落",
                    "OCR.整体方向识别",
                ],
            },
            {
                title: "百度OCR",
                settings: [
                    "在线OCR.baidu.url",
                    "在线OCR.baidu.id",
                    "在线OCR.baidu.secret",
                ],
            },
            {
                title: "有道OCR",
                settings: ["在线OCR.youdao.id", "在线OCR.youdao.secret"],
            },
        ],
    },
    {
        pageName: "人工智能",
        icon: "ai_check",
        desc: "配置OCR、录屏背景移除等人工智能",
        settings: ["AI.运行后端", "AI.在线模型"],
        items: [{ title: "魔法橡皮模型", settings: ["_inpaint"] }],
    },
    {
        pageName: "录屏",
        icon: "record",
        desc: "分为普通录屏和超级录屏，普通录屏固定位置和大小录制，超级录屏适合录制操作演示，提供自动运镜效果",
        items: [
            {
                title: "提示",
                settings: [
                    "录屏.提示.键盘.开启",
                    "录屏.提示.键盘.位置",
                    "录屏.提示.键盘.位置.offsetX",
                    "录屏.提示.键盘.位置.offsetY",
                    "录屏.提示.键盘.大小",
                    "录屏.提示.鼠标.开启",
                    "录屏.提示.光标.开启",
                    "录屏.提示.光标.样式",
                ],
            },
            {
                title: "摄像头",
                settings: [
                    "录屏.摄像头.开启",
                    "录屏.摄像头.镜像",
                    "录屏.摄像头.背景.模式",
                    "录屏.摄像头.背景.模糊",
                    "录屏.摄像头.背景.imgUrl",
                    "录屏.摄像头.背景.videoUrl",
                    "录屏.摄像头.背景.fit",
                ],
            },
            {
                title: "音频",
                settings: ["录屏.音频.启用系统内录"],
            },
            {
                title: "转换",
                settings: ["录屏.转换.码率", "录屏.转换.帧率"],
            },
            {
                title: "超级录屏",
                settings: [
                    "录屏.超级录屏.编码选择",
                    "录屏.超级录屏.关键帧间隔",
                    "录屏.超级录屏.导出后关闭",
                ],
            },
        ],
    },
    {
        pageName: "保存",
        icon: "save",
        settings: [
            "保存名称.前缀",
            "保存名称.时间",
            "保存名称.后缀",
            "_filename",
            "保存.保存并复制",
            "保存.复制为文件",
            "保存.快速保存",
            "保存.默认格式",
        ],
    },
    {
        pageName: "贴图",
        icon: "ding",
        settings: [
            "贴图.窗口.独立窗口",
            "贴图.窗口.双击",
            "贴图.窗口.变换",
            "贴图.窗口.提示",
            "贴图.动态.帧率",
            "贴图.动态.最大数量",
        ],
    },
    {
        pageName: "翻译",
        icon: "translate",
        settings: ["翻译.翻译器"],
        items: [
            {
                title: "本地模型",
                settings: ["翻译.Firefox本地模型"],
            },
            {
                title: "屏幕翻译",
                settings: [
                    "屏幕翻译.语言.from",
                    "屏幕翻译.语言.to",
                    "屏幕翻译.dTime",
                    "屏幕翻译.color.bg",
                    "屏幕翻译.color.text",
                ],
            },
            {
                title: "生词本",
                settings: ["翻译.收藏.文件", "翻译.收藏.fetch"],
            },
        ],
    },
    {
        pageName: "编辑器",
        icon: "text",
        items: [
            {
                title: "编辑器",
                settings: [
                    "字体.大小",
                    "编辑器.自动换行",
                    "编辑器.拼写检查",
                    "编辑器.行号",
                ],
            },
            {
                title: "历史记录",
                settings: [
                    "历史记录设置.保留历史记录",
                    "历史记录设置.自动清除历史记录",
                    "历史记录设置.d",
                    "时间格式",
                    "_clear_history",
                ],
            },
            {
                title: "界面",
                settings: ["主页面.显示图片区", "主页面.复用后聚焦"],
            },
        ],
    },
    {
        pageName: "搜索与浏览",
        icon: "search",
        items: [
            {
                title: "自动",
                settings: ["自动搜索", "自动打开链接", "自动搜索中文占比"],
            },
            {
                title: "引擎",
                settings: ["以图搜图.引擎", "引擎.搜索", "引擎.翻译"],
            },
            {
                title: "浏览",
                settings: [
                    "浏览器中打开",
                    "浏览器.标签页.自动关闭",
                    "浏览器.标签页.小",
                    "浏览器.标签页.灰度",
                    "_clear_browswer",
                ],
            },
        ],
    },
    {
        pageName: "快捷键",
        icon: "space",
        isHotkey: true,
        items: [
            {
                title: "全局功能",
                settings: [
                    "快捷键.自动识别.key",
                    "快捷键.截屏搜索.key",
                    "快捷键.选中搜索.key",
                    "快捷键.剪贴板搜索.key",
                    "快捷键.快速截屏.key",
                    "快捷键.连拍.key",
                    "快捷键.结束广截屏.key",
                    "快捷键.剪贴板贴图.key",
                    "快捷键.主页面.key",
                ],
            },
            {
                title: "截屏工具栏",
                settings: [
                    "工具快捷键.close",
                    "工具快捷键.ocr",
                    "工具快捷键.search",
                    "工具快捷键.QR",
                    "工具快捷键.open",
                    "工具快捷键.ding",
                    "工具快捷键.record",
                    "工具快捷键.long",
                    "工具快捷键.copy",
                    "工具快捷键.save",
                    "工具快捷键.translate",
                    "工具快捷键.editor",
                ],
            },
            {
                title: "截屏选择与控制",
                settings: [
                    "截屏编辑快捷键.select.副.rect",
                    "截屏编辑快捷键.select.副.free",
                    "截屏编辑快捷键.select.副.draw",
                ],
            },
            {
                title: "截屏编辑栏",
                settings: ["截屏编辑快捷键.more.键"],
            },
            {
                title: "截屏自由绘画",
                settings: [
                    "截屏编辑快捷键.draw.副.free",
                    "截屏编辑快捷键.draw.副.eraser",
                    "截屏编辑快捷键.draw.副.spray",
                ],
            },
            {
                title: "截屏形状和文字",
                settings: [
                    "截屏编辑快捷键.shape.副.line",
                    "截屏编辑快捷键.shape.副.circle",
                    "截屏编辑快捷键.shape.副.rect",
                    "截屏编辑快捷键.shape.副.frame",
                    "截屏编辑快捷键.shape.副.polyline",
                    "截屏编辑快捷键.shape.副.polygon",
                    "截屏编辑快捷键.shape.副.text",
                    "截屏编辑快捷键.shape.副.number",
                    "截屏编辑快捷键.shape.副.arrow",
                    "截屏编辑快捷键.shape.副.mask",
                ],
            },
            {
                title: "截屏滤镜",
                settings: [
                    "截屏编辑快捷键.filter.副.pixelate",
                    "截屏编辑快捷键.filter.副.blur",
                    "截屏编辑快捷键.filter.副.brightness",
                    "截屏编辑快捷键.filter.副.contrast",
                    "截屏编辑快捷键.filter.副.saturation",
                    "截屏编辑快捷键.filter.副.hue",
                    "截屏编辑快捷键.filter.副.gamma",
                    "截屏编辑快捷键.filter.副.noise",
                    "截屏编辑快捷键.filter.副.invert",
                    "截屏编辑快捷键.filter.副.sepia",
                    "截屏编辑快捷键.filter.副.bw",
                    "截屏编辑快捷键.filter.副.brownie",
                    "截屏编辑快捷键.filter.副.vintage",
                    "截屏编辑快捷键.filter.副.koda",
                    "截屏编辑快捷键.filter.副.techni",
                    "截屏编辑快捷键.filter.副.polaroid",
                    "截屏编辑快捷键.filter.副.gray_average",
                    "截屏编辑快捷键.filter.副.gray_lightness",
                    "截屏编辑快捷键.filter.副.gray_luminosity",
                ],
            },
            {
                title: "截屏大小栏",
                settings: [
                    "大小栏快捷键.左上x",
                    "大小栏快捷键.左上y",
                    "大小栏快捷键.右下x",
                    "大小栏快捷键.右下y",
                    "大小栏快捷键.宽",
                    "大小栏快捷键.高",
                ],
            },
            {
                title: "截屏其他",
                settings: ["其他快捷键.复制颜色", "其他快捷键.隐藏或显示栏"],
            },
            {
                title: "框选后默认操作",
                desc: "与工具栏快捷键不同，此快捷键全局生效",
                settings: [
                    "全局工具快捷键.ocr",
                    "全局工具快捷键.search",
                    "全局工具快捷键.QR",
                    "全局工具快捷键.open",
                    "全局工具快捷键.ding",
                    "全局工具快捷键.dingLive",
                    "全局工具快捷键.record",
                    "全局工具快捷键.long",
                    "全局工具快捷键.copy",
                    "全局工具快捷键.save",
                    "全局工具快捷键.translate",
                    "全局工具快捷键.editor",
                ],
            },
            {
                title: "主页面",
                settings: [
                    "主页面快捷键.搜索",
                    "主页面快捷键.翻译",
                    "主页面快捷键.打开链接",
                    "主页面快捷键.删除换行",
                    "主页面快捷键.图片区",
                    "主页面快捷键.关闭",
                ],
            },
        ],
    },
    {
        pageName: "全局",
        icon: "setting",
        items: [
            { title: "启动", settings: ["_autostart", "启动提示"] },
            { title: "语言", settings: ["语言.语言"] },
            { title: "托盘", settings: ["托盘"] },
            {
                title: "主搜索功能",
                settings: [
                    "主搜索功能.自动搜索排除",
                    "主搜索功能.剪贴板选区搜索",
                    "主搜索功能.截屏搜索延迟",
                ],
            },
            {
                title: "代理",
                settings: [
                    "代理.mode",
                    "代理.pacScript",
                    "代理.proxyRules",
                    "代理.proxyBypassRules",
                ],
            },
        ],
    },
    {
        pageName: "样式",
        icon: "shapes",
        isStyle: true,
        settings: ["全局.缩放", "_theme"],
        items: [
            {
                title: "颜色",
                settings: ["全局.主题", "全局.深色模式"],
            },
            {
                title: "毛玻璃效果",
                settings: ["全局.模糊", "全局.不透明度"],
            },
            {
                title: "字体",
                settings: ["字体.主要字体", "字体.等宽字体"],
            },
        ],
    },
    {
        pageName: "高级",
        icon: "more",
        items: [
            {
                title: "高级设置",
                settings: [
                    "_setting_file",
                    "_config_backup",
                    "_default_setting",
                    "硬件加速",
                ],
            },
            {
                title: "截屏",
                settings: ["使用XDGDesktopPortal"],
            },
            {
                title: "外部截屏器",
                settings: [
                    "额外截屏器.命令",
                    "额外截屏器.位置",
                    "自定义屏幕属性",
                ],
            },
            { title: "后台", settings: ["保留截屏窗口"] },
            {
                title: "GitHub镜像",
                settings: [
                    "网络.github镜像.启用",
                    "网络.github镜像.base",
                    "网络.github镜像.api",
                ],
            },
            {
                title: "检查更新",
                settings: ["更新.频率", "更新.模式", "更新.忽略版本"],
            },
            { title: "开发者模式", settings: ["dev"] },
            { title: "位置信息", settings: ["_location"] },
            { title: "获取日志", settings: ["_logs"] },
            { title: "版本信息", settings: ["_version"] },
            { title: "退出应用", settings: ["_exit"] },
        ],
    },
];

const sKeys = new Set([...Object.keys(s), ...Object.keys(xs)]);
const mKeys = new Set();

const getTitles = new Map<string, string[]>();
for (const p of main) {
    if (p.items)
        for (const i of p.items) {
            for (const s of i.settings) {
                getTitles.set(s, [p.pageName, i.title]);
                mKeys.add(s);
            }
        }
    if (p.settings)
        for (const s of p.settings) {
            getTitles.set(s, [p.pageName]);
            mKeys.add(s);
        }
}

console.log("s-m", sKeys.difference(mKeys), "m-s", mKeys.difference(sKeys));

const oldSettingMemo = getSettingMem();

const bind: { [k in KeyPath]?: KeyPath[] } = {
    离线OCR: ["OCR.类型"],
    "AI.在线模型": ["OCR.类型"],
    "翻译.翻译器": ["屏幕翻译.语言.from", "屏幕翻译.语言.to"],
    "录屏.提示.键盘.位置.offsetX": ["录屏.提示.键盘.位置"],
    "录屏.提示.键盘.位置.offsetY": ["录屏.提示.键盘.位置"],
    "录屏.提示.键盘.大小": ["录屏.提示.键盘.位置"],
    "保存名称.前缀": ["_filename"],
    "保存名称.时间": ["_filename"],
    "保存名称.后缀": ["_filename"],
    "取色器.大小": ["_qsq"],
    "取色器.像素大小": ["_qsq"],
};

const bindF: { [k in SettingPath]?: (v: GetValue<setting, k>) => void } = {
    "工具栏.按钮大小": (v) => setProperty("--bar-size", `${v}px`),
    "工具栏.按钮图标比例": (v) => setProperty("--bar-icon", String(v)),
    "全局.主题": (theme) => {
        setProperties({
            "--bar-bg0": theme.light.barbg,
            "--bg": theme.light.bg,
            "--emphasis-color": theme.light.emphasis,
            "--d-bar-bg0": theme.dark.barbg,
            "--d-bg": theme.dark.bg,
            "--d-emphasis-color": theme.dark.emphasis,
            "--font-color": theme.light.fontColor,
            "--d-font-color": theme.dark.fontColor,
            "--icon-color": theme.light.iconColor,
            "--d-icon-color": theme.dark.iconColor,
        });
    },
    "全局.深色模式": (v) => renderSend("theme", [v]),
    "全局.模糊": (v) => setProperty("--blur", `blur(${v}px)`),
    "全局.不透明度": (v) => setProperty("--alpha", String(v)),
    "字体.主要字体": (v) => setProperty("--main-font", v),
    "字体.等宽字体": (v) => setProperty("--monospace", v || monoFont.join(",")),
};

const bindF2: { f: (has: boolean) => void; keys: SettingPath[] }[] = [
    {
        f: (h) => {
            console.log("截屏更新");
            reloadScreenShot.clear();
            if (h)
                reloadScreenShot
                    .add(
                        button("重启截屏以生效")
                            .class("pun-btn-primary")
                            .style({ width: "100%" })
                            .on("click", () => {
                                renderSend("reloadMainFromSetting", []);
                                showToast(t("正在重启截屏窗口..."), "info");
                            }),
                    )
                    .style({ display: "" });
            else reloadScreenShot.style({ display: "none" });
        },
        keys: [
            "工具栏跟随",
            "工具栏",
            "图像编辑.编辑栏",
            "鼠标跟随栏",
            "取色器",
            "框选",
            "显示四角坐标",
            "框选后默认操作",
            "快速截屏",
            "工具快捷键",
            "截屏编辑快捷键",
            "大小栏快捷键",
            "其他快捷键",
            "全局",
            "字体",
            "额外截屏器",
            "使用XDGDesktopPortal",
            "广截屏",
            "离线OCR",
            "OCR.类型",
            "以图搜图.引擎",
            "鼠标快捷键",
        ],
    },
    {
        f: (h) => {
            console.log("应用重启");
            reloadEl.clear();
            if (h)
                reloadEl
                    .add(
                        button("重启软件以生效")
                            .class("pun-btn-primary")
                            .style({ width: "100%" })
                            .on("click", () => {
                                renderSend("reload", []);
                            }),
                    )
                    .style({ display: "" });
            else reloadEl.style({ display: "none" });
        },
        keys: [
            "语言",
            "托盘",
            "保留截屏窗口",
            "dev",
            "硬件加速",
            "渲染模式",
            "额外截屏器",
            "更新.频率",
        ],
    },
];

function getSettingMem() {
    const xs: SettingPath[] = [
        "OCR.类型",
        "离线OCR",
        "翻译.翻译器",
        "AI.在线模型",
        "快捷键.截屏搜索.key",
        "语言.语言",
    ];
    const memo = safeJSONParse<SettingPath[]>(
        localStorage.getItem(settingMemKey),
        xs,
    );
    const validMemo = memo.filter((k) => sKeys.has(k));
    if (validMemo.length !== memo.length)
        localStorage.setItem(settingMemKey, JSON.stringify(validMemo));
    return validMemo;
}

function getFromStore<t extends SettingPath>(
    store: setting,
    k: t,
): GetValue<setting, t> {
    return xget(store as unknown as Record<string, unknown>, k);
}

function getSet<t extends SettingPath>(k: t): GetValue<setting, t> {
    return getFromStore(nowStore, k);
}

function setSet<t extends SettingPath>(k: t, v: GetValue<setting, t>) {
    const old = getSet(k);
    if (old === v) return;
    const initV = getFromStore(oldStore, k);
    const isSame = isSettingItemSame(initV, v);
    nowStoreK.delete(k);
    if (!isSame) {
        nowStoreK.add(k);
    }

    const nSettingMemo = [
        ...Array.from(nowStoreK).toReversed(),
        ...oldSettingMemo.filter((i) => !nowStoreK.has(i)),
    ].slice(0, 24);
    localStorage.setItem(settingMemKey, JSON.stringify(nSettingMemo));

    historyEl.clear();
    if (nowStoreK.size > 0) {
        historyEl.add([
            button("更改的设置").on("click", () => {
                renderSettingList(Array.from(nowStoreK));
            }),
            button("放弃本次修改").on("click", () => {
                for (const x of Array.from(nowStoreK)) {
                    setSet(x, getFromStore(oldStore, x));
                    reRenderSetting(x);
                }
                showToast(t("已撤销本次修改"), "info");
            }),
        ]);
    }

    const el = mainView.query(
        `[data-name="${k}"]`,
    ) as unknown as ElType<HTMLElement>;
    if (el) setEidtedItem(el, !isSame);

    bindRun(k, v);
    bindRun2();

    xset(nowStore as unknown as Record<string, unknown>, k, v);
    store.set(k, v);
}

function bindRun(): void;
function bindRun<t extends SettingPath>(k: t, v: GetValue<setting, t>): void;
function bindRun<t extends SettingPath>(k?: t, v?: GetValue<setting, t>) {
    if (k !== undefined && v !== undefined) {
        bindF[k]?.(v);
    } else {
        for (const [k, f] of Object.entries(bindF)) {
            // @ts-ignore
            const v = getSet(k);
            // @ts-ignore
            if (v !== undefined) f?.(v);
        }
    }
}

function bindRun2() {
    for (const f of bindF2) {
        const x = f.keys.find(
            (k) =>
                nowStoreK.has(k) ||
                Array.from(nowStoreK).find((x) => x.startsWith(`${k}.`)),
        );
        f.f(Boolean(x));
    }
}

const editedItem = addClass(
    { borderInlineStart: `1px solid ${cssColor.f}`, paddingInlineStart: "2px" },
    {},
);

function setEidtedItem(el: ElType<HTMLElement>, x: boolean) {
    if (x) {
        el.class(editedItem).attr({ title: "已修改，右键撤销" });
    } else {
        el.attr({ title: "" }).el.classList.remove(editedItem);
    }
}

type Theme = setting["全局"]["主题"];

type Theme2 = {
    [k in keyof Theme]: Omit<Theme[k], "iconColor">;
};

const themes: Theme2[] = [
    {
        light: {
            barbg: "#FFFFFF",
            bg: "#FFFFFF",
            emphasis: "#DFDFDF",
            fontColor: "#000",
            fontInEmphasis: "#000",
        },
        dark: {
            barbg: "#333333",
            bg: "#000000",
            emphasis: "#333333",
            fontColor: "#fff",
            fontInEmphasis: "#fff",
        },
    },
    {
        light: {
            barbg: "#D7E3F8",
            bg: "#FAFAFF",
            emphasis: "#D7E3F8",
            fontColor: "#1A1C1E",
            fontInEmphasis: "#1A1C1E",
        },
        dark: {
            barbg: "#3B4858",
            bg: "#1A1C1E",
            emphasis: "#3B4858",
            fontColor: "#FAFAFF",
            fontInEmphasis: "#FAFAFF",
        },
    },
    {
        light: {
            barbg: "#D5E8CF",
            bg: "#FCFDF6",
            emphasis: "#D5E8CF",
            fontColor: "#1A1C19",
            fontInEmphasis: "#1A1C19",
        },
        dark: {
            barbg: "#3B4B38",
            bg: "#1A1C19",
            emphasis: "#3B4B38",
            fontColor: "#FCFDF6",
            fontInEmphasis: "#FCFDF6",
        },
    },
];

const xselectClass = addClass(
    {
        borderRadius: "999px",
        transition: "all var(--transition)",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        minHeight: "30px",
        fontSize: "13px",
        fontWeight: 500,
    },
    {
        "&:not(:has(.icon))": {
            paddingInline: "12px",
        },
        "&:hover": {
            background: "var(--lg-glass-hover, var(--hover-color))",
        },
        '&:has(input[type="radio"]:checked)': {
            background: "var(--lg-glass-pill-active, var(--m-color))",
            color: "var(--lg-active-text, var(--m-color-font))",
            outlineColor: "transparent",
            boxShadow: "var(--shadow-sm)",
        },
    },
);

const settingCardClass = addClass(
    {
        backgroundColor: "var(--surface-glass)",
        backdropFilter: "blur(18px) saturate(160%)",
        border: "1px solid var(--border-subtle)",
        borderRadius: "16px",
        boxShadow: "var(--shadow-sm), inset 0 1px 0 var(--glass-highlight)",
        overflow: "hidden",
        transition:
            "border-color var(--transition), box-shadow var(--transition)",
    },
    {
        "&:hover": {
            borderColor:
                "color-mix(in srgb, var(--font-color) 14%, transparent)",
        },
        "& > * + *": {
            borderTop: "1px solid var(--lg-hairline, var(--border-subtle))",
        },
    },
);

const settingRowClass = addClass(
    {
        padding: "14px 18px",
        alignItems: "center",
        transition: "background-color var(--transition)",
    },
    {
        "&:hover": {
            backgroundColor: "var(--lg-glass-hover, var(--hover-color))",
        },
    },
);

const settingSectionClass = addClass(
    {
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        marginTop: "22px",
    },
    {},
);

const sideNavItemClass = addClass(
    {
        position: "relative",
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: "10px",
        width: "100%",
        minHeight: "36px",
        height: "auto",
        padding: "7px 12px",
        borderRadius: "11px",
        cursor: "pointer",
        fontSize: "13px",
        fontWeight: 500,
        whiteSpace: "nowrap",
        boxSizing: "border-box",
        border: "1px solid transparent",
        transition:
            "background-color var(--transition), color var(--transition), transform var(--transition), border-color var(--transition), box-shadow var(--transition)",
    },
    {
        "& .nav-icon": {
            width: "16px",
            height: "16px",
            flexShrink: 0,
            opacity: 0.72,
            transition:
                "opacity var(--transition), transform var(--transition)",
        },
        "&:hover": {
            backgroundColor: "var(--hover-color)",
            color: "var(--font-color)",
            transform: "translateX(2px)",
        },
        "&:active": {
            transform: "scale(0.98)",
        },
        "&:hover .nav-icon": {
            opacity: 0.96,
            transform: "scale(1.06)",
        },
        "&:has(input:checked)": {
            background:
                "linear-gradient(90deg, var(--accent-soft), color-mix(in srgb, var(--emphasis-color) 6%, transparent))",
            color: "var(--emphasis-color)",
            borderColor:
                "color-mix(in srgb, var(--emphasis-color) 24%, transparent)",
            boxShadow:
                "0 2px 10px color-mix(in srgb, var(--emphasis-color) 12%, transparent)",
            fontWeight: 600,
        },
        "&:has(input:checked) .nav-icon": {
            opacity: 1,
        },
        "&:has(input:checked)::before": {
            content: '""',
            position: "absolute",
            left: "0",
            top: "7px",
            bottom: "7px",
            width: "3px",
            borderRadius: "999px",
            background:
                "linear-gradient(180deg, var(--emphasis-color), #06b6d4)",
            boxShadow: "0 0 8px var(--accent-glow)",
        },
    },
);

const quickClipBtnClass = addClass(
    {
        width: "100%",
        height: "40px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        paddingInline: "13px",
        gap: "8px",
        borderRadius: "12px",
        fontWeight: 600,
        fontSize: "13.5px",
        cursor: "pointer",
        transition: "all var(--transition)",
    },
    {
        "& .icon": {
            width: "16px",
            height: "16px",
            filter: "brightness(0) invert(1)",
        },
    },
);

const miniActionBtnClass = addClass(
    {
        flex: "1 1 0",
        width: "auto",
        minWidth: "0",
        height: "32px",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "5px",
        paddingInline: "8px",
        borderRadius: "999px",
        outline: "1px solid var(--border-subtle)",
        border: "none",
        color: "var(--font-color)",
        fontSize: "12px",
        fontWeight: 500,
        cursor: "pointer",
        transition: "all var(--transition)",
        whiteSpace: "nowrap",
        overflow: "hidden",
    },
    {
        "&:hover": {
            backgroundColor: "var(--lg-glass-hover, var(--hover-color))",
            color: "var(--lg-active-text, var(--font-color))",
            transform: "translateY(-1px)",
            outlineColor: "var(--lg-rim-top, var(--border-color))",
        },
    },
);

const heroBannerClass = addClass(
    {
        position: "relative",
        overflow: "hidden",
        padding: "22px 22px 20px",
        borderRadius: "20px",
        background:
            "linear-gradient(135deg, color-mix(in srgb, var(--emphasis-color) 13%, var(--surface-glass)), color-mix(in srgb, #06b6d4 7%, var(--surface-glass)) 52%, var(--surface-glass))",
        backdropFilter: "blur(22px) saturate(180%)",
        border: "1px solid color-mix(in srgb, var(--emphasis-color) 24%, var(--border-subtle))",
        boxShadow: "var(--shadow), inset 0 1px 0 var(--glass-highlight)",
        marginBottom: "20px",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
    },
    {},
);

const telemetryChipClass = addClass(
    {
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        height: "28px",
        padding: "0 11px",
        borderRadius: "999px",
        fontSize: "11.5px",
        fontWeight: 600,
        color: "var(--font-color)",
        backgroundColor: "var(--surface-glass)",
        border: "1px solid var(--border-subtle)",
        outline: "none",
        cursor: "pointer",
        transition: "all var(--transition)",
        whiteSpace: "nowrap",
    },
    {
        "&:hover": {
            transform: "translateY(-1px)",
            borderColor:
                "color-mix(in srgb, var(--emphasis-color) 42%, transparent)",
            backgroundColor: "var(--accent-soft)",
            color: "var(--emphasis-color)",
        },
    },
);

const quickGridCardClass = addClass(
    {
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: "9px",
        padding: "14px 15px",
        borderRadius: "15px",
        backgroundColor: "var(--surface)",
        border: "1px solid var(--border-subtle)",
        outline: "none",
        cursor: "pointer",
        textAlign: "left",
        height: "auto",
        width: "100%",
        boxShadow: "var(--shadow-sm)",
        transition:
            "transform var(--transition), border-color var(--transition), box-shadow var(--transition), background-color var(--transition)",
    },
    {
        "&:hover": {
            transform: "translateY(-3px)",
            borderColor:
                "color-mix(in srgb, var(--emphasis-color) 48%, transparent)",
            boxShadow: "var(--shadow)",
            backgroundColor: "var(--surface-elevated)",
        },
        "&:active": {
            transform: "translateY(-1px) scale(0.985)",
        },
        "& .q-icon": {
            width: "34px",
            height: "34px",
            borderRadius: "10px",
            outline: "none",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.14)",
            transition: "transform var(--transition)",
        },
        "&:hover .q-icon": {
            transform: "scale(1.08) rotate(-2deg)",
        },
        "& .q-icon .icon": {
            width: "17px",
            height: "17px",
            filter: "brightness(0) invert(1)",
        },
    },
);

const powerToggleCardClass = addClass(
    {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "10px",
        padding: "10px 13px",
        borderRadius: "13px",
        backgroundColor: "var(--surface)",
        border: "1px solid var(--border-subtle)",
        boxShadow: "var(--shadow-sm)",
        transition:
            "border-color var(--transition), background-color var(--transition)",
    },
    {
        "&:hover": {
            borderColor:
                "color-mix(in srgb, var(--emphasis-color) 34%, transparent)",
        },
    },
);

const toolBarClass = addClass(
    {
        borderRadius: "20px",
        boxShadow: "var(--shadow)",
    },
    {
        "&>div": {
            width: "var(--bar-size)",
            height: "var(--bar-size)",
            borderRadius: "12px",
        },
        "&>div>.icon": {
            width: "calc(var(--bar-size) * var(--bar-icon))",
            transition: "var(--transition)",
        },
    },
);

const dialogFlexClass = addClass(
    {},
    {
        "&[open]": {
            display: "flex",
            gap: "var(--o-padding)",
        },
    },
);

function getDefaultSetting() {
    if (defaultSetting) return defaultSetting;
    defaultSetting = renderSendSync("getDefaultSetting", []);
    return defaultSetting;
}

function isSettingItemSame(a: unknown, b: unknown) {
    return isDeepStrictEqual(a, b);
}

function renderSetting(settingPath: KeyPath) {
    const setting = Object.hasOwn(s, settingPath)
        ? s[settingPath as SettingPath]
        : Object.hasOwn(xs, settingPath)
          ? xs[settingPath as JustElmentK]
          : null;
    if (!setting) {
        const err = new Error(`Setting ${settingPath} not found`);
        console.error(err);
        return null;
    }
    const el = setting.el(0 as never);
    // @ts-ignore
    scheduler.postTask(() => {
        if (Object.hasOwn(s, settingPath)) {
            const sp = settingPath as SettingPath;
            el.sv(getSet(sp)).on("input", (e) => {
                if (e.target === e.currentTarget) {
                    const value = el.gv;
                    if (value !== null && value !== undefined) {
                        setSet(sp, value);
                        console.log(
                            `Setting ${settingPath} updated to`,
                            structuredClone(value),
                        );
                        for (const p of bind[settingPath] ?? []) {
                            reRenderSetting(p);
                        }
                    }
                }
            });
        }
    });
    const pel = view("x", "wrap")
        .style({ justifyContent: "space-between", alignItems: "center" })
        .class(Class.gap, settingRowClass)
        .data({ name: settingPath })
        .add([
            view()
                .style({
                    display: "flex",
                    flexDirection: "column",
                    gap: "2px",
                    minWidth: "180px",
                    flex: "1 1 220px",
                })
                .add([
                    p(setting.name, true).style({
                        fontSize: "14px",
                        fontWeight: 500,
                        margin: 0,
                    }),
                    setting.desc ? comment(setting.desc) : "",
                ]),
            el,
        ]);
    if (el.el.getAttribute("data-xtype") === "switch") {
        pel.style({ cursor: "pointer" }).on("click", (e) => {
            if (el.el.contains(e.target as HTMLElement)) return;
            el.el.click();
        });
    }
    setEidtedItem(pel, nowStoreK.has(settingPath as SettingPath));
    pel.on("contextmenu", (e) => {
        e.preventDefault();
        e.stopPropagation();
        contextMenu.clear();
        let s = false;
        if (nowStoreK.has(settingPath as SettingPath)) {
            contextMenu.add(
                view()
                    .class("lg-context-item")
                    .add("撤销修改")
                    .on("click", () => {
                        setSet(
                            settingPath as SettingPath,
                            getFromStore(oldStore, settingPath as SettingPath),
                        );
                        reRenderSetting(settingPath);
                    }),
            );
            s = true;
        }
        if (
            getSet(settingPath as SettingPath) !==
            getFromStore(getDefaultSetting(), settingPath as SettingPath)
        ) {
            contextMenu.add(
                view()
                    .class("lg-context-item")
                    .add("恢复默认值")
                    .on("click", () => {
                        setSet(
                            settingPath as SettingPath,
                            getFromStore(
                                getDefaultSetting(),
                                settingPath as SettingPath,
                            ),
                        );
                        reRenderSetting(settingPath);
                    }),
            );
            s = true;
        }
        if (s) showContextMenu(e);
    });
    return pel;
}

function reRenderSetting(settingPath: KeyPath) {
    const el = document.querySelector(`[data-name="${settingPath}"]`);
    if (!el) return;
    // todo sv
    console.log("rerender", settingPath);
    const nel = renderSetting(settingPath);
    if (nel) el.replaceWith(nel.el);
}

function renderSettingList(l: string[]) {
    cleanupHotkeyTester?.();
    cleanupHotkeyTester = null;
    syncLgLabPreview = null;
    mainView.clear();
    if (l.length === 0) return;
    const card = view("y").class(settingCardClass, "lg-surface");
    for (const i of l) {
        const title = getTitles.get(i);
        const item = renderSetting(i as KeyPath);
        if (!item) continue;
        card.add(
            view("y").add([
                txt("", true)
                    .sv(
                        title
                            ? title.map((i) => t(i)).join(" / ")
                            : t("未知路径"),
                    )
                    .style({
                        color: cssColor.font.llight,
                        fontSize: "11.5px",
                        padding: "10px 18px 0",
                    }),
                item,
            ]),
        );
    }
    mainView.add(card);
}

function tIconEl(img: string) {
    return image(img, noI18n("icon")).class("icon");
}

function iconEl(img: IconType) {
    return image(getImgUrl(`${img}.svg`), noI18n(img)).class("icon");
}

function inlineIconEl(img: IconType, size = 16, extraClass?: string) {
    const ic = iconEl(img);
    if (extraClass) ic.class(extraClass);
    return ele("span")
        .class("pun-icon-wrap")
        .style({ width: `${size}px`, height: `${size}px` })
        .add(ic);
}

function comment(str: string) {
    return p(str, true).style({
        color: cssColor.font.light,
        fontSize: "12.5px",
        lineHeight: "1.45",
        margin: 0,
    });
}

function xGroup(r: "x" | "y" = "x") {
    return view(r, "wrap").class(Class.gap);
}

function xSelect<T extends string>(
    options: {
        value: T;
        name?: string | ElType<HTMLElement> | ReturnType<typeof noI18n>;
    }[],
    name: string,
) {
    const el = xGroup("x").class(blockSetting);
    const r = radioGroup<T>(name);
    for (const option of options) {
        el.add(
            r.new(option.value, option.name).class(xselectClass, "lg-seg-item"),
        );
    }
    r.on(() => el.el.dispatchEvent(new CustomEvent("input")));
    return el.bindGet(() => r.get()).bindSet((value: T) => r.set(value));
}

// todo 右键撤回 精度
function xRange(
    op?: Partial<{ min: number; max: number; step: number; text: string }>,
) {
    const min = op?.min ?? 0;
    const max = op?.max ?? 100;
    const step = op?.step ?? 1;
    const p = Math.max(
        ...[min, max, step]
            .map((i) => (i === 0 ? 1 : i < 0 ? Math.abs(i) : i))
            .map((i) => Math.abs(Math.log10(i))),
    );
    let value = min;
    function sv(v: number) {
        const nv = (Math.round((v - min) / step) * step + min).toFixed(p);
        const nv1 = Math.max(min, Math.min(max, Number.parseFloat(nv)));
        return nv1;
    }
    const el = view("x")
        .style({ alignItems: "center" })
        .class(Class.gap, blockSetting);
    const track = view()
        .style({
            width: "190px",
            height: "10px",
            borderRadius: "999px",
            backgroundColor:
                "color-mix(in srgb, var(--font-color) 12%, var(--bg))",
            overflow: "hidden",
            cursor: "ew-resize",
            outline: "none",
        })
        .addInto(el);
    const thumb = view()
        .style({
            backgroundColor: cssColor.main,
            borderRadius: "999px",
            height: "100%",
        })
        .addInto(track)
        .bindSet((v: number, el) => {
            el.style.width = `${((v - min) / (max - min)) * 100}%`;
        });
    const text = txt()
        .style({
            userSelect: "none",
            fontSize: "12.5px",
            minWidth: "48px",
            textAlign: "right",
            color: cssColor.font.light,
        })
        .class(Class.mono)
        .attr({ tabIndex: 0 })
        .bindSet((v: number, el) => {
            el.textContent = `${sv(v)}${op?.text || ""}`;
        })
        .on("keydown", (e) => {
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
        })
        .on("keyup", (e) => {
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
            const v = sv(value + (e.key === "ArrowUp" ? step : -step));
            thumb.sv(v);
            text.sv(v);
            value = v;
            el.el.dispatchEvent(new CustomEvent("input"));
        })
        .addInto(el);
    trackPoint(track, {
        ing: (_p, e) => {
            const x =
                (e.clientX - track.el.getBoundingClientRect().left) /
                track.el.offsetWidth;
            const v = sv(min + x * (max - min));
            thumb.sv(v);
            text.sv(v);
            value = v;
        },
        end: () => {
            el.el.dispatchEvent(new CustomEvent("input"));
        },
    });
    return el
        .bindGet(() => value)
        .bindSet((_v: number) => {
            const v = sv(_v);
            thumb.sv(v);
            text.sv(v);
            value = v;
        });
}

function xNumber(
    dw: string,
    op?: Partial<{ min: number; max: number; step: number }>,
) {
    const el = input("number");
    if (op?.max !== undefined) el.attr({ max: String(op.max) });
    if (op?.min !== undefined) el.attr({ min: String(op.min) });
    if (op?.step !== undefined) el.attr({ step: String(op.step) });
    const pel = view("x")
        .class(Class.group)
        .style({ paddingInline: cssVar("o-padding"), alignItems: "center" })
        .add([el.style({ paddingInline: 0 }), noI18n(dw) ?? ""])
        .bindGet(() => Number(el.gv))
        .bindSet((v: number) => {
            el.sv(String(v));
        });
    el.on("input", () => {
        pel.el.dispatchEvent(new CustomEvent("input"));
    });
    return pel;
}

function xSwitch() {
    const i = input("checkbox").style({
        width: "24px",
        height: "24px",
        borderRadius: "var(--border-radius)",
    });
    const el = i
        .data({ xtype: "switch" })
        .bindGet(() => i.el.checked)
        .bindSet((v: boolean) => {
            i.el.checked = v;
        });
    return el;
}

function xColor() {
    return colorPicker({ width: baseWidth2 });
}

function xPath(dir: boolean) {
    const el = view("x").class(Class.group).style({ width: baseWidth });
    const i = input().on("input", () => {
        el.el.dispatchEvent(new CustomEvent("input"));
    });
    const b = button(iconEl("file"))
        .on("click", () => {
            const path = renderSendSync("selectPath", [
                i.gv,
                dir ? ["openDirectory"] : ["openFile"],
            ]);
            if (path) {
                i.sv(path);
                el.el.dispatchEvent(new CustomEvent("input"));
            }
        })
        .on("dragover", (e) => {
            e.preventDefault();
        })
        .on("dragleave", () => {})
        .on("drop", (e) => {
            e.preventDefault();
            console.log(e);
            const fs = Array.from(e.dataTransfer?.files || [])[0];
            i.sv(webUtils.getPathForFile(fs));
            el.el.dispatchEvent(new CustomEvent("input"));
        });
    return el
        .add([i, b])
        .bindGet(() => i.gv)
        .bindSet((v: string) => i.sv(v));
}

function xSecret() {
    const el = input("password")
        .on("focus", () => {
            el.attr({ type: "text" });
        })
        .on("blur", () => {
            el.attr({ type: "password" });
        });
    return el;
}

function xFont() {
    const el = view("x").class(Class.group).style({ width: baseWidth });
    const i = input().on("input", () =>
        el.el.dispatchEvent(new CustomEvent("input")),
    );
    const q = button(iconEl("search")).on("click", async () => {
        const fonts =
            // @ts-ignore
            (await window.queryLocalFonts()) as {
                postscriptName: string;
                fullName: string;
                family: string;
                style: string;
            }[];
        const list = Array.from(
            new Set([
                ...fonts.map((i) => i.fullName),
                ...fonts.map((i) => i.family),
            ]),
        ).sort() as string[];

        const pageN = 15;
        let thePage = 0;

        function showPage(page: number) {
            thePage = page;
            const start = page * pageN;
            const end = start + pageN;
            const nowV = i.gv;
            const prev = preview.gv;
            listEl.clear();
            for (let n = start; n < end && n < list.length; n++) {
                const row = view("x")
                    .add(
                        prev
                            ? [noI18n(prev), spacer(), noI18n(list[n])]
                            : noI18n(list[n]),
                    )
                    .style({
                        fontFamily: list[n],
                        paddingInline: "4px",
                        borderRadius: "12px",
                    })
                    .on("click", () => {
                        i.sv(list[n]);
                        el.el.dispatchEvent(new CustomEvent("input"));
                        close();
                    })
                    .class(Class.button);
                row.el.classList.toggle("lg-active-item", nowV === list[n]);
                listEl.add(row);
            }
        }

        function close() {
            listPEl.remove();
        }

        const listPEl = ele("dialog");
        const listP = view("y").class(Class.gap).addInto(listPEl);
        const preview = input()
            .style({ width: "auto" })
            .attr({ placeholder: t("预览字体") })
            .on("input", () => {
                showPage(thePage);
            })
            .addInto(listP);
        const listEl = view().addInto(listP);
        const nav = view("x").style({ overflowX: "scroll" });

        const nowPage = list.includes(i.gv)
            ? Math.floor(list.indexOf(i.gv) / pageN)
            : 0;

        showPage(nowPage);

        const pageButtons = Array.from(
            { length: Math.ceil(list.length / pageN) },
            (_, idx) => {
                const btn = button(String(idx + 1))
                    .style({ borderRadius: "999px" })
                    .on("click", () => {
                        showPage(idx);
                        for (const [bIdx, b] of pageButtons.entries()) {
                            b.el.classList.toggle(
                                "lg-active-item",
                                bIdx === idx,
                            );
                        }
                    });
                btn.el.classList.toggle("lg-active-item", idx === nowPage);
                return btn;
            },
        );
        nav.add(pageButtons);
        listP.add(
            view("x").add([
                nav,
                button(iconEl("close")).on("click", () => {
                    close();
                }),
            ]),
        );

        listPEl.addInto().el.showModal();
    });
    return el
        .add([i, q])
        .bindGet(() => i.gv)
        .bindSet((v: string) => {
            i.sv(v);
        });
}

function pathEl(path: string) {
    return txt(path, true)
        .class(Class.mono, Class.click)
        .on("click", () => shell.openPath(path));
}

function sortable() {
    const groupId = `sortable-${crypto.randomUUID()}`;
    console.log(groupId);

    return (
        pel: ElType<HTMLElement>,
        op: {
            dir?: "x" | "y";
            handle?: (el: ElType<HTMLElement>) => boolean;
            onEnd: () => void;
        },
    ) => {
        const idKey = "sortableid";
        const dataType = "esearch/sortable";

        function bindEl(child: ElType<HTMLElement>) {
            child
                .attr({ draggable: true })
                .on("dragstart", (e) => {
                    const canMove =
                        !op.handle ||
                        op.handle(
                            pack(
                                document.elementFromPoint(
                                    e.clientX,
                                    e.clientY,
                                ) as HTMLElement,
                            ),
                        );
                    if (!canMove) {
                        e.preventDefault();
                        return;
                    }

                    const transfer = e.dataTransfer;
                    if (!transfer) return;

                    const thisId = crypto.randomUUID();
                    transfer.setData(
                        dataType,
                        JSON.stringify({ id: thisId, group: groupId }),
                    );
                    child.data({ [idKey]: thisId });
                })
                .on("dragend", () => {
                    child.el.removeAttribute(`data-${idKey}`);
                });
        }
        function getChild() {
            return pel.queryAll(":scope > *");
        }
        for (const child of getChild()) {
            bindEl(child);
        }
        pel.on("pointerdown", () => {
            const childNodes = getChild();
            for (const child of childNodes) {
                if (!child.el.draggable) bindEl(child);
            }
        });
        pel.on("dragover", (e) => {
            e.preventDefault();
        });
        pel.on("drop", (e) => {
            e.preventDefault();

            const data = e.dataTransfer?.getData(dataType);
            if (!data) return;
            let parsed: { id?: string; group?: string };
            try {
                parsed = JSON.parse(data) as { id?: string; group?: string };
            } catch {
                return;
            }
            const { id, group } = parsed;
            if (!id || group !== groupId) return;

            const el = pack(document.body).query(`[data-${idKey}="${id}"]`);
            if (!el) return;

            const target = e.target as HTMLElement;
            if (el.el.contains(target)) return;

            const mousePoint = { x: e.clientX, y: e.clientY };
            const dir = op.dir || "y";
            function dis(
                p1: { x: number; y: number },
                p2: { x: number; y: number },
            ) {
                return Math.sqrt((p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2);
            }
            const cel = getChild().reduce(
                (closest, child) => {
                    const rect = child.el.getBoundingClientRect();
                    const offset =
                        dir === "y"
                            ? dis(mousePoint, {
                                  x: rect.left + rect.width / 2,
                                  y: rect.top,
                              })
                            : dis(mousePoint, {
                                  x: rect.left,
                                  y: rect.top + rect.height / 2,
                              });
                    if (offset < closest.offset) {
                        return { offset, el: child };
                    }
                    return closest;
                },
                {
                    offset: Number.POSITIVE_INFINITY,
                    el: null as ElType<HTMLElement> | null,
                },
            ).el;
            for (const i of getChild())
                i.style({ viewTransitionName: crypto.randomUUID() });

            document.startViewTransition(() => {
                if (!cel) {
                    pel.el.appendChild(el.el);
                } else {
                    pel.el.insertBefore(el.el, cel.el);
                }

                op.onEnd();
            });
        });
    };
}

function sortTool(
    toolList: { key: string; icon?: string; title: string }[] = tools,
    options: { hideWrap?: boolean } = {},
) {
    const pel = xGroup("x").style({
        paddingLeft: "8px",
        alignItems: "flex-start",
    });
    const toolShowEl = view()
        .class(Class.glassBar, toolBarClass, "lg-tool-dock")
        .style({
            minWidth: "var(--b-button)",
            minHeight: "var(--b-button)",
        });
    const toolHideEl = view()
        .class(Class.glassBar, toolBarClass, "lg-tool-dock")
        .style({
            minWidth: "var(--b-button)",
            minHeight: "var(--b-button)",
        });
    const s = sortable();
    s(toolShowEl, {
        onEnd: () => {
            pel.el.dispatchEvent(new CustomEvent("input"));
        },
    });
    s(toolHideEl, {
        onEnd: () => {
            pel.el.dispatchEvent(new CustomEvent("input"));
        },
    });
    const hideGroup = xGroup("y").add([
        view().class("pun-no-icon-box").add(iconEl("hide")),
        toolHideEl,
    ]);
    pel.add([toolShowEl, hideGroup]);
    if (options.hideWrap) hideGroup.style({ alignItems: "flex-start" });
    function updateHideLayout(count: number) {
        if (!options.hideWrap) return;
        const cols = Math.max(1, Math.min(6, Math.ceil(Math.sqrt(count))));
        toolHideEl.style({
            display: "flex",
            flexWrap: "wrap",
            alignContent: "flex-start",
            width: `calc(var(--bar-size) * ${cols})`,
        });
    }
    function getItems(v: string[]) {
        return v.flatMap((i) => {
            const x = toolList.find((x) => x.key === i);
            if (!x) {
                console.log(`${i} is udf`);
                return [];
            }
            return view()
                .data({ n: i })
                .style({
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "4px",
                    boxSizing: "border-box",
                    fontSize: "calc(var(--bar-size) / 5)",
                    lineHeight: "1.1",
                    textAlign: "center",
                    cursor: "pointer",
                })
                .add(x.icon ? tIconEl(x.icon) : x.title);
        });
    }
    return pel
        .bindGet(() => {
            const l = toolShowEl
                .queryAll("&>div")
                .map((i) => i.el.getAttribute("data-n"));
            return l;
        })
        .bindSet((v: string[]) => {
            const showItems = getItems(v);
            const hideItems = getItems(
                toolList.map((i) => i.key).filter((i) => !v.includes(i)),
            );
            toolShowEl.clear().add(showItems);
            toolHideEl.clear().add(hideItems);
            updateHideLayout(hideItems.length);
        });
}

function sortList<t>(
    name: (el: t) => string,
    item: (
        el: t | null,
        dialog: ElType<HTMLDialogElement>,
    ) => Promise<t | null>,
) {
    function onChange() {
        el.el.dispatchEvent(new CustomEvent("input"));
    }
    const el = xGroup("y");
    const listEl = xGroup("x");
    sortable()(listEl, {
        handle: (el) => el.el.classList.contains("sort_handle"),
        dir: "x",
        onEnd: () => {
            onChange();
        },
    });
    const newData: Map<string, { "sort-name": string; data: t }> = new Map();

    function getItem(id: string | null) {
        dialog.clear().el.showModal();
        return item(id ? (newData.get(id)?.data ?? null) : null, dialog);
    }

    function addItem(id: string) {
        const itemEl = view("x")
            .style({ alignItems: "center" })
            .class(Class.group)
            .data({ id: id });
        const nameEl = txt(newData.get(id)?.["sort-name"] ?? "", true).on(
            "click",
            async () => {
                const nv = await getItem(id);
                const oldData = newData.get(id);
                if (!nv || !oldData) return;
                oldData.data = nv;
                nameEl.sv(name(nv));
                onChange();
            },
        ); // todo 必须命名
        const sortHandle = button().add(iconEl("handle")).class("sort_handle");
        const rm = button()
            .add(iconEl("delete"))
            .on("click", () => {
                itemEl.remove();
                onChange();
            });
        itemEl.add([sortHandle, nameEl, rm]);
        listEl.add(itemEl);
        listEl.add(addBtn);
    }

    const addBtn = button(iconEl("add")).on("click", async () => {
        const nv = await getItem(null);
        if (!nv) return;
        const uid = crypto.randomUUID().slice(0, 7);
        newData.set(uid, {
            "sort-name": name(nv),
            data: nv,
        });
        addItem(uid);
        onChange();
    });

    const dialog = ele("dialog");

    return el
        .class(blockSetting)
        .add([listEl, dialog])
        .bindGet(() => {
            const list = listEl
                .queryAll("[data-id]")
                .flatMap((i) => newData.get(i.el.dataset.id ?? "")?.data || []);
            return list;
        })
        .bindSet((list: t[]) => {
            listEl.clear();
            newData.clear();
            for (const el of list) {
                const uid = crypto.randomUUID().slice(0, 7);
                newData.set(uid, {
                    "sort-name": name(el),
                    data: el,
                });
            }
            for (const id of newData.keys()) {
                addItem(id);
            }
            listEl.add(addBtn);
        });
}

function dialogB(
    d: ElType<HTMLDialogElement>,
    els: ElType<HTMLElement>[],
    onClose: () => void,
    // biome-ignore lint/suspicious/noConfusingVoidType: 保留回调签名
    onOk: () => boolean | undefined | void,
) {
    d.add(
        xGroup("y").add([
            ...els,
            xGroup("x").add([
                spacer(),
                button(txt("关闭")).on("click", () => {
                    onClose();
                    d.el.close();
                }),
                button(txt("完成")).on("click", () => {
                    if (onOk() !== false) d.el.close();
                }),
            ]),
        ]),
    );
}

function selectUrl(l: { name: string; url: string }[], fallbackUrl?: string) {
    const el = xGroup("y").class(blockSetting);
    const i = input().on("input", () => {
        el.el.dispatchEvent(new CustomEvent("input"));
    });
    const list = xGroup("x").add(
        l.map((v) =>
            button(noI18n(v.name)).on("click", () => {
                i.sv(v.url);
                el.el.dispatchEvent(new CustomEvent("input"));
            }),
        ),
    );
    const test = button("测试").on("click", () => {
        const target = i.gv || fallbackUrl;
        if (!target) {
            testResult.sv("测试失败");
            return;
        }
        let origin: string;
        try {
            origin = new URL(target).origin;
        } catch {
            testResult.sv("测试失败");
            return;
        }
        fetch(origin)
            .then(() => {
                testResult.sv("测试成功");
            })
            .catch(() => {
                testResult.sv("测试失败");
            });
    });
    const testResult = txt();
    return el
        .add([
            xGroup("x")
                .style({ alignItems: "center" })
                .add([i, test, testResult]),
            list,
        ])
        .bindGet(() => i.gv)
        .bindSet((v: string) => i.sv(v));
}

function translatorD(
    _v: setting["翻译"]["翻译器"][0] | null,
    addTranslatorM: ElType<HTMLDialogElement>,
) {
    const v =
        _v ??
        ({
            id: crypto.randomUUID().slice(0, 7),
            name: "",
            keys: {},
            type: "google",
        } as setting["翻译"]["翻译器"][0]);

    const engineConfig: Partial<
        Record<
            Engines,
            {
                t: string | ReturnType<typeof noI18n>;
                key: ({
                    name: string;
                    text?: string;
                    optional?: boolean;
                } & (
                    | {
                          type: "select";
                          list: { name: string; value: string }[];
                      }
                    | {
                          type?: "json" | "textarea";
                      }
                ))[];
                help?: { src: string };
            }
        >
    > = {
        bergamot: {
            t: t("Firefox 本地模型"),
            key: [],
        },
        free: {
            t: t("内置免费翻译（免 API）"),
            key: [],
        },
        google: {
            t: "谷歌翻译",
            key: [],
        },
        yandex: {
            t: noI18n("Yandex"),
            key: [],
        },
        youdao: {
            t: "有道",
            key: [{ name: "appid" }, { name: "key" }],
            help: { src: "https://ai.youdao.com/product-fanyi-text.s" },
        },
        baidu: {
            t: "百度",
            key: [{ name: "appid" }, { name: "key" }],
            help: { src: "https://fanyi-api.baidu.com/product/11" },
        },
        deepl: {
            t: noI18n("Deepl"),
            key: [{ name: "key" }],
            help: { src: "https://www.deepl.com/pro-api?cta=header-pro-api" },
        },
        deeplx: {
            t: noI18n("DeeplX"),
            key: [{ name: "url" }],
        },
        caiyun: {
            t: "彩云",
            key: [{ name: "token" }],
            help: {
                src: "https://docs.caiyunapp.com/blog/2018/09/03/lingocloud-api/",
            },
        },
        bing: {
            t: "必应",
            key: [{ name: "key" }],
            help: {
                src: "https://learn.microsoft.com/zh-cn/azure/cognitive-services/translator/how-to-create-translator-resource#authentication-keys-and-endpoint-url",
            },
        },
        llm: {
            t: "大模型",
            key: [
                {
                    name: "name",
                    text: t("模型名称"),
                    type: "select",
                    list: getSet("AI.在线模型").map((i) => ({
                        name: i.name,
                        value: i.name,
                    })),
                },
            ],
        },
        chatgpt: {
            t: noI18n("ChatGPT"),
            key: [
                { name: "key", optional: true },
                { name: "url", optional: true },
                {
                    name: "config",
                    text: t("请求体自定义"),
                    type: "json",
                    optional: true,
                },
                {
                    name: "sysPrompt",
                    text: t("系统提示词，${t}为文字，${to}，${from}"),
                    type: "textarea",
                    optional: true,
                },
                {
                    name: "userPrompt",
                    text: t("用户提示词，${t}为文字，${to}，${from}"),
                    type: "textarea",
                    optional: true,
                },
            ],
            help: { src: "https://platform.openai.com/account/api-keys" },
        },
        gemini: {
            t: noI18n("Gemini"),
            key: [
                { name: "key" },
                { name: "url", optional: true },
                {
                    name: "config",
                    text: t("请求体自定义"),
                    type: "json",
                },
                {
                    name: "userPrompt",
                    text: t("用户提示词，${t}为文字，${to}，${from}"),
                    type: "textarea",
                    optional: true,
                },
            ],
            help: { src: "https://ai.google.dev/" },
        },
        niu: {
            t: "小牛翻译",
            key: [{ name: "key" }],
            help: {
                src: "https://niutrans.com/documents/contents/beginning_guide/6",
            },
        },
    };

    const idEl = input()
        .sv(v.name)
        .attr({ placeholder: t("请为翻译器命名") })
        .style({ minWidth: 0 });
    const selectEl = select<Engines | "">(
        [{ value: "", name: "选择引擎类型" }].concat(
            // @ts-ignore
            Object.entries(engineConfig).map((v) => ({
                name: v[1].t,
                value: v[0],
            })),
        ) as { value: Engines }[],
    )
        .sv(v.type || "")
        .on("input", () => {
            set(selectEl.gv);
        });
    const keys = xGroup("y");
    const help = p("");

    function set(type: Engines | "") {
        keys.clear().style({ display: "none" });
        help.clear().style({ display: "none" });
        testR.clear();
        if (!type) return;
        const fig = engineConfig[type];
        if (!fig) return;
        for (const x of fig.key) {
            const value = v.keys[x.name];

            keys.style({ display: "flex" }).add(
                view().add([
                    txt(`${x.name}`, true),
                    ele("br"),

                    (x.type === "select"
                        ? select(x.list)
                        : x.type === "textarea"
                          ? textarea()
                          : x.type === "json"
                            ? textarea()
                            : input()
                    )
                        .attr({ placeholder: x.text || "", spellcheck: false })
                        .data({ key: x.name })
                        .sv(
                            (x.type === "json"
                                ? JSON.stringify(value as object, null, 2)
                                : (value as string)) || "",
                        )
                        .class(blockSetting),
                ]),
            );
        }
        if (fig.help)
            help.style({ display: "" }).add(
                a(fig.help.src).add(txt("API申请")),
            );
    }

    const testEl = view();
    const testR = p("");
    const testB = button(txt("测试"));
    testEl.add([testB, testR]);
    testB.on("click", async () => {
        testR.el.innerText = t("正在测试...");
        const v = getV();
        if (!v) return;
        if (v.type === "llm") {
            const model = getSet("AI.在线模型").find(
                (i) => i.name === v.keys.name,
            );
            if (!model) {
                testR.el.innerText = t("模型不存在");
                return;
            }
            translator.e.chatgpt.setKeys({
                url: new URL("chat/completions", model.url).toString(),
                key: model.key,
                config: {
                    model: model.model,
                },
            });
        } else if (v.type !== "bergamot" && v.type !== "free") {
            // @ts-ignore
            translator.e[v.type].setKeys(v.keys);
        }
        try {
            const r =
                v.type === "bergamot"
                    ? await new BergamotTranslator().test()
                    : v.type === "free"
                      ? await new FreeTranslator().test()
                      : await translator.e[
                            v.type === "llm" ? "chatgpt" : v.type
                        ].test();
            console.log(r);
            if (r) testR.el.innerText = t("测试成功");
        } catch (error) {
            testR.el.innerText = `${t("测试失败")} ${String(error)}`;
            throw error;
        }
    });

    function getV() {
        if (!selectEl.gv) return null;
        const key: Record<string, string | object> = {};
        const ee = engineConfig[selectEl.gv];
        if (!ee) return null;
        const e = ee.key;
        for (const el of keys.queryAll("input, textarea, select")) {
            const name = el.el.dataset.key;
            if (!name) continue;
            const type = e.find((i) => i.name === name)?.type;
            let value: object | string = el.el.value;
            if (type === "json") {
                if (value.trim() === "") value = {};
                else {
                    const [v, e] = tryx(() => JSON.parse(el.el.value));
                    if (e) {
                        alert(`${name} ${t("JSON格式错误")}`);
                    } else {
                        value = v;
                    }
                }
            }
            key[name] = value;
        }
        if (selectEl.gv === "deepl") {
            // @ts-expect-error
            key.free = true;
        }
        const nv: typeof v = {
            id: v.id,
            name: idEl.gv,
            keys: key,
            type: selectEl.gv,
        };
        return nv;
    }

    set(v.type);

    const { promise, resolve } = Promise.withResolvers<typeof v | null>();

    dialogB(
        addTranslatorM,
        [
            view("x")
                .add([idEl, selectEl])
                .style({ width: baseWidth })
                .class(Class.gap),
            keys,
            help,
            testEl,
        ],
        () => resolve(null),
        () => {
            const nv = getV();
            if (
                nv?.type &&
                Object.entries(nv.keys).every(
                    (i) =>
                        engineConfig[nv.type]?.key.find((j) => j.name === i[0])
                            ?.optional || i[1],
                )
            ) {
                resolve(nv);
                return true;
            }
            return false;
        },
    );

    return promise;
}

function transSaveHelp() {
    return a(
        `https://github.com/xushengfeng/eSearch/blob/${packageJson.version}/docs/use/translate.md#生词本`,
    ).add("教程帮助");
}

function textStyle(mh: number) {
    return {
        "field-sizing": "content",
        height: "auto",
        "max-height": `${mh}lh`,
        resize: "none",
    } as const;
}

function w文件生词本Dialog(
    _v: setting["翻译"]["收藏"]["文件"][0] | null,
    addDialog: ElType<HTMLDialogElement>,
) {
    let v = _v;
    if (!v) {
        v = { path: "", template: "" };
    }
    const filePath = input().sv(v.path);
    const template = textarea().sv(v.template).style(textStyle(6));

    const { promise, resolve } = Promise.withResolvers<typeof v | null>();

    dialogB(
        addDialog,
        [
            view().add(["路径", ele("br"), filePath]),
            transSaveHelp(),
            view().add(["模板", ele("br"), template]),
        ],
        () => resolve(null),
        () =>
            resolve({
                path: filePath.gv,
                template: template.gv,
            }),
    );

    return promise;
}

function z在线生词本Dialog(
    _v: setting["翻译"]["收藏"]["fetch"][0] | null,
    addDialog: ElType<HTMLDialogElement>,
) {
    const v = _v ?? {
        name: "",
        body: "",
        url: "",
        method: "get",
        headers: {},
        getter: [],
    };
    const name = input()
        .attr({ placeholder: t("名称") })
        .sv(v.name);
    const url = input().sv(v.url);
    const method = select([
        { value: "get", name: noI18n("GET") },
        { value: "post", name: noI18n("POST") },
    ]).sv(v.method);

    const headers = textarea("按行输入，每行一个header，格式为key:value")
        .style(textStyle(6))
        .bindSet((v: Record<string, string>, el) => {
            el.value = Object.entries(v)
                .map(([k, v]) => `${k} : ${v}`)
                .join("\n");
        })
        .bindGet((el) => {
            const v = el.value;
            const obj: Record<string, string> = {};
            for (const line of v.split("\n")) {
                if (line.trim() === "") continue;
                const [k, v] = line.split(":").map((i) => i.trim());
                obj[k] = v;
            }
            return obj;
        })
        .sv(v.headers);

    const body = textarea().style(textStyle(6)).sv(v.body);

    const { promise, resolve } = Promise.withResolvers<typeof v | null>();

    dialogB(
        addDialog,
        [
            name,
            transSaveHelp(),
            xGroup("y").add([
                view().add([noI18n("URL"), url, ele("br"), url]),
                view().add(["请求方式", method, ele("br"), method]),
                view().add(["请求头", headers, ele("br"), headers]),
                view().add(["请求体", body, ele("br"), body]),
            ]),
        ],
        () => resolve(null),
        () =>
            resolve({
                name: name.gv,
                body: body.gv,
                url: url.gv,
                method: method.gv,
                headers: headers.gv,
                getter: [],
            }),
    );

    return promise;
}

function searchEngineDialog(
    _v: { url: string; name: string } | null,
    d: ElType<HTMLDialogElement>,
) {
    const v = _v ?? { name: "", url: "" };
    const nameEl = input().sv(v.name);
    const urlEl = input().sv(v.url);

    const { promise, resolve } = Promise.withResolvers<typeof v | null>();

    dialogB(
        d,
        [
            view().add(["引擎名称", ele("br"), nameEl]),
            view().add(["引擎URL", ele("br"), urlEl]),
        ],
        () => resolve(null),
        () =>
            resolve({
                name: nameEl.gv,
                url: urlEl.gv,
            }),
    );

    return promise;
}

function hotkey() {
    const modKeys = new Set(["Control", "Alt", "Shift", "Super", "Command"]);
    const modOrder = ["Control", "Alt", "Shift", "Super", "Command"];
    let mainKey = "";
    let isFocus = false;
    let recorded = false;
    let pendingKeys: string[] = [];

    function normalizeKeyFromEvent(e: KeyboardEvent): string {
        if (e.key === "Control" || e.key === "Alt" || e.key === "Shift") {
            return e.key;
        }
        if (e.key === "Meta" || e.key === "OS") {
            return isMac ? "Command" : "Super";
        }
        if (/^F([1-9]|1[0-9]|2[0-4])$/.test(e.key)) {
            return e.key;
        }
        if (e.code?.startsWith("Key") && e.code.length === 4) {
            return e.code.slice(3).toUpperCase();
        }
        if (e.code?.startsWith("Digit") && e.code.length === 6) {
            return e.code.slice(5);
        }
        return jsKey2ele(macKeyFomat(e.key));
    }

    function formatKeys(keys: string[]): string[] {
        const unique = Array.from(new Set(keys.filter(Boolean)));
        const mods = modOrder.filter((m) => unique.includes(m));
        const others = unique.filter((k) => !modKeys.has(k));
        return [...mods, ...others];
    }

    function renderKeys(l: string[]) {
        const nl = l
            .filter((k) => k !== "")
            .map((k) => {
                const key = jsKeyCodeDisplay(ele2jsKeyCode(k));
                return isMac ? (key.symble ?? key.primary) : key.primary;
            });
        nl.length
            ? i.clear().add(nl.map((item) => ele("kbd").add(noI18n(item))))
            : i.clear().add("点击录入");
    }

    function cvalue(l: string[]) {
        const clean = formatKeys(l);
        mainKey = clean.join("+");
        renderKeys(clean);
    }

    function ev() {
        el.el.dispatchEvent(new CustomEvent("input"));
    }

    const el = view("x").class(Class.group);
    const i = view("x")
        .class("b-like")
        .style({
            alignItems: "center",
            fontFamily: "var(--monospace)",
            minWidth: "96px",
            justifyContent: "center",
            cursor: "pointer",
        })
        .class(Class.gap)
        .attr({ tabIndex: 0 })
        .on("focus", () => {
            isFocus = true;
            recorded = false;
            pendingKeys = [];
            i.clear().add("按下快捷键");
        })
        .on("blur", () => {
            isFocus = false;
            pendingKeys = [];
            renderKeys(mainKey ? mainKey.split("+") : []);
        })
        .on("keydown", (e) => {
            if (!isFocus) return;
            e.preventDefault();
            e.stopPropagation();
            if (e.repeat) return;

            if (e.key === "Escape") {
                i.el.blur();
                return;
            }
            if (
                (e.key === "Backspace" || e.key === "Delete") &&
                !e.ctrlKey &&
                !e.altKey &&
                !e.shiftKey &&
                !e.metaKey
            ) {
                mainKey = "";
                recorded = true;
                renderKeys([]);
                ev();
                i.el.blur();
                return;
            }

            const keys: string[] = [];
            if (e.ctrlKey) keys.push("Control");
            if (e.altKey) keys.push("Alt");
            if (e.shiftKey) keys.push("Shift");
            if (e.metaKey) keys.push(isMac ? "Command" : "Super");

            const k = normalizeKeyFromEvent(e);
            if (!modKeys.has(k)) {
                keys.push(k);
                pendingKeys = formatKeys(keys);
                cvalue(pendingKeys);
                recorded = true;
                ev();
                i.el.blur();
            } else {
                pendingKeys = formatKeys(keys);
                renderKeys(pendingKeys);
            }
        })
        .on("keyup", (e) => {
            if (!isFocus) return;
            e.preventDefault();
            e.stopPropagation();
            if (recorded) return;
            const k = normalizeKeyFromEvent(e);
            if (k === "PrintScreen") {
                const keys: string[] = [];
                if (e.ctrlKey) keys.push("Control");
                if (e.altKey) keys.push("Alt");
                if (e.shiftKey) keys.push("Shift");
                if (e.metaKey) keys.push(isMac ? "Command" : "Super");
                keys.push("PrintScreen");
                cvalue(keys);
                recorded = true;
                ev();
                i.el.blur();
            }
        });
    const b = button(iconEl("delete")).on("click", () => {
        mainKey = "";
        pendingKeys = [];
        renderKeys([]);
        ev();
    });
    return el
        .add([i, b])
        .bindSet((v: string) => cvalue((v ?? "").split("+")))
        .bindGet(() => mainKey)
        .sv("");
}

function inpaintEl() {
    const configPath = renderSendSync("userDataPath", []);
    const dir = path.join(configPath, "models", "inpaint");
    const file = path.join(dir, "migan_pipeline_v2.onnx");

    const el = view("x", "wrap")
        .class(Class.gap)
        .style({ "align-items": "center" });

    function render() {
        const exists = fs.existsSync(file);
        el.clear().add([
            txt(exists ? t("已下载") : t("未下载")),
            button(exists ? t("重新下载") : t("下载")).on("click", async () => {
                const pro = createDownloadProgressBar();
                const statusEl = txt(t("下载中...")).style({
                    fontSize: "12px",
                    opacity: 0.78,
                });
                el.clear().add(
                    view("y").style({ gap: "6px" }).add([pro, statusEl]),
                );
                try {
                    const b = await downloadGitHubAssetWithMirrors(
                        "xushengfeng/eSearch/releases/download/13.1.6/migan_pipeline_v2.onnx",
                        (percent) => {
                            pro.sv(percent);
                            statusEl.sv(
                                `${t("下载中...")} ${Math.floor(percent * 100)}%`,
                            );
                        },
                    );
                    fs.mkdirSync(dir, { recursive: true });
                    fs.writeFileSync(file, b);
                    render();
                } catch (error) {
                    const msg =
                        error instanceof Error ? error.message : String(error);
                    el.clear().add(
                        view("y")
                            .style({ gap: "6px" })
                            .add([
                                txt(`${t("下载失败")}：${msg}`).style({
                                    color: "var(--danger)",
                                    fontSize: "12.5px",
                                }),
                                button(t("重试")).on("click", () => render()),
                            ]),
                    );
                }
            }),
            exists
                ? button(t("删除")).on("click", () => {
                      fs.rmSync(dir, { recursive: true, force: true });
                      render();
                  })
                : null,
        ]);
    }
    render();

    return view().class(blockSetting).add(el);
}

type BergamotProgress = {
    from: string;
    to: string;
    file: string;
    received: number;
    total?: number;
};

let onBergamotProgress: ((data: BergamotProgress) => void) | undefined;
const githubAssetProgressHandlers = new Map<
    string,
    (data: { id: string; received: number; total?: number }) => void
>();

renderOn("bergamot_progress", ([data]) => {
    onBergamotProgress?.(data);
});
renderOn("github_download_progress", ([data]) => {
    githubAssetProgressHandlers.get(data.id)?.(data);
});

async function downloadGitHubAssetWithMirrors(
    relPath: string,
    onProgress: (percent: number) => void,
) {
    const id = crypto.randomUUID();
    githubAssetProgressHandlers.set(id, (data) => {
        if (data.total && data.total > 0) {
            onProgress(Math.min(1, data.received / data.total));
        }
    });
    try {
        return Buffer.from(
            await renderInvoke("github_download_asset", [{ id, relPath }]),
        );
    } finally {
        githubAssetProgressHandlers.delete(id);
    }
}

function createDownloadProgressBar() {
    const barFill = view().class("pun-progress-fill");
    const track = view()
        .class("pun-progress-track")
        .style({ width: baseWidth, minWidth: "220px" })
        .add(barFill);
    return track.bindSet((v: number) => {
        barFill.style({
            width: `${Math.max(0, Math.min(100, Math.floor(v * 100)))}%`,
        });
    });
}

function openBergamotDialog() {
    const d = ele("dialog");
    d.addInto();

    const lans = getLansName([...BERGAMOT_LANGS]).map((i) => ({
        value: i.lan,
        name: noI18n(i.text),
    }));
    const from = select(lans).sv("en");
    const to = select(lans).sv("zh-Hans");
    const status = p("");
    const setStatus = (text: string) => {
        status.el.innerText = text;
        status.el.style.display = text ? "" : "none";
    };
    setStatus("");
    const download = button(txt(t("下载")));
    const clearBtn = button(txt(t("清除缓存")));
    const progressMap = new Map<string, { received: number; total?: number }>();
    const formatIpcError = (error: unknown) =>
        String(error)
            .replace(/^Error:\s*Error invoking remote method '[^']+':\s*/i, "")
            .replace(/^(TypeError|Error):\s*/i, "");

    const bar = view().class("pun-progress-fill").style({
        width: "0%",
        height: "100%",
        borderRadius: "999px",
        transition: "width 0.2s ease",
    });
    const barTrack = view()
        .class("pun-progress-track")
        .style({
            overflow: "hidden",
            width: "100%",
            height: "10px",
            borderRadius: "999px",
        })
        .add(bar);

    const setBar = (percent: number) => {
        bar.style({
            width: `${Math.max(0, Math.min(100, Math.floor(percent * 100)))}%`,
        });
    };

    const resetProgress = () => {
        progressMap.clear();
        setBar(0);
    };

    const updateProgress = (data: BergamotProgress) => {
        if (data.from !== from.gv || data.to !== to.gv) return;
        progressMap.set(data.file, {
            received: data.received,
            total: data.total,
        });
        let received = 0;
        let total = 0;
        for (const item of progressMap.values()) {
            received += item.received;
            total += item.total ?? 0;
        }
        if (total > 0) {
            setBar(received / total);
            const pct = Math.min(100, Math.floor((received / total) * 100));
            const recMb = (received / 1e6).toFixed(1);
            const totMb = (total / 1e6).toFixed(1);
            setStatus(`${t("下载中...")} ${pct}% (${recMb} / ${totMb} MB)`);
        } else {
            const current = progressMap.get(data.file);
            if (current?.total) {
                setBar(current.received / current.total);
            }
            setStatus(`${t("下载中...")} ${data.file}`);
        }
    };

    const refreshStatus = async () => {
        setStatus(t("检查中..."));
        try {
            const s = await renderInvoke("bergamot_status", [
                { from: from.gv, to: to.gv },
            ]);
            setStatus(
                s === "ready"
                    ? ""
                    : s === "unsupported"
                      ? t("不支持该语言对")
                      : s === "error"
                        ? t("检查失败")
                        : t("未下载"),
            );
        } catch (error) {
            setStatus(`${t("检查失败")}：${formatIpcError(error)}`);
        }
    };

    const directionsEl = view("x", "wrap").style({
        gap: "8px 20px",
    });
    const modelsEl = view("y").class(Class.gap);

    const renderDirections = (models: { from: string; to: string }[]) => {
        directionsEl.clear();
        const directions = new Map<
            string,
            { from: string; to: string; via: boolean }
        >();
        const add = (from: string, to: string, via: boolean) => {
            if (from === to) return;
            const key = `${from}>${to}`;
            if (directions.has(key)) return;
            directions.set(key, { from, to, via });
        };

        for (const model of models) {
            add(model.from, model.to, false);
        }
        const inbound = models.filter((model) => model.to === "en");
        const outbound = models.filter((model) => model.from === "en");
        for (const source of inbound) {
            for (const target of outbound) {
                add(source.from, target.to, true);
            }
        }

        if (directions.size === 0) {
            directionsEl.add(p(t("暂无可用方向")));
            return;
        }

        for (const direction of directions.values()) {
            const names = new Map(
                getLansName([direction.from, direction.to]).map((i) => [
                    i.lan,
                    i.text,
                ]),
            );
            const label = `${names.get(direction.from) ?? direction.from} → ${
                names.get(direction.to) ?? direction.to
            }${direction.via ? ` · ${t("组合")}` : ""}`;
            directionsEl.add(txt(label));
        }
    };

    const refreshModels = async () => {
        modelsEl.clear();
        try {
            const data = await renderInvoke("bergamot_models", []);
            renderDirections(data.models);
            if (!data.runtime) {
                modelsEl.add(p(t("运行时未下载")));
            }
            if (data.models.length === 0) {
                modelsEl.add(p(t("暂无已下载模型")));
                return;
            }
            for (const model of data.models) {
                const names = new Map(
                    getLansName([model.from, model.to]).map((i) => [
                        i.lan,
                        i.text,
                    ]),
                );
                modelsEl.add(
                    view("x")
                        .class(Class.gap)
                        .style({ alignItems: "center" })
                        .add([
                            txt(
                                `${names.get(model.from) ?? model.from} → ${
                                    names.get(model.to) ?? model.to
                                }`,
                            ),
                            txt(
                                `${model.version} · ${(
                                    model.size / 1e6
                                ).toFixed(1)}MB`,
                            ).style({ opacity: 0.6 }),
                            model.bundled
                                ? txt(t("已内置")).class("pun-pill").style({
                                      fontSize: "12px",
                                      padding: "2px 8px",
                                  })
                                : button(txt(t("删除"))).on(
                                      "click",
                                      async () => {
                                          if (
                                              !(await confirm(
                                                  t("确定删除这个模型？"),
                                              ))
                                          )
                                              return;
                                          await renderInvoke(
                                              "bergamot_remove_model",
                                              [
                                                  {
                                                      from: model.from,
                                                      to: model.to,
                                                  },
                                              ],
                                          );
                                          await refreshModels();
                                          await refreshStatus();
                                      },
                                  ),
                        ]),
                );
            }
        } catch (error) {
            directionsEl.clear();
            directionsEl.add(p(t("暂无可用方向")));
            modelsEl.add(p(`${t("检查失败")} ${String(error)}`));
        }
    };

    let busy = false;
    const setBusy = (value: boolean) => {
        busy = value;
        download.el.disabled = value;
        clearBtn.el.disabled = value;
        from.el.disabled = value;
        to.el.disabled = value;
    };

    from.on("input", () => {
        resetProgress();
        void refreshStatus();
    });
    to.on("input", () => {
        resetProgress();
        void refreshStatus();
    });

    download.on("click", async () => {
        setBusy(true);
        resetProgress();
        setStatus(t("下载中..."));
        try {
            await renderInvoke("bergamot_download", [
                { from: from.gv, to: to.gv },
            ]);
            setBar(1);
            await refreshModels();
            setStatus(t("下载完成"));
        } catch (error) {
            setStatus(`${t("下载失败")}：${formatIpcError(error)}`);
        } finally {
            setBusy(false);
        }
    });

    clearBtn.on("click", async () => {
        if (!(await confirm(t("确定清除已下载的 Firefox 本地模型？")))) return;
        setBusy(true);
        try {
            await renderInvoke("bergamot_clear", []);
            resetProgress();
            await refreshStatus();
            await refreshModels();
        } catch (error) {
            setStatus(`${t("下载失败")}：${formatIpcError(error)}`);
        } finally {
            setBusy(false);
        }
    });

    const content = view("y")
        .class(Class.gap)
        .style({
            width: "min(760px, 92vw)",
            maxHeight: "80vh",
            overflow: "auto",
        })
        .add([
            view("x")
                .class(Class.gap)
                .style({ alignItems: "center" })
                .add([from, to, download]),
            p(
                t(
                    "模型是单向的，双向使用请分别下载两个方向；非英语语言对会经英语中转，需要下载两段模型",
                ),
            ).style({ opacity: 0.6 }),
            barTrack,
            status,
            txt(t("已下载模型支持的方向"), true),
            directionsEl,
            txt(t("已下载模型"), true),
            modelsEl,
            view("x").add([clearBtn]),
        ]);

    onBergamotProgress = updateProgress;
    d.el.addEventListener("close", () => {
        if (onBergamotProgress === updateProgress) {
            onBergamotProgress = undefined;
        }
        d.el.remove();
    });

    dialogB(
        d,
        [content],
        () => undefined,
        () => undefined,
    );
    d.el.showModal();
    void refreshStatus();
    void refreshModels();
}

function ocrEl() {
    const ocrModels: Record<
        string,
        {
            url: string;
            name: string;
            desc?: string;
            supportLang: string[];
            accuracy?: "high" | "low";
            speed?: "fast" | "slow";
            optimize?: {
                space: boolean;
            };
        }
    > = {
        v6_tiny: {
            url: "ppocr_v6_tiny.zip",
            name: "v6 tiny",
            desc: "paddle OCR v6 tiny",
            supportLang: ["zh-HANS", "en"],
            accuracy: "low",
            speed: "fast",
            optimize: {
                space: false,
            },
        },
        v6_small: {
            url: "ppocr_v6_small.zip",
            name: "v6 small",
            desc: "paddle OCR v6 small",
            supportLang: ["*"],
            accuracy: "low",
            speed: "fast",
            optimize: {
                space: false,
            },
        },
        v6_medium: {
            url: "ppocr_v6_medium.zip",
            name: "v6 medium",
            desc: "paddle OCR v6 medium",
            supportLang: ["*"],
            accuracy: "high",
            speed: "slow",
            optimize: {
                space: false,
            },
        },
        standard_v5_mobile: {
            url: "ppocr_v5_mobile.zip",
            name: "标准版v5",
            desc: "paddle OCR v5 mobile",
            supportLang: ["zh-HANS", "zh-HANT", "en", "ja"],
            accuracy: "high",
            speed: "fast",
            optimize: {
                space: false,
            },
        },
        standard_v5_server: {
            url: "ppocr_v5_server.zip",
            name: "标准版v5 max",
            desc: "paddle OCR v5 server",
            supportLang: ["zh-HANS", "zh-HANT", "en", "ja"],
            accuracy: "high",
            speed: "slow",
            optimize: {
                space: false,
            },
        },
        ch: {
            url: "ch_v4_doc.zip",
            name: "中英混合（高精度）",
            supportLang: ["zh-HANS", "zh-HANT", "en"],
            accuracy: "high",
            speed: "slow",
        },
        fast_ch: {
            url: "ch.zip",
            name: "中英混合（快速）",
            supportLang: ["zh-HANS", "en"],
        },
        en: { url: "en.zip", name: "英文", supportLang: ["en"] },
        chinese_cht: {
            url: "chinese_cht.zip",
            name: "中文繁体",
            supportLang: ["zh-HANT"],
        },
        korean: { url: "korean.zip", name: "韩文", supportLang: ["ko"] },
        japan: { url: "japan.zip", name: "日文", supportLang: ["ja"] },
        te: { url: "te.zip", name: "泰卢固文", supportLang: ["te"] },
        ka: { url: "ka.zip", name: "卡纳达文", supportLang: ["ka"] },
        ta: { url: "ta.zip", name: "泰米尔文", supportLang: ["ta"] },
        latin: {
            url: "latin.zip",
            name: "拉丁文",
            supportLang: [
                "af",
                "az",
                "bs",
                "cs",
                "cy",
                "da",
                "de",
                "es",
                "et",
                "fr",
                "ga",
                "hr",
                "hu",
                "id",
                "is",
                "it",
                "ku",
                "la",
                "lt",
                "lv",
                "mi",
                "ms",
                "mt",
                "nl",
                "no",
                "oc",
                "pi",
                "pl",
                "pt",
                "ro",
                "sr-Latn",
                "sk",
                "sl",
                "sq",
                "sv",
                "sw",
                "tl",
                "tr",
                "uz",
                "vi",
                "fr",
                "de",
            ],
        },
        arabic: {
            url: "arabic.zip",
            name: "阿拉伯字母",
            supportLang: ["ar", "fa", "ug", "ur"],
        },
        cyrillic: {
            url: "cyrillic.zip",
            name: "斯拉夫字母",
            supportLang: [
                "ru",
                "sr-Cyrl",
                "be",
                "bg",
                "uk",
                "mn",
                "abq",
                "ady",
                "kbd",
                "ava",
                "dar",
                "inh",
                "che",
                "lbe",
                "lez",
                "tab",
            ],
        },
        devanagari: {
            url: "devanagari.zip",
            name: "梵文字母",
            supportLang: [
                "hi",
                "mr",
                "ne",
                "bh",
                "mai",
                "ang",
                "bho",
                "mah",
                "sck",
                "new",
                "gom",
                "sa",
                "bgc",
            ],
        },
    };

    const langMap: Record<string, string> = {
        pi: "巴利语",
        abq: "阿布哈兹语",
        ady: "阿迪格语",
        kbd: "卡巴尔达语",
        ava: "阿瓦尔语",
        dar: "达尔格瓦语",
        inh: "印古什语",
        che: "车臣语",
        lbe: "列兹金语",
        lez: "雷兹语",
        tab: "塔巴萨兰语",
        bh: "比哈里语",
        ang: "古英语",
        mah: "马拉提语",
        sck: "西卡语",
        new: "尼瓦尔语",
        gom: "孔卡尼语",
        bgc: "哈尔穆克语",
    };

    const configPath = renderSendSync("userDataPath", []);

    const defaultOcr: setting["离线OCR"][0] = {
        id: defaultOcrId,
        name: "默认",
        detPath: "",
        recPath: "",
        dicPath: "",
        scripts: ["zh-HANS", "en"],
        accuracy: "low",
        speed: "fast",
    };

    const mainEl = sortList<setting["离线OCR"][0]>(
        (v) => v.name,
        (_item, dialog) => {
            const { promise, resolve } = Promise.withResolvers<typeof _item>();
            const xxxid = crypto.randomUUID().slice(0, 7);

            const item =
                _item ||
                ({
                    id: xxxid,
                    name: "",
                    detPath: "",
                    recPath: "",
                    dicPath: "",
                    scripts: [],
                    accuracy: "low",
                    speed: "fast",
                    optimize: {
                        space: true,
                    },
                } satisfies setting["离线OCR"][0]);

            const nameEl = input().sv(item.name);
            const detPathEl = xPath(false).sv(item.detPath);
            const recPathEl = xPath(false).sv(item.recPath);
            const dicPathEl = xPath(false).sv(item.dicPath);
            const scriptsEl = input()
                .bindGet((el) => el.value.split(",").map((i) => i.trim()))
                .bindSet((v: string[], el) => {
                    el.value = v.join(", ");
                })
                .sv(item.scripts);

            const accuracyEl = select<setting["离线OCR"][0]["accuracy"]>([
                { value: "low", name: "低精度" },
                { value: "high", name: "高精度" },
            ]).sv(item.accuracy);
            const speedEl = select<setting["离线OCR"][0]["speed"]>([
                { value: "fast", name: "快速" },
                { value: "slow", name: "慢速" },
            ]).sv(item.speed);
            const optimizeSpaceEl = label([xSwitch(), "空格优化"]).sv(
                item.optimize?.space ?? true,
            );

            const downloadEl = view("y").add(
                button(iconEl("down")).on("click", () => {
                    downloadEl.clear().add(
                        getOcrList(async (i, p, download) => {
                            if (download) {
                                const pro = createDownloadProgressBar();
                                const statusEl = txt(t("下载中...")).style({
                                    fontSize: "12px",
                                    opacity: 0.78,
                                });
                                downloadEl.clear().add([pro, statusEl]);
                                try {
                                    try {
                                        fs.rmdirSync(p);
                                    } catch (error) {}
                                    const b =
                                        await downloadGitHubAssetWithMirrors(
                                            `xushengfeng/eSearch-OCR/releases/download/4.0.0/${ocrModels[i].url}`,
                                            (percent) => {
                                                pro.sv(percent);
                                                statusEl.sv(
                                                    `${t("下载中...")} ${Math.floor(percent * 100)}%`,
                                                );
                                            },
                                        );
                                    await unzip(b, p);
                                    downloadEl.clear();
                                    setValue(p);
                                } catch (error) {
                                    const msg =
                                        error instanceof Error
                                            ? error.message
                                            : String(error);
                                    downloadEl.clear().add([
                                        txt(`${t("下载失败")}：${msg}`).style({
                                            color: "var(--danger)",
                                            fontSize: "12.5px",
                                        }),
                                    ]);
                                }
                            } else {
                                setValue(p);
                            }
                            function setValue(p: string) {
                                const paths = getDownloadOcrPaths(p);
                                if (nameEl.gv === "") {
                                    nameEl.sv(t(ocrModels[i].name));
                                }
                                detPathEl.sv(paths.detPath);
                                recPathEl.sv(paths.recPath);
                                dicPathEl.sv(paths.dicPath);
                                scriptsEl.sv(ocrModels[i].supportLang);
                                accuracyEl.sv(ocrModels[i].accuracy ?? "low");
                                speedEl.sv(ocrModels[i].speed ?? "fast");
                                optimizeSpaceEl.sv(
                                    ocrModels[i].optimize?.space ?? true,
                                );
                            }
                        }),
                    );
                }),
            );

            dialogB(
                dialog,
                [
                    nameEl,
                    downloadEl,
                    xGroup("y").add([
                        view().add(["检测模型（det）", ele("br"), detPathEl]),
                        view().add(["识别模型（rec）", ele("br"), recPathEl]),
                        view().add(["识别字典（.txt）", ele("br"), dicPathEl]),
                        view().add(["语言字符", ele("br"), scriptsEl]),
                        view().add(["精度", ele("br"), accuracyEl]),
                        view().add(["速度", ele("br"), speedEl]),
                        view().add([optimizeSpaceEl]),
                    ]),
                ],
                () => resolve(null),
                () =>
                    resolve({
                        id: item.id,
                        name: nameEl.gv || `${t("新模型")}${xxxid}`,
                        detPath: detPathEl.gv,
                        recPath: recPathEl.gv,
                        dicPath: dicPathEl.gv,
                        scripts: scriptsEl.gv,
                        accuracy: accuracyEl.gv,
                        speed: speedEl.gv,
                        optimize: {
                            space: optimizeSpaceEl.gv,
                        },
                    }),
            );

            return promise;
        },
    );

    function getOcrList(
        click: (id: string, p: string, download: boolean) => void,
    ) {
        const ocrListEl = view("y")
            .style({ overflow: "auto", maxHeight: "200px", width: baseWidth })
            .class(Class.gap);
        for (const i in ocrModels) {
            const desc = p();
            const lans = view("x", "wrap").style({
                "column-gap": "16px",
            });
            const pa = path.join(configPath, "models", i);
            const exists = fs.existsSync(pa);
            const downloadButton = button(exists ? "重新下载" : "下载").on(
                "click",
                () => {
                    click(i, pa, true);
                },
            );
            ocrListEl.add(
                view("y").add([
                    view("x", "wrap")
                        .class(Class.gap)
                        .add([
                            button(ocrModels[i].name).on("click", () => {
                                desc.sv(ocrModels[i].desc);
                                lans.clear().add(
                                    ocrModels[i].supportLang.map((i) =>
                                        i in langMap
                                            ? txt(langMap[i])
                                            : txt(displayLan.of(i), true),
                                    ),
                                );
                            }),
                            downloadButton,
                            exists
                                ? button("使用").on("click", () =>
                                      click(i, pa, false),
                                  )
                                : null,
                        ])
                        .style({ "align-items": "center" }),
                    desc,
                    lans,
                ]),
            );
        }
        return ocrListEl;
    }

    function getDownloadOcrPaths(p: string) {
        const stat = fs.statSync(p);
        if (stat.isDirectory()) {
            const files = fs.readdirSync(p);
            const downPath = path.join(p, files[0]);
            if (fs.statSync(downPath).isDirectory()) {
                return pareOcrPaths(
                    fs.readdirSync(downPath).map((i) => path.join(downPath, i)),
                );
            }
            return pareOcrPaths(files.map((i) => path.join(p, i)));
        }
        const files = fs.readdirSync(path.join(p, "../"));
        return pareOcrPaths(files.map((i) => path.join(p, "../", i)));
    }
    function pareOcrPaths(paths: string[]) {
        const l = {
            detPath: "",
            recPath: "",
            dicPath: "",
        };
        for (const path of paths) {
            if (path.split("/").at(-1)?.includes("det")) {
                l.detPath = path;
            } else if (path.split("/").at(-1)?.includes("rec")) {
                l.recPath = path;
            } else {
                l.dicPath = path;
            }
        }
        return l;
    }
    const el = xGroup("y");

    return el
        .class(blockSetting)
        .add([
            mainEl.on("input", () =>
                el.el.dispatchEvent(new CustomEvent("input")),
            ),
        ])
        .bindGet(() => [defaultOcr, ...mainEl.gv])
        .bindSet((v: setting["离线OCR"]) => {
            mainEl.sv(v.filter((i) => i.id !== defaultOcrId));
        });
}

function unzip(b: Buffer, targetDir: string) {
    if (!yauzl) yauzl = require("yauzl");
    const p = Promise.withResolvers<void>();
    yauzl!.fromBuffer(b, { lazyEntries: true }, (err, zipfile) => {
        if (err) {
            p.reject(err);
            return;
        }
        zipfile.readEntry();
        zipfile.on("entry", (entry) => {
            const filePath = path.join(targetDir, entry.fileName);
            if (/\/$/.test(entry.fileName)) {
                fs.mkdirSync(filePath, {
                    recursive: true,
                });
                zipfile.readEntry();
            } else {
                zipfile.openReadStream(entry, (err, readStream) => {
                    if (err) {
                        p.reject(err);
                        return;
                    }
                    fs.mkdirSync(path.dirname(filePath), { recursive: true });
                    const writeStream = fs.createWriteStream(filePath);
                    readStream.pipe(writeStream);
                    writeStream.on("finish", () => {
                        zipfile.readEntry();
                    });
                });
            }
        });
        zipfile.on("end", () => {
            zipfile.close();
            p.resolve();
        });
    });
    return p.promise;
}

function hotkeyP(icon: IconType | "" = "") {
    const h = hotkey();
    const el = xGroup()
        .add([icon ? view().add(iconEl(icon)) : "", h])
        .bindGet(() => h.gv)
        .bindSet((v: string) => h.sv(v));
    h.on("input", () => el.el.dispatchEvent(new CustomEvent("input")));
    return el;
}
function hotkeyX(
    x: [keyof setting["快捷键"], "1"] | [功能, "2"],
    icon: IconType | "" = "",
) {
    const h = hotkey();
    let applied = "";
    let tipTimer: ReturnType<typeof setTimeout> | undefined;
    const statusTip = txt("").style({
        fontSize: "12px",
        fontWeight: 500,
        whiteSpace: "nowrap",
        display: "none",
    });
    function showStatus(text: string, ok: boolean) {
        clearTimeout(tipTimer);
        statusTip.sv(text).style({
            display: "",
            color: ok ? "#10b981" : "#ef4444",
        });
        if (ok) {
            tipTimer = setTimeout(() => {
                statusTip.style({ display: "none" });
            }, 2200);
        }
    }
    const el = xGroup()
        .style({ alignItems: "center" })
        .add([icon ? view().add(iconEl(icon)) : "", statusTip, h])
        .bindGet(() => h.gv)
        .bindSet((v: string) => {
            applied = v ?? "";
            h.sv(applied);
        });
    h.on("input", () => {
        const next = h.gv;
        const arg =
            x[1] === "1"
                ? renderSendSync("hotkey", ["快捷键", x[0], next])
                : renderSendSync("hotkey", ["快捷键2", x[0], next]);
        if (arg) {
            applied = next;
            el.el.title = "";
            if (next) showStatus(t("已生效"), true);
            else statusTip.style({ display: "none" });
        } else {
            h.sv(applied);
            el.el.title = t("快捷键注册失败，可能被其他程序占用");
            showStatus(t("已被占用，请换键"), false);
        }
        el.el.dispatchEvent(new CustomEvent("input"));
    });
    return el;
}

function getLansName(l: string[]) {
    const lansName = l.map((i) => ({
        text: i === "auto" ? t("自动") : (displayLan.of(i) ?? i),
        lan: i,
    }));
    // todo 额外翻译其他少见的语言
    return lansName.toSorted((a, b) => a.text.localeCompare(b.text, mainLan));
}

function getIconColor(hex: string) {
    try {
        return hexToCSSFilter(hex).filter.replace(";", "");
    } catch (error) {
        return "none";
    }
}

function githubUrl(_path: string, _type: GithubUrlType | "auto" = "auto") {
    const url = renderSendSync("githubUrl", [_path, _type]);
    if (url) return url;
    if (_type === "api")
        return `https://api.github.com/${_path.replace(/^\//, "")}`;
    if (_type === "base")
        return `https://github.com/${_path.replace(/^\//, "")}`;
    return _path;
}

function isDarkMode() {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function jumpToPage(pageIndex: number) {
    searchI.sv("");
    searchI.el.classList.remove("has-value");
    searchClearBtn.style({ display: "none" });
    searchCountBadge.style({ display: "none" });
    sideBarG.set(String(pageIndex));
    syncNavGlassPill();
    void showPage(main.at(pageIndex));
}

type LiquidGlassLabConfig = {
    blur: number;
    sat: number;
    rim: "soft" | "standard" | "crisp";
    sheen: boolean;
    motion: "spring" | "snappy" | "reduced";
    customBlur: boolean;
};

const LG_LAB_STORAGE_KEY = "pun_lg_lab";
const PRESET_STORAGE_KEY = "pun_preset";

const DEFAULT_LG_LAB: LiquidGlassLabConfig = {
    blur: 20,
    sat: 185,
    rim: "standard",
    sheen: true,
    motion: "spring",
    customBlur: false,
};

let activeLgLab: LiquidGlassLabConfig = { ...DEFAULT_LG_LAB };
let syncLgLabPreview: (() => void) | null = null;
let cleanupHotkeyTester: (() => void) | null = null;

function loadLiquidGlassLab(): LiquidGlassLabConfig {
    const raw = safeJSONParse<Partial<LiquidGlassLabConfig>>(
        localStorage.getItem(LG_LAB_STORAGE_KEY),
        {},
    );
    const blur =
        typeof raw.blur === "number" && Number.isFinite(raw.blur)
            ? Math.max(0, Math.min(42, Math.round(raw.blur)))
            : DEFAULT_LG_LAB.blur;
    const sat =
        typeof raw.sat === "number" && Number.isFinite(raw.sat)
            ? Math.max(100, Math.min(240, Math.round(raw.sat)))
            : DEFAULT_LG_LAB.sat;
    const rim: LiquidGlassLabConfig["rim"] =
        raw.rim === "soft" || raw.rim === "standard" || raw.rim === "crisp"
            ? raw.rim
            : DEFAULT_LG_LAB.rim;
    const motion: LiquidGlassLabConfig["motion"] =
        raw.motion === "spring" ||
        raw.motion === "snappy" ||
        raw.motion === "reduced"
            ? raw.motion
            : DEFAULT_LG_LAB.motion;
    const sheen =
        typeof raw.sheen === "boolean" ? raw.sheen : DEFAULT_LG_LAB.sheen;
    const customBlur =
        typeof raw.customBlur === "boolean"
            ? raw.customBlur
            : DEFAULT_LG_LAB.customBlur;
    return { blur, sat, rim, sheen, motion, customBlur };
}

function applyLiquidGlassLab(cfg: LiquidGlassLabConfig, save = true) {
    activeLgLab = { ...cfg };
    if (save) {
        try {
            localStorage.setItem(
                LG_LAB_STORAGE_KEY,
                JSON.stringify(activeLgLab),
            );
        } catch {}
    }
    if (activeLgLab.customBlur) {
        document.documentElement.style.setProperty(
            "--lg-blur",
            `blur(${activeLgLab.blur}px) saturate(${activeLgLab.sat}%)`,
        );
    } else {
        document.documentElement.style.removeProperty("--lg-blur");
    }
    document.body.dataset.lgSheen = activeLgLab.sheen ? "on" : "off";
    document.body.dataset.lgMotion = activeLgLab.motion;
    document.body.dataset.lgRim = activeLgLab.rim;
    syncLgLabPreview?.();
}

async function exportConfigBackup() {
    try {
        const savedPath = await renderInvoke("setting_export_config", []);
        if (savedPath) {
            showToast(
                `${t("已导出配置备份")}：${path.basename(savedPath)}`,
                "success",
            );
        }
    } catch (error) {
        showToast(
            `${t("导出配置失败")}：${error instanceof Error ? error.message : String(error)}`,
            "error",
        );
    }
}

async function importConfigBackup() {
    const ok = await confirm(
        t("导入配置将覆盖当前设置并重新加载设置页面，确定继续吗？"),
    );
    if (!ok) return;
    try {
        const res = await renderInvoke("setting_import_config", []);
        if (res.canceled) return;
        if (res.ok) {
            showToast(
                res.count
                    ? `${t("已导入配置")} (${res.count})，${t("正在重新加载...")}`
                    : t("已导入配置，正在重新加载..."),
                "success",
            );
            setTimeout(() => location.reload(), 450);
        } else {
            showToast(
                `${t("导入配置失败")}：${res.error || t("无效的配置文件")}`,
                "error",
            );
        }
    } catch (error) {
        showToast(
            `${t("导入配置失败")}：${error instanceof Error ? error.message : String(error)}`,
            "error",
        );
    }
}

type WorkflowPresetId = "office" | "reading" | "design" | "eco";

type WorkflowPresetConfig = {
    id: WorkflowPresetId;
    name: string;
    desc: string;
    icon: IconType;
    applySettings: () => void;
    labPatch?: Partial<LiquidGlassLabConfig>;
};

const PRESET_CONFIGS: WorkflowPresetConfig[] = [
    {
        id: "office",
        name: "极速办公",
        desc: "自动复制 OCR · 智能识别元素 · 保存并复制",
        icon: "ocr",
        applySettings: () => {
            setSet("主页面.自动复制OCR", true);
            setSet("框选.识别窗口元素", true);
            setSet("框选.动画", true);
            setSet("保存.默认格式", "png");
            setSet("保存.保存并复制", true);
        },
    },
    {
        id: "reading",
        name: "阅读翻译",
        desc: "段落排版识别 · 离线 OCR 兜底 · 译为简体中文",
        icon: "translate",
        applySettings: () => {
            setSet("主页面.自动复制OCR", true);
            setSet("OCR.识别段落", true);
            setSet("OCR.离线切换", true);
            setSet("屏幕翻译.语言.to", "zh-Hans");
        },
    },
    {
        id: "design",
        name: "设计取色",
        desc: "光标参考线 · PNG 无损 · 关闭吸附直选像素",
        icon: "shapes",
        applySettings: () => {
            setSet("框选.参考线.光标", true);
            setSet("保存.默认格式", "png");
            setSet("框选.识别窗口元素", false);
            setSet("框选.动画", false);
        },
    },
    {
        id: "eco",
        name: "性能省电",
        desc: "关闭选区动画 · 极简无动画 · 关闭卡片微光",
        icon: "concise",
        applySettings: () => {
            setSet("框选.动画", false);
        },
        labPatch: {
            motion: "reduced",
            sheen: false,
        },
    },
];

function applyWorkflowPreset(id: WorkflowPresetId) {
    const preset = PRESET_CONFIGS.find((p) => p.id === id);
    if (!preset) return;
    preset.applySettings();
    if (preset.labPatch) {
        applyLiquidGlassLab({ ...activeLgLab, ...preset.labPatch }, true);
    }
    try {
        localStorage.setItem(PRESET_STORAGE_KEY, id);
    } catch {}
    renderSend("reloadMainFromSetting", []);
    if (!searchI.gv) {
        const curPage = main.at(Number(sideBarG.get())) ?? main[0];
        void showPage(curPage);
    }
    showToast(`${t("已切换场景预设")}: ${t(preset.name)}`, "success");
}

function buildLiquidGlassLab() {
    const rimLabels: Record<LiquidGlassLabConfig["rim"], string> = {
        soft: t("柔和"),
        standard: t("标准"),
        crisp: t("锐利"),
    };
    const motionLabels: Record<LiquidGlassLabConfig["motion"], string> = {
        spring: t("弹性物理"),
        snappy: t("干脆丝滑"),
        reduced: t("极简无动画"),
    };

    const previewModePill = txt("").class("pun-pill").style({
        fontSize: "11px",
    });
    const previewMeta = txt("").style({
        fontSize: "12px",
        color: cssColor.font.light,
        fontFamily: "var(--monospace)",
    });

    const blurVal = txt("").class("lg-lab-val");
    const satVal = txt("").class("lg-lab-val");

    const blurSlider = input("range")
        .attr({ min: "0", max: "42", step: "1" })
        .on("input", () => {
            const blur = Number(blurSlider.gv);
            applyLiquidGlassLab(
                { ...activeLgLab, blur, customBlur: true },
                true,
            );
        });

    const satSlider = input("range")
        .attr({ min: "100", max: "240", step: "5" })
        .on("input", () => {
            const sat = Number(satSlider.gv);
            applyLiquidGlassLab(
                { ...activeLgLab, sat, customBlur: true },
                true,
            );
        });

    const createSegmented = <T extends string>(
        name: string,
        options: { value: T; label: string }[],
        onChange: (value: T) => void,
    ) => {
        const g = radioGroup<T>(name);
        const wrap = view("x", "wrap").style({ gap: "6px" });
        for (const opt of options) {
            wrap.add(
                g
                    .new(opt.value, txt(opt.label, true))
                    .class(xselectClass, "lg-seg-item"),
            );
        }
        g.on(() => onChange(g.get()));
        return { wrap, set: (v: T) => g.set(v) };
    };

    const rimSeg = createSegmented<LiquidGlassLabConfig["rim"]>(
        "lg-lab-rim",
        [
            { value: "soft", label: rimLabels.soft },
            { value: "standard", label: rimLabels.standard },
            { value: "crisp", label: rimLabels.crisp },
        ],
        (rim) => applyLiquidGlassLab({ ...activeLgLab, rim }, true),
    );

    const motionSeg = createSegmented<LiquidGlassLabConfig["motion"]>(
        "lg-lab-motion",
        [
            { value: "spring", label: motionLabels.spring },
            { value: "snappy", label: motionLabels.snappy },
            { value: "reduced", label: motionLabels.reduced },
        ],
        (motion) => applyLiquidGlassLab({ ...activeLgLab, motion }, true),
    );

    const sheenSw = xSwitch().on("input", () => {
        applyLiquidGlassLab({ ...activeLgLab, sheen: sheenSw.gv }, true);
    });

    const syncControls = () => {
        const modeLabel =
            lgModes.find((m) => m.id === activeLgMode)?.label ?? t("清透");
        previewModePill.sv(`${t("模式")} · ${modeLabel}`);
        previewMeta.sv(
            `${activeLgLab.customBlur ? `${activeLgLab.blur}px` : t("默认模糊")} · ${activeLgLab.sat}% · ${motionLabels[activeLgLab.motion]}`,
        );
        blurSlider.sv(String(activeLgLab.blur));
        blurVal.sv(`${activeLgLab.blur}px`);
        satSlider.sv(String(activeLgLab.sat));
        satVal.sv(`${activeLgLab.sat}%`);
        rimSeg.set(activeLgLab.rim);
        motionSeg.set(activeLgLab.motion);
        sheenSw.sv(activeLgLab.sheen);
    };

    syncLgLabPreview = syncControls;
    syncControls();

    const resetBtn = button(t("恢复默认参数"))
        .style({ height: "30px", fontSize: "12px", paddingInline: "12px" })
        .on("click", () => {
            applyLiquidGlassLab({ ...DEFAULT_LG_LAB }, true);
            showToast(t("已恢复液态玻璃默认参数"), "info");
        });

    return view("y")
        .class("lg-surface", "lg-lab-card")
        .style({ marginBottom: "18px" })
        .add([
            view("x", "wrap")
                .style({
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "10px",
                })
                .add([
                    view("y")
                        .style({ gap: "2px" })
                        .add([
                            txt(t("液态玻璃实验室"), true).style({
                                fontSize: "15.5px",
                                fontWeight: 700,
                            }),
                            comment(
                                t(
                                    "实时调校窗口折射模糊、高光描边与动效手感，所有改动立即生效",
                                ),
                            ),
                        ]),
                    resetBtn,
                ]),
            view()
                .class("lg-lab-preview")
                .add([
                    view("y")
                        .class("lg-lab-preview-glass")
                        .style({
                            flexDirection: "column",
                            alignItems: "flex-start",
                            gap: "6px",
                        })
                        .add([
                            view("x", "wrap")
                                .style({ alignItems: "center", gap: "8px" })
                                .add([
                                    txt(noI18n("Liquid Glass")).style({
                                        fontSize: "13.5px",
                                        fontWeight: 700,
                                    }),
                                    previewModePill,
                                ]),
                            previewMeta,
                        ]),
                ]),
            view("x")
                .class("lg-lab-row")
                .add([txt(t("玻璃模糊强度"), true), blurSlider, blurVal]),
            view("x")
                .class("lg-lab-row")
                .add([txt(t("玻璃折射饱和度"), true), satSlider, satVal]),
            view("x")
                .class("lg-lab-row")
                .add([txt(t("玻璃高光描边"), true), rimSeg.wrap]),
            view("x")
                .class("lg-lab-row")
                .add([txt(t("动效手感风格"), true), motionSeg.wrap]),
            view("x")
                .class("lg-lab-row")
                .add([txt(t("卡片微光掠过动效"), true), sheenSw]),
        ]);
}

function normalizeShortcutForCompare(raw?: string): string {
    if (!raw) return "";
    const aliasMap: Record<string, string> = {
        control: "ctrl",
        ctrl: "ctrl",
        command: "cmd",
        cmd: "cmd",
        meta: "cmd",
        super: "cmd",
        commandorcontrol: isMac ? "cmd" : "ctrl",
        cmdorctrl: isMac ? "cmd" : "ctrl",
        alt: "alt",
        option: "alt",
        shift: "shift",
        escape: "esc",
        esc: "esc",
        return: "enter",
        enter: "enter",
        space: "space",
        spacebar: "space",
    };
    const order = ["ctrl", "alt", "shift", "cmd"];
    const parts = raw
        .split("+")
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => aliasMap[p.toLowerCase()] ?? p.toLowerCase());
    const unique = Array.from(new Set(parts));
    const mods = order.filter((m) => unique.includes(m));
    const rest = unique.filter((k) => !order.includes(k)).sort();
    return [...mods, ...rest].join("+");
}

function buildHotkeyTester() {
    const modKeys = new Set(["Control", "Alt", "Shift", "Super", "Command"]);
    const modOrder = ["Control", "Alt", "Shift", "Super", "Command"];
    let listening = false;

    const comboEl = view("x")
        .class("lg-key-combo")
        .add(txt(t("点击此处开始按键测试"), true));
    const statusEl = view("x")
        .class("lg-key-status")
        .style({ display: "none" });
    const stageBtn = button(comboEl)
        .class("lg-key-stage")
        .style({ width: "100%", height: "auto" });

    function normalizeKeyFromEvent(e: KeyboardEvent): string {
        if (e.key === "Control" || e.key === "Alt" || e.key === "Shift") {
            return e.key;
        }
        if (e.key === "Meta" || e.key === "OS") {
            return isMac ? "Command" : "Super";
        }
        if (/^F([1-9]|1[0-9]|2[0-4])$/.test(e.key)) {
            return e.key;
        }
        if (e.code?.startsWith("Key") && e.code.length === 4) {
            return e.code.slice(3).toUpperCase();
        }
        if (e.code?.startsWith("Digit") && e.code.length === 6) {
            return e.code.slice(5);
        }
        return jsKey2ele(macKeyFomat(e.key));
    }

    function renderBadges(keys: string[]) {
        const displayKeys = keys.filter(Boolean).map((k) => {
            const info = jsKeyCodeDisplay(ele2jsKeyCode(k));
            return isMac ? (info.symble ?? info.primary) : info.primary;
        });
        comboEl.clear().add(displayKeys.map((k) => ele("kbd").add(noI18n(k))));
    }

    function findConflicts(comboRaw: string): string[] {
        const target = normalizeShortcutForCompare(comboRaw);
        if (!target) return [];
        const conflicts: string[] = [];

        const globalShortcuts = getSet("快捷键") || {};
        for (const [key, item] of Object.entries(globalShortcuts)) {
            const val = item?.key;
            if (val && normalizeShortcutForCompare(val) === target) {
                const label =
                    s[`快捷键.${key}.key` as SettingPath]?.name ?? key;
                conflicts.push(label);
            }
        }

        const toolShortcuts = getSet("工具快捷键") || {};
        for (const [key, val] of Object.entries(toolShortcuts)) {
            if (val && normalizeShortcutForCompare(val) === target) {
                const label =
                    s[`工具快捷键.${key}` as SettingPath]?.name ?? key;
                conflicts.push(`${t("工具栏")} · ${label}`);
            }
        }

        const globalToolShortcuts = getSet("全局工具快捷键") || {};
        for (const [key, val] of Object.entries(globalToolShortcuts)) {
            if (val && normalizeShortcutForCompare(val) === target) {
                const label =
                    s[`全局工具快捷键.${key}` as SettingPath]?.name ?? key;
                conflicts.push(`${t("全局工具")} · ${label}`);
            }
        }

        return Array.from(new Set(conflicts));
    }

    function onWindowKeyDown(e: KeyboardEvent) {
        if (!listening) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;

        if (
            e.key === "Escape" &&
            !e.ctrlKey &&
            !e.altKey &&
            !e.shiftKey &&
            !e.metaKey
        ) {
            stopListening();
            return;
        }

        const keys: string[] = [];
        if (e.ctrlKey) keys.push("Control");
        if (e.altKey) keys.push("Alt");
        if (e.shiftKey) keys.push("Shift");
        if (e.metaKey) keys.push(isMac ? "Command" : "Super");

        const k = normalizeKeyFromEvent(e);
        if (!modKeys.has(k)) {
            keys.push(k);
        }
        const unique = Array.from(new Set(keys.filter(Boolean)));
        const ordered = [
            ...modOrder.filter((m) => unique.includes(m)),
            ...unique.filter((item) => !modKeys.has(item)),
        ];
        renderBadges(ordered);

        if (!modKeys.has(k)) {
            const comboStr = ordered.join("+");
            const conflicts = findConflicts(comboStr);
            statusEl.style({ display: "flex" });
            statusEl.el.classList.toggle("conflict", conflicts.length > 0);
            statusEl.el.classList.toggle("clean", conflicts.length === 0);
            statusEl.clear().add([
                txt(
                    conflicts.length > 0
                        ? t("与「{name}」快捷键冲突").replace(
                              "{name}",
                              conflicts.join("、"),
                          )
                        : t("无冲突 · 可安全使用"),
                    true,
                ).style({ fontWeight: 600 }),
                txt(noI18n(comboStr)).style({
                    fontFamily: "var(--monospace)",
                    fontSize: "11.5px",
                    opacity: 0.75,
                }),
            ]);
        }
    }

    function stopListening() {
        listening = false;
        stageBtn.el.classList.remove("listening");
        window.removeEventListener("keydown", onWindowKeyDown, true);
        if (cleanupHotkeyTester === stopListening) {
            cleanupHotkeyTester = null;
        }
        if (!comboEl.el.querySelector("kbd")) {
            comboEl.clear().add(txt(t("点击此处开始按键测试"), true));
        }
    }

    function startListening() {
        cleanupHotkeyTester?.();
        listening = true;
        stageBtn.el.classList.add("listening");
        comboEl
            .clear()
            .add(txt(t("正在监听按键，请按下任意组合键（Esc 退出）..."), true));
        window.addEventListener("keydown", onWindowKeyDown, true);
        cleanupHotkeyTester = stopListening;
    }

    stageBtn.on("click", () => {
        if (listening) {
            stopListening();
        } else {
            startListening();
        }
    });

    return view("y")
        .class("lg-surface", "lg-key-tester")
        .style({ marginBottom: "18px" })
        .add([
            view("y")
                .style({ gap: "2px" })
                .add([
                    txt(t("快捷键实时测试与冲突检测"), true).style({
                        fontSize: "15.5px",
                        fontWeight: 700,
                    }),
                    comment(
                        t(
                            "点击下方测试区并按下任意组合键，实时查看键帽组合与当前快捷键冲突情况",
                        ),
                    ),
                ]),
            stageBtn,
            statusEl,
        ]);
}

function buildDashboardHero() {
    const clipKey = formatShortcutBadge(getSet("快捷键.截屏搜索")?.key || "F1");
    const quickKey = formatShortcutBadge(getSet("快捷键.快速截屏")?.key);
    const dingKey = formatShortcutBadge(getSet("快捷键.剪贴板贴图")?.key);
    const isDirectML = getSet("AI.运行后端") === "directml";
    const renderMode = getSet("渲染模式") || "d3d11";
    const renderModeLabels: Record<string, string> = {
        d3d11: "D3D11 固定渲染",
        igpu: "核显优先",
        dgpu: "独显优先",
        software: "兼容软渲染",
        auto: "系统自动",
    };
    const imgEngineId = getSet("以图搜图.引擎") || "bing";
    const imgEngineName =
        IMAGE_SEARCH_ENGINES.find((e) => e.id === imgEngineId)?.name ??
        "必应识图";

    const telemetryChips: { label: string; dot: string; pageIdx: number }[] = [
        {
            label: renderModeLabels[renderMode] ?? renderMode,
            dot: "#38bdf8",
            pageIdx: 2,
        },
        {
            label: isDirectML ? t("DirectML 显卡加速 OCR") : t("CPU 本地 OCR"),
            dot: "#10b981",
            pageIdx: 4,
        },
        {
            label: `${t("以图搜图")}: ${t(imgEngineName)}`,
            dot: "#8b5cf6",
            pageIdx: 11,
        },
        {
            label: t("查看截图历史"),
            dot: "#f59e0b",
            pageIdx: 1,
        },
    ];

    const quickItems: {
        icon: IconType;
        title: string;
        desc: string;
        badge?: string;
        gradient: string;
        onClick: () => void;
    }[] = [
        {
            icon: "rect_select",
            title: t("区域截图"),
            desc: t("智能窗口/控件识别与原地 OCR 翻译"),
            badge: clipKey,
            gradient: "linear-gradient(135deg, #2563eb, #06b6d4)",
            onClick: () => renderSend("setting_quick_action", ["clip"]),
        },
        {
            icon: "camera",
            title: t("全屏快截"),
            desc: t("一键抓取整屏并直入剪贴板"),
            badge: quickKey,
            gradient: "linear-gradient(135deg, #0891b2, #22d3ee)",
            onClick: () => renderSend("setting_quick_action", ["quick_clip"]),
        },
        {
            icon: "search",
            title: t("以图搜图"),
            desc: t("多引擎真图检索 · 支持拖入与粘贴"),
            badge: t("多引擎"),
            gradient: "linear-gradient(135deg, #7c3aed, #a855f7)",
            onClick: () => renderSend("setting_quick_action", ["image_search"]),
        },
        {
            icon: "record",
            title: t("超级录屏"),
            desc: t("鼠标平滑跟踪与关键帧演示录制"),
            badge: t("自动运镜"),
            gradient: "linear-gradient(135deg, #e11d48, #fb7185)",
            onClick: () => renderSend("setting_quick_action", ["super_record"]),
        },
        {
            icon: "ding",
            title: t("剪贴板贴图"),
            desc: t("将剪贴板图片置顶悬浮对比"),
            badge: dingKey,
            gradient: "linear-gradient(135deg, #d97706, #fbbf24)",
            onClick: () =>
                renderSend("setting_quick_action", ["ding_clipboard"]),
        },
        {
            icon: "translate",
            title: t("离线翻译模型"),
            desc: t("管理内置及多语种离线翻译包"),
            badge: t("免 API"),
            gradient: "linear-gradient(135deg, #059669, #34d399)",
            onClick: openBergamotDialog,
        },
    ];

    const quickToggles: {
        path: "框选.识别窗口元素" | "框选.动画" | "主页面.自动复制OCR";
        title: string;
        sub: string;
    }[] = [
        {
            path: "框选.识别窗口元素",
            title: t("智能窗口元素识别"),
            sub: t("悬停自动贴合按钮与卡片"),
        },
        {
            path: "框选.动画",
            title: t("选区平滑过渡"),
            sub: t("切换目标时丝滑跟随"),
        },
        {
            path: "主页面.自动复制OCR",
            title: t("OCR 自动复制"),
            sub: t("识别完成自动写入剪贴板"),
        },
    ];

    const cards = quickItems.map((item, idx) => {
        const card = button([
            view("x")
                .style({
                    width: "100%",
                    justifyContent: "space-between",
                    alignItems: "center",
                })
                .add([
                    view()
                        .class("q-icon", "pun-no-icon-box")
                        .style({ background: item.gradient })
                        .add(inlineIconEl(item.icon, 17)),
                    item.badge
                        ? ele("kbd")
                              .add(noI18n(item.badge))
                              .style({ fontSize: "10.5px" })
                        : "",
                ]),
            txt(item.title, true).style({
                fontSize: "14px",
                fontWeight: 650,
            }),
            txt(item.desc, true).style({
                fontSize: "11.5px",
                color: cssColor.font.light,
                lineHeight: "1.4",
            }),
        ])
            .class(quickGridCardClass, "lg-tile")
            .style({
                animation: `punCardIn 0.26s var(--ease-out-expo) ${idx * 34}ms both`,
            })
            .on("click", item.onClick);
        return card;
    });

    const toggleStrip = view()
        .style({
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
            gap: "8px",
        })
        .add(
            quickToggles.map((tg) => {
                const sw = input("checkbox").data({ xtype: "switch" });
                sw.el.checked = Boolean(getSet(tg.path));
                sw.on("change", () => {
                    const v = sw.el.checked;
                    setSet(tg.path, v);
                    showToast(
                        `${tg.title}: ${v ? t("已开启") : t("已关闭")}`,
                        "success",
                        1400,
                    );
                });
                const card = view("x")
                    .class(powerToggleCardClass, "lg-tile")
                    .style({ cursor: "pointer" })
                    .on("click", (e) => {
                        if (e.target === sw.el) return;
                        sw.el.checked = !sw.el.checked;
                        sw.el.dispatchEvent(new Event("change"));
                    })
                    .add([
                        view("y")
                            .style({ gap: "1px", minWidth: 0 })
                            .add([
                                txt(tg.title, true).style({
                                    fontSize: "12.5px",
                                    fontWeight: 600,
                                }),
                                txt(tg.sub, true).style({
                                    fontSize: "11px",
                                    color: cssColor.font.light,
                                }),
                            ]),
                        sw,
                    ]);
                return card;
            }),
        );

    const activePresetId = localStorage.getItem(PRESET_STORAGE_KEY);
    const presetSection = view("y")
        .style({ gap: "8px", marginTop: "2px" })
        .add([
            view("x")
                .style({
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                })
                .add([
                    txt(t("场景模式一键切换"), true).style({
                        fontSize: "12.5px",
                        fontWeight: 650,
                        color: cssColor.font.light,
                    }),
                ]),
            view()
                .class("lg-preset-grid")
                .add(
                    PRESET_CONFIGS.map((preset) => {
                        const isActive = activePresetId === preset.id;
                        return button([
                            view("x")
                                .style({
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    width: "100%",
                                    gap: "6px",
                                })
                                .add([
                                    view("x")
                                        .style({
                                            alignItems: "center",
                                            gap: "7px",
                                        })
                                        .add([
                                            inlineIconEl(preset.icon, 15),
                                            txt(t(preset.name), true).style({
                                                fontSize: "13.5px",
                                                fontWeight: 650,
                                            }),
                                        ]),
                                    isActive
                                        ? txt(t("当前"), true)
                                              .class("pun-pill")
                                              .style({
                                                  fontSize: "10px",
                                                  padding: "1px 7px",
                                              })
                                        : "",
                                ]),
                            txt(t(preset.desc), true).style({
                                fontSize: "11px",
                                color: cssColor.font.light,
                                lineHeight: "1.4",
                            }),
                        ])
                            .class(
                                "lg-preset-card",
                                "pun-no-icon-box",
                                ...(isActive ? ["active"] : []),
                            )
                            .style({ height: "auto" })
                            .on("click", () => applyWorkflowPreset(preset.id));
                    }),
                ),
        ]);

    const hero = view("y")
        .class(heroBannerClass, "lg-hero-surface")
        .add([
            view("x", "wrap")
                .style({
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "12px",
                })
                .add([
                    view("y")
                        .style({ gap: "5px" })
                        .add([
                            view("x")
                                .style({ alignItems: "center", gap: "8px" })
                                .add([
                                    view().class("pun-live-dot"),
                                    txt(
                                        noI18n(`${packageJson.name} Studio`),
                                    ).style({
                                        fontSize: "19px",
                                        fontWeight: 750,
                                        letterSpacing: "-0.02em",
                                    }),
                                    txt(
                                        noI18n(`v${packageJson.version}`),
                                    ).class("pun-pill"),
                                ]),
                            txt(
                                t(
                                    "1:1 高分屏零闪烁极速截屏 · 原地 OCR 与翻译 · 多引擎以图搜图",
                                ),
                            ).style({
                                fontSize: "12.5px",
                                color: cssColor.font.light,
                            }),
                        ]),
                    view("x", "wrap")
                        .style({ gap: "6px" })
                        .add(
                            telemetryChips.map((chip) =>
                                button([
                                    view().style({
                                        width: "6px",
                                        height: "6px",
                                        borderRadius: "999px",
                                        backgroundColor: chip.dot,
                                        boxShadow: `0 0 8px ${chip.dot}`,
                                        flexShrink: 0,
                                    }),
                                    txt(chip.label, true),
                                ])
                                    .class(telemetryChipClass, "lg-chip")
                                    .on("click", () =>
                                        jumpToPage(chip.pageIdx),
                                    ),
                            ),
                        ),
                ]),
            view()
                .style({
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
                    gap: "10px",
                })
                .add(cards),
            toggleStrip,
            presetSection,
        ]);
    return hero;
}

let refreshClipHistoryPage: (() => Promise<void>) | null = null;

function formatHistoryTime(ts: number): string {
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return t("刚刚");
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} ${t("分钟前")}`;
    const d = new Date(ts);
    const pad = (n: number) => String(n).padStart(2, "0");
    const today = new Date();
    if (
        d.getFullYear() === today.getFullYear() &&
        d.getMonth() === today.getMonth() &&
        d.getDate() === today.getDate()
    ) {
        return `${t("今天")} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024)
        return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function filePathToUrl(filePath: string): string {
    const normalized = filePath.replace(/\\/g, "/");
    return encodeURI(
        normalized.startsWith("/")
            ? `file://${normalized}`
            : `file:///${normalized}`,
    );
}

const historyActionLabel: Record<ClipHistoryAction, string> = {
    copy: "复制",
    save: "保存",
    ding: "贴图",
    ocr: "文字识别",
    search: "以图搜图",
    quick_clip: "全屏快截",
    long: "长截屏",
    other: "截图",
};

function openHistoryLightbox(item: ClipHistoryEntry) {
    const overlay = view("y").class("lg-lightbox").addInto();
    const closeLightbox = () => {
        window.removeEventListener("keydown", onEsc);
        overlay.remove();
    };
    const onEsc = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
            e.preventDefault();
            closeLightbox();
        }
    };
    window.addEventListener("keydown", onEsc);
    overlay.on("click", (e) => {
        if (e.target === overlay.el) closeLightbox();
    });

    const imgUrl = filePathToUrl(item.filePath);
    const modal = view("y")
        .class("lg-lightbox-card", "lg-surface")
        .add([
            view("x")
                .style({
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "10px",
                })
                .add([
                    view("x", "wrap")
                        .style({ alignItems: "center", gap: "8px" })
                        .add([
                            txt(t(historyActionLabel[item.action])).class(
                                "pun-pill",
                            ),
                            txt(`${item.width} × ${item.height}`).class(
                                "pun-pill",
                            ),
                            txt(formatBytes(item.sizeBytes)).class("pun-pill"),
                            txt(formatHistoryTime(item.createdAt)).style({
                                fontSize: "12px",
                                color: cssColor.font.light,
                            }),
                        ]),
                    button("×")
                        .style({
                            width: "32px",
                            height: "32px",
                            padding: "0",
                            fontSize: "18px",
                        })
                        .on("click", closeLightbox),
                ]),
            view()
                .class("lg-lightbox-stage")
                .add(
                    image(imgUrl, "preview").style({
                        maxWidth: "100%",
                        maxHeight: "66vh",
                        objectFit: "contain",
                        borderRadius: "12px",
                    }),
                ),
            view("x", "wrap")
                .style({ justifyContent: "center", gap: "8px" })
                .add([
                    button([inlineIconEl("copy", 14), txt(t("复制图片"), true)])
                        .class("pun-btn-primary", "pun-no-icon-box")
                        .style({
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                        })
                        .on("click", async () => {
                            const ok = await renderInvoke("clip_history_copy", [
                                item.id,
                            ]);
                            if (ok)
                                showToast(t("已复制截图到剪贴板"), "success");
                        }),
                    button([inlineIconEl("ding", 14), txt(t("贴图"), true)])
                        .class("pun-no-icon-box")
                        .style({
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                        })
                        .on("click", async () => {
                            const ok = await renderInvoke("clip_history_ding", [
                                item.id,
                            ]);
                            if (ok) showToast(t("已贴图到桌面"), "success");
                        }),
                    button([
                        inlineIconEl("search", 14),
                        txt(t("以图搜图"), true),
                    ])
                        .class("pun-no-icon-box")
                        .style({
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                        })
                        .on("click", async () => {
                            await renderInvoke("clip_history_search", [
                                item.id,
                            ]);
                            closeLightbox();
                        }),
                    button([inlineIconEl("ocr", 14), txt(t("提取文字"), true)])
                        .class("pun-no-icon-box")
                        .style({
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                        })
                        .on("click", async () => {
                            await renderInvoke("clip_history_ocr", [item.id]);
                            closeLightbox();
                        }),
                    button([inlineIconEl("save", 14), txt(t("另存为"), true)])
                        .class("pun-no-icon-box")
                        .style({
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                        })
                        .on("click", async () => {
                            const saved = await renderInvoke(
                                "clip_history_save_as",
                                [item.id],
                            );
                            if (saved) showToast(t("已保存"), "success");
                        }),
                ]),
        ]);
    overlay.add(modal);
}

function buildClipHistoryPage() {
    const wrap = view("y").style({ gap: "14px" });
    let allItems: ClipHistoryEntry[] = [];
    let activeFilter: "all" | ClipHistoryAction = "all";

    const countPill = txt(`0 ${t("张截图")}`).class("pun-pill");
    const sizePill = txt("0 KB").class("pun-pill");

    const filterDefs: { id: "all" | ClipHistoryAction; label: string }[] = [
        { id: "all", label: t("全部") },
        { id: "copy", label: t("复制") },
        { id: "save", label: t("保存") },
        { id: "ding", label: t("贴图") },
        { id: "quick_clip", label: t("全屏快截") },
        { id: "ocr", label: t("文字识别") },
        { id: "search", label: t("以图搜图") },
    ];
    const filterButtons = new Map<
        "all" | ClipHistoryAction,
        ReturnType<typeof button>
    >();

    const filterRow = view("x", "wrap").style({ gap: "6px" });
    for (const f of filterDefs) {
        const b = button(f.label)
            .class("lg-chip", "lg-hist-filter")
            .on("click", () => {
                activeFilter = f.id;
                for (const [id, btn] of filterButtons) {
                    btn.el.classList.toggle("active", id === activeFilter);
                }
                renderGrid();
            });
        if (f.id === "all") b.el.classList.add("active");
        filterButtons.set(f.id, b);
        filterRow.add(b);
    }

    const autoRecordSwitch = xSwitch().sv(getSet("截图历史.开启") ?? true);
    autoRecordSwitch.on("input", () => {
        const enabled = autoRecordSwitch.gv;
        setSet("截图历史.开启", enabled);
        showToast(
            `${t("自动记录截图历史")}: ${enabled ? t("已开启") : t("已关闭")}`,
            "success",
            1400,
        );
    });

    const maxHistoryNumber = xNumber(t("张"), {
        min: 10,
        max: 500,
        step: 10,
    }).sv(getSet("截图历史.最大数量") ?? 100);
    maxHistoryNumber.on("input", () => {
        const raw = maxHistoryNumber.gv;
        if (!Number.isFinite(raw)) return;
        const clamped = Math.max(10, Math.min(500, Math.round(raw)));
        setSet("截图历史.最大数量", clamped);
    });

    const historyPrefsRow = view("x", "wrap")
        .style({
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            paddingTop: "10px",
            borderTop: "1px solid var(--lg-hairline, var(--border-subtle))",
        })
        .add([
            view("x")
                .style({ alignItems: "center", gap: "10px" })
                .add([
                    txt(t("自动记录截图历史"), true).style({
                        fontSize: "13px",
                        fontWeight: 600,
                    }),
                    autoRecordSwitch,
                ]),
            view("x")
                .style({ alignItems: "center", gap: "10px" })
                .add([
                    txt(t("历史保留上限"), true).style({
                        fontSize: "13px",
                        fontWeight: 600,
                    }),
                    maxHistoryNumber,
                ]),
        ]);

    const toolbar = view("y")
        .class("lg-surface")
        .style({ padding: "14px 16px", gap: "12px" })
        .add([
            view("x", "wrap")
                .style({
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "10px",
                })
                .add([
                    view("x", "wrap")
                        .style({ alignItems: "center", gap: "8px" })
                        .add([countPill, sizePill]),
                    view("x", "wrap")
                        .style({ alignItems: "center", gap: "8px" })
                        .add([
                            button([
                                inlineIconEl("file", 14),
                                txt(t("打开文件夹"), true),
                            ])
                                .class("pun-no-icon-box")
                                .style({
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    height: "32px",
                                    fontSize: "12px",
                                })
                                .on("click", () =>
                                    renderSend("clip_history_open_dir", []),
                                ),
                            button([
                                inlineIconEl("reload", 14),
                                txt(t("刷新"), true),
                            ])
                                .class("pun-no-icon-box")
                                .style({
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    height: "32px",
                                    fontSize: "12px",
                                })
                                .on("click", () => void loadHistory()),
                            button([
                                inlineIconEl("close", 14),
                                txt(t("清空历史"), true),
                            ])
                                .class("pun-no-icon-box", "lg-hist-danger-btn")
                                .style({
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    height: "32px",
                                    fontSize: "12px",
                                })
                                .on("click", async () => {
                                    if (allItems.length === 0) return;
                                    const ok = await confirm(
                                        t(
                                            "确定清空全部截图历史记录及缓存图片吗？",
                                        ),
                                    );
                                    if (!ok) return;
                                    await renderInvoke(
                                        "clip_history_clear",
                                        [],
                                    );
                                    showToast(t("已清空截图历史"), "success");
                                    await loadHistory();
                                }),
                        ]),
                ]),
            filterRow,
            historyPrefsRow,
        ]);

    const gridWrap = view();

    function renderGrid() {
        gridWrap.clear();
        const filtered =
            activeFilter === "all"
                ? allItems
                : allItems.filter((i) => i.action === activeFilter);
        const totalBytes = allItems.reduce((acc, i) => acc + i.sizeBytes, 0);
        countPill.sv(`${allItems.length} ${t("张截图")}`);
        sizePill.sv(formatBytes(totalBytes));

        if (filtered.length === 0) {
            gridWrap.add(
                view("y")
                    .class("lg-surface")
                    .style({
                        padding: "46px 24px",
                        alignItems: "center",
                        justifyContent: "center",
                        textAlign: "center",
                        gap: "12px",
                    })
                    .add([
                        inlineIconEl("img", 36).style({ opacity: 0.72 }),
                        txt(
                            allItems.length === 0
                                ? t("暂无截图历史")
                                : t("该分类下暂无截图"),
                            true,
                        ).style({ fontSize: "15px", fontWeight: 650 }),
                        txt(
                            t(
                                "使用 F1 截图、全屏快截、复制、保存、贴图或 OCR 后，真实截图会自动收录在这里",
                            ),
                            true,
                        ).style({
                            fontSize: "12.5px",
                            color: cssColor.font.light,
                            maxWidth: "420px",
                        }),
                        button([
                            inlineIconEl("rect_select", 15),
                            txt(t("立即截一张"), true),
                        ])
                            .class("pun-btn-primary", "pun-no-icon-box")
                            .style({
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "7px",
                                marginTop: "4px",
                            })
                            .on("click", () =>
                                renderSend("setting_quick_action", ["clip"]),
                            ),
                    ]),
            );
            return;
        }

        const grid = view().class("lg-history-grid");
        for (const [idx, item] of filtered.entries()) {
            const imgUrl = filePathToUrl(item.filePath);
            const thumb = view()
                .class("lg-history-thumb")
                .attr({ title: t("点击查看大图预览") })
                .add(
                    image(imgUrl, "screenshot")
                        .attr({ decoding: "async" })
                        .class("lg-history-img"),
                )
                .on("click", () => openHistoryLightbox(item));

            const actionBtn = (
                icon: IconType,
                labelText: string,
                onClick: () => void,
                danger = false,
            ) =>
                button(inlineIconEl(icon, 14))
                    .class(
                        "pun-no-icon-box",
                        "lg-hist-icon-btn",
                        ...(danger ? ["danger"] : []),
                    )
                    .attr({ title: labelText })
                    .on("click", (e) => {
                        e.stopPropagation();
                        onClick();
                    });

            const card = view("y")
                .class("lg-tile", "lg-history-card")
                .style({
                    animation: `punCardIn 0.24s var(--ease-out-expo) ${Math.min(idx * 24, 200)}ms both`,
                })
                .add([
                    thumb,
                    view("y")
                        .style({ gap: "8px", padding: "10px 12px 12px" })
                        .add([
                            view("x")
                                .style({
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    gap: "6px",
                                })
                                .add([
                                    txt(
                                        t(historyActionLabel[item.action]),
                                    ).class("pun-pill"),
                                    txt(
                                        formatHistoryTime(item.createdAt),
                                    ).style({
                                        fontSize: "11.5px",
                                        color: cssColor.font.light,
                                    }),
                                ]),
                            view("x")
                                .style({
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    fontSize: "11px",
                                    color: cssColor.font.llight,
                                    fontFamily: "var(--monospace)",
                                })
                                .add([
                                    txt(`${item.width} × ${item.height}`),
                                    txt(formatBytes(item.sizeBytes)),
                                ]),
                            view("x")
                                .style({
                                    gap: "5px",
                                    justifyContent: "space-between",
                                })
                                .add([
                                    actionBtn(
                                        "copy",
                                        t("复制图片"),
                                        async () => {
                                            const ok = await renderInvoke(
                                                "clip_history_copy",
                                                [item.id],
                                            );
                                            if (ok)
                                                showToast(
                                                    t("已复制截图到剪贴板"),
                                                    "success",
                                                );
                                        },
                                    ),
                                    actionBtn(
                                        "ding",
                                        t("贴图到桌面"),
                                        async () => {
                                            const ok = await renderInvoke(
                                                "clip_history_ding",
                                                [item.id],
                                            );
                                            if (ok)
                                                showToast(
                                                    t("已贴图到桌面"),
                                                    "success",
                                                );
                                        },
                                    ),
                                    actionBtn("search", t("以图搜图"), () => {
                                        void renderInvoke(
                                            "clip_history_search",
                                            [item.id],
                                        );
                                    }),
                                    actionBtn("ocr", t("提取文字"), () => {
                                        void renderInvoke("clip_history_ocr", [
                                            item.id,
                                        ]);
                                    }),
                                    actionBtn("save", t("另存为"), async () => {
                                        const saved = await renderInvoke(
                                            "clip_history_save_as",
                                            [item.id],
                                        );
                                        if (saved)
                                            showToast(t("已保存"), "success");
                                    }),
                                    actionBtn(
                                        "close",
                                        t("删除"),
                                        async () => {
                                            await renderInvoke(
                                                "clip_history_delete",
                                                [item.id],
                                            );
                                            allItems = allItems.filter(
                                                (x) => x.id !== item.id,
                                            );
                                            renderGrid();
                                            showToast(
                                                t("已删除该截图"),
                                                "info",
                                            );
                                        },
                                        true,
                                    ),
                                ]),
                        ]),
                ]);
            grid.add(card);
        }
        gridWrap.add(grid);
    }

    async function loadHistory() {
        try {
            const list = await renderInvoke("clip_history_list", []);
            allItems = Array.isArray(list) ? list : [];
        } catch {
            allItems = [];
        }
        renderGrid();
    }

    refreshClipHistoryPage = loadHistory;
    wrap.add([toolbar, gridWrap]);
    void loadHistory();
    return wrap;
}

renderOn("clip_history_updated", () => {
    const curPage = main.at(Number(sideBarG.get()));
    if (curPage?.isClipHistory && refreshClipHistoryPage) {
        void refreshClipHistoryPage();
    }
});

let showPageSeq = 0;

async function showPage(page: (typeof main)[0] | undefined) {
    if (!page) {
        console.warn("Page not found");
        return;
    }
    const seq = ++showPageSeq;
    cleanupHotkeyTester?.();
    cleanupHotkeyTester = null;
    syncLgLabPreview = null;
    mainView.clear();
    mainViewP.el.scrollTop = 0;
    mainView.el.style.animation = "none";
    void mainView.el.offsetWidth;
    mainView.el.style.animation = "punPageFadeIn 0.24s var(--ease-out-expo)";
    const header = view("y")
        .style({ gap: "4px", marginBottom: "18px" })
        .add([
            ele("h1").add(noI18n(page.pageName)),
            page.desc ? comment(page.desc) : "",
        ]);
    mainView.add(header);
    if (page.isMemo) {
        mainView.add(buildDashboardHero());
    }
    if (page.isClipHistory) {
        mainView.add(buildClipHistoryPage());
        return;
    }
    if (page.isStyle) {
        mainView.add(buildLiquidGlassLab());
    }
    if (page.isHotkey) {
        mainView.add(buildHotkeyTester());
    }
    if (page.settings && page.settings.length > 0) {
        const card = view("y").class(settingCardClass, "lg-surface");
        for (const setting of page.settings) {
            card.add(renderSetting(setting));
        }
        mainView.add(card);
    }
    if (page.items) {
        for (const [secIdx, item] of page.items.entries()) {
            if (seq !== showPageSeq) return;
            const section = view("y")
                .class(settingSectionClass)
                .style({
                    animation: `punCardIn 0.22s var(--ease-out-expo) ${Math.min(secIdx * 32, 160)}ms both`,
                });
            const titleRow = view("y")
                .style({ gap: "2px", paddingInline: "4px" })
                .add([
                    ele("h2").add(noI18n(item.title)),
                    item.desc ? comment(item.desc) : "",
                ]);
            const card = view("y").class(settingCardClass, "lg-surface");
            for (const setting of item.settings) {
                card.add(renderSetting(setting));
            }
            section.add([titleRow, card]);
            mainView.add(section);
            // @ts-ignore
            await scheduler.yield();
        }
    }
    if (seq !== showPageSeq) return;
    if (page.isMemo) {
        const m = getSettingMem();
        if (m.length > 0) {
            const section = view("y").class(settingSectionClass);
            section.add([
                ele("h2")
                    .add(txt(t("最近调整的设置")))
                    .style({ paddingInline: "4px" }),
                (() => {
                    const card = view("y").class(
                        settingCardClass,
                        "lg-surface",
                    );
                    for (const setting of m) {
                        card.add(renderSetting(setting));
                    }
                    return card;
                })(),
            ]);
            mainView.add(section);
        }
    }
}

window.CSS.registerProperty({
    name: "--logo-blur",
    syntax: "<color>",
    inherits: false,
    initialValue: "transparent",
});

const updateLogClass = addClass(
    {},
    {
        h1: {
            fontSize: "1.4em",
            marginBlock: "0.5em 0.3em",
        },
        h2: {
            fontSize: "1.2em",
            position: "static",
            zIndex: "auto",
            background: "none",
            marginBlock: "0.5em 0.3em",
        },
        h3: {
            fontSize: "1.1em",
            marginBlock: "0.5em 0.3em",
        },
        "h4,h5,h6": {
            fontSize: "1em",
            marginBlock: "0.5em 0.3em",
        },
        "p,ul,ol": {
            marginBlock: "0.4em",
        },
        "ul,ol": {
            paddingInlineStart: "1.4em",
        },
    },
);

function about() {
    const el = view("y").style({
        alignItems: "center",
        gap: "14px",
        paddingBlock: "10px",
        textAlign: "center",
    });
    const logoEl = image(logo, noI18n("logo"))
        .style({
            width: "84px",
            height: "84px",
            borderRadius: "20px",
            transition:
                "transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), --logo-blur 0.4s",
            filter: "drop-shadow(var(--x) var(--y) 10px var(--logo-blur))",
        })
        .class(
            addClass(
                {},
                {
                    "&:hover": {
                        "--logo-blur": "rgba(255, 255, 255, 0.35)",
                        transform: "scale(1.06)",
                    },
                },
            ),
        )
        .on("mousemove", (e, el) => {
            const xx = (e.offsetX / el.el.offsetWidth - 0.5) * -2;
            const yy = (e.offsetY / el.el.offsetWidth - 0.5) * -2;
            el.style({ "--x": `${xx * 8}px`, "--y": `${yy * 8}px` });
        });
    const nameRow = view("x")
        .style({ alignItems: "center", gap: "10px", justifyContent: "center" })
        .add([
            txt(noI18n(packageJson.name)).style({
                fontSize: "22px",
                fontWeight: 700,
                letterSpacing: "-0.02em",
            }),
            txt(noI18n(`v${packageJson.version} 正式版`)).class("pun-pill"),
        ]);
    const version = button(t("检查更新"))
        .attr({ title: "点击检查更新" })
        .class(Class.click)
        .style({
            height: "30px",
            fontSize: "12.5px",
            borderRadius: "999px",
            paddingInline: "14px",
        })
        .on("click", async () => {
            version.el.textContent = t("检查中...");
            try {
                const res = await renderInvoke("fetchGithubReleases", []);
                version.el.textContent = t("检查更新");
                if (!res.ok) {
                    throw new Error(res.error);
                }
                const extractVer = (raw: string) =>
                    /(\d+(?:\.\d+)+)/.exec(raw || "")?.[1] ?? "";
                const cmpVer = (a: string, b: string) => {
                    const aa = a.split(".").map(Number);
                    const bb = b.split(".").map(Number);
                    const len = Math.max(aa.length, bb.length);
                    for (let idx = 0; idx < len; idx++) {
                        const x = aa[idx] ?? 0;
                        const y = bb[idx] ?? 0;
                        if (x > y) return 1;
                        if (x < y) return -1;
                    }
                    return 0;
                };
                const l = res.releases.filter(
                    (i) =>
                        !i.draft &&
                        Boolean(extractVer(i.tag_name) || extractVer(i.name)),
                );
                update.clear();
                if (l.length === 0) {
                    update.add(
                        view("y")
                            .style({ gap: "4px" })
                            .add([
                                p(t("已是最新版本"), true),
                                comment(`v${packageJson.version}`),
                            ]),
                    );
                    return;
                }
                for (const [i, r] of l.entries()) {
                    const div = xGroup("y");
                    const tags = xGroup("x").style({
                        alignItems: "center",
                    });
                    const b = (r.body || "").split("\n---").at(0) ?? "";
                    const pEl = document.createElement("p");
                    pEl.textContent = b;
                    pEl.style.whiteSpace = "pre-wrap";
                    const relVer = extractVer(r.name) || extractVer(r.tag_name);
                    const cmp = relVer
                        ? cmpVer(relVer, packageJson.version)
                        : 0;
                    div.add([
                        ele("h1")
                            .add(noI18n(r.name || r.tag_name))
                            .style({
                                fontFamily: "var(--monospace)",
                            }),
                        tags,
                        pEl,
                    ]);
                    update.add(div);

                    if (cmp <= 0) {
                        tags.add(txt(t("已是最新版本")));
                    } else if (i === 0) {
                        tags.add(txt("最新版本"));
                    }
                    const assets = r.assets.filter((item) =>
                        /\.(exe|dmg|zip|deb|AppImage|tar\.gz)$/i.test(
                            item.name,
                        ),
                    );
                    tags.add(
                        assets.map((item) =>
                            button(noI18n(`${t("点击下载")} ${item.name}`)).on(
                                "click",
                                () => {
                                    const downloadUrl = githubUrl(
                                        item.browser_download_url,
                                    );
                                    if (isSafeHttpUrl(downloadUrl)) {
                                        shell.openExternal(downloadUrl);
                                    }
                                },
                            ),
                        ),
                    );
                    if (cmp > 0) {
                        tags.add(
                            button("忽略此版本").on("click", () => {
                                setSet("更新.忽略版本", r.name || r.tag_name);
                                reRenderSetting("更新.忽略版本");
                            }),
                        );
                    }
                    if (cmp <= 0) break;
                }
            } catch (error) {
                version.el.textContent = t("检查更新");
                console.error(error);
                update.clear().add(
                    view("y")
                        .style({ gap: "4px" })
                        .add([
                            p(t("无法检查更新"), true),
                            comment(t("请检查网络，稍后重试")),
                            comment(
                                error instanceof Error
                                    ? error.message
                                    : String(error),
                            ),
                        ]),
                );
            }
        });
    const update = view("y")
        .style({ gap: "16px", width: "100%", textAlign: "left" })
        .class(updateLogClass);
    const desc = txt(packageJson.description).style({
        fontSize: "13px",
        color: cssColor.font.light,
    });

    const chipLinkStyle = {
        display: "inline-flex",
        alignItems: "center",
        padding: "5px 12px",
        borderRadius: "999px",
        fontSize: "12.5px",
        fontWeight: "500",
    };

    const actionLinks = view("x", "wrap")
        .style({ gap: "8px", justifyContent: "center" })
        .add([
            a(packageJson.homepage)
                .class("lg-chip")
                .style(chipLinkStyle)
                .add(noI18n("GitHub 主页")),
            a(renderSendSync("feedbackBug", []))
                .class("lg-chip")
                .style(chipLinkStyle)
                .add("反馈问题"),
            a(
                renderSendSync("feedbackFeature", [
                    { title: "建议在……添加……功能/改进" },
                ]),
            )
                .class("lg-chip")
                .style(chipLinkStyle)
                .add("提供建议"),
            a("https://www.gnu.org/licenses/gpl-3.0.html")
                .class("lg-chip")
                .style(chipLinkStyle)
                .add(noI18n(`${packageJson.license} 协议`)),
            version,
        ]);

    const footerNote = view("y")
        .style({ gap: "4px", alignItems: "center", marginTop: "4px" })
        .add([
            view()
                .style({ fontSize: "12px", color: cssColor.font.light })
                .add([
                    noI18n("（基于 "),
                    a("https://github.com/xushengfeng/eSearch").add(
                        noI18n("xushengfeng/eSearch"),
                    ),
                    noI18n(" 开源项目二次开发）"),
                ]),
            view()
                .style({ fontSize: "11.5px", color: cssColor.font.llight })
                .add(
                    noI18n(
                        `Copyright © ${new Date().getFullYear()} ${packageJson.author.name}`,
                    ),
                ),
        ]);

    return el.add([logoEl, nameRow, desc, actionLinks, update, footerNote]);
}

setTranslate((text) => t(text));

initStyle(store);

for (const v of Object.values(s)) {
    if (!v) continue;
    v.name = t(v.name);
    if (v.desc) v.desc = t(v.desc);
}
for (const v of Object.values(xs)) {
    if (!v) continue;
    v.name = t(v.name);
    if (v.desc) v.desc = t(v.desc);
}
for (const p of main) {
    p.pageName = t(p.pageName);
    if (p.desc) p.desc = t(p.desc);
    if (p.items)
        for (const i of p.items) {
            i.title = t(i.title);
        }
}

pack(document.body).class("lg-window-root").style({ display: "flex" });
if (isMac) document.body.classList.add("is-mac");

setTitle(t("设置"));

const baseWidth = "300px";
const baseWidth2 = "150px";

const blockSetting = addClass(
    {
        width: "100%",
    },
    {},
);

addStyle({
    h1: {
        fontSize: "24px",
        fontWeight: 700,
        letterSpacing: "-0.02em",
        lineHeight: "1.25",
        margin: 0,
    },
    h2: {
        fontSize: "13px",
        fontWeight: 600,
        letterSpacing: "0.02em",
        color: "var(--font-color-l)",
        margin: 0,
    },
    a: {
        textDecoration: "none",
        color: "var(--emphasis-color)",
    },
    'input[type="text"],input[type="password"]': {
        transition: "var(--transition)",
        width: baseWidth,
        fontFamily: "var(--monospace)",
    },
    'input[type="number"]': {
        // @ts-ignore
        fieldSizing: "content",
        transition: "var(--transition)",
        fontFamily: "var(--monospace)",
    },
});

const sideBar = view("y")
    .addInto()
    .style({
        padding: "16px 12px 18px",
        flexShrink: 0,
        width: "256px",
        height: "100vh",
        overflowY: "auto",
        gap: "2px",
    })
    .class(
        "lg-sidebar",
        addClass(
            {},
            {
                "& > .nav-wrap:not(:has(input:checked))": {
                    color: cssColor.font.light,
                },
            },
        ),
    );
const navGlassPill = view().class("lg-nav-pill").addInto(sideBar);

const clipShortcutBadge = formatShortcutBadge(
    getSet("快捷键.截屏搜索")?.key || "F1",
);
const brandHeader = view("y")
    .class("lg-brand-card")
    .style({
        gap: "10px",
        padding: "13px 11px 14px",
        marginBottom: "8px",
        flexShrink: 0,
    })
    .add([
        view("x")
            .style({ alignItems: "center", gap: "10px" })
            .add([
                image(
                    new URL("../../../assets/logo/64x64.png", import.meta.url)
                        .href,
                    noI18n("logo"),
                ).style({
                    width: "36px",
                    height: "36px",
                    borderRadius: "10px",
                    boxShadow: "0 4px 12px rgba(0, 0, 0, 0.18)",
                }),
                view("y")
                    .style({ gap: "2px", minWidth: 0 })
                    .add([
                        view("x")
                            .style({ alignItems: "center", gap: "8px" })
                            .add([
                                txt(noI18n(packageJson.name)).style({
                                    fontSize: "16px",
                                    fontWeight: 750,
                                    letterSpacing: "-0.02em",
                                    lineHeight: "1.2",
                                }),
                            ]),
                        txt(noI18n(`v${packageJson.version} 正式版`))
                            .class("pun-pill")
                            .style({
                                fontSize: "10.5px",
                                padding: "1px 7px",
                                width: "fit-content",
                                fontFamily: "var(--monospace)",
                            }),
                    ]),
            ]),
        view("x")
            .style({ width: "100%" })
            .add(
                button([
                    view("x")
                        .style({ alignItems: "center", gap: "7px" })
                        .add([
                            inlineIconEl("rect_select", 16),
                            txt(t("立即截图"), true),
                        ]),
                    txt(noI18n(clipShortcutBadge)).style({
                        fontSize: "10.5px",
                        fontFamily: "var(--monospace)",
                        padding: "1px 6px",
                        borderRadius: "999px",
                        backgroundColor: "rgba(255, 255, 255, 0.22)",
                    }),
                ])
                    .class(
                        "pun-btn-primary",
                        quickClipBtnClass,
                        "pun-no-icon-box",
                    )
                    .on("click", () => {
                        renderSend("setting_quick_action", ["clip"]);
                    }),
            ),
        view("x")
            .style({ gap: "6px", width: "100%" })
            .add([
                button([inlineIconEl("camera", 14), txt(t("快截"), true)])
                    .class(miniActionBtnClass, "pun-no-icon-box")
                    .attr({ title: "全屏快速截屏" })
                    .on("click", () =>
                        renderSend("setting_quick_action", ["quick_clip"]),
                    ),
                button([inlineIconEl("ding", 14), txt(t("贴图"), true)])
                    .class(miniActionBtnClass, "pun-no-icon-box")
                    .attr({ title: "将剪贴板内容贴图到屏幕" })
                    .on("click", () =>
                        renderSend("setting_quick_action", ["ding_clipboard"]),
                    ),
                button([inlineIconEl("search", 14), txt(t("搜图"), true)])
                    .class(miniActionBtnClass, "pun-no-icon-box")
                    .attr({ title: "打开多引擎以图搜图工作台" })
                    .on("click", () =>
                        renderSend("setting_quick_action", ["image_search"]),
                    ),
            ]),
    ]);
sideBar.add(brandHeader);

const sideBarG = radioGroup("侧栏");
const searchBar = view("x").class("lg-topbar").style({
    position: "sticky",
    top: 0,
    zIndex: 10,
});
const searchCountBadge = txt("").class("pun-pill", "lg-search-count").style({
    display: "none",
    position: "absolute",
    right: "94px",
    top: "50%",
    transform: "translateY(-50%)",
    fontSize: "11px",
    padding: "1px 8px",
    pointerEvents: "none",
});
const searchClearBtn = button("×")
    .class("lg-chip", "lg-search-clear")
    .attr({ title: "清空搜索" })
    .style({
        display: "none",
        position: "absolute",
        right: "66px",
        top: "50%",
        transform: "translateY(-50%)",
        width: "22px",
        height: "22px",
        padding: "0",
        borderRadius: "999px",
        fontSize: "14px",
        lineHeight: "1",
    });
const searchWrap = view()
    .class("lg-nodrag", "lg-search-wrap")
    .style({
        position: "relative",
        flex: "1 1 auto",
        minWidth: "0",
        maxWidth: "560px",
        display: "flex",
        alignItems: "center",
    })
    .addInto(searchBar);
inlineIconEl("search", 16)
    .style({
        position: "absolute",
        left: "14px",
        top: "50%",
        transform: "translateY(-50%)",
        opacity: 0.55,
        pointerEvents: "none",
    })
    .addInto(searchWrap);
let cachedSettingFuse: Fuse<[string, { name: string; desc?: string }]> | null =
    null;
function getSettingFuse() {
    if (!cachedSettingFuse) {
        const entries = [...Object.entries(s), ...Object.entries(xs)].filter(
            ([, v]) => Boolean(v),
        ) as [string, { name: string; desc?: string }][];
        cachedSettingFuse = new Fuse(entries, {
            keys: ["1.name", "1.desc"],
            threshold: 0.38,
        });
    }
    return cachedSettingFuse;
}

const searchI = input()
    .class("lg-search-capsule")
    .attr({ placeholder: t("搜索设置项、功能或快捷键...") })
    .style({
        width: "100%",
        height: "36px",
        borderRadius: "999px",
        fontSize: "13.5px",
    })
    .addInto(searchWrap)
    .on("input", () => {
        const hasVal = Boolean(searchI.gv);
        searchI.el.classList.toggle("has-value", hasVal);
        searchClearBtn.style({ display: hasVal ? "inline-flex" : "none" });
        if (!hasVal) {
            searchCountBadge.style({ display: "none" });
            showPage(main.at(Number(sideBarG.get())));
            return;
        }
        const l = getSettingFuse()
            .search(searchI.gv)
            .map((i) => i.item[0]);
        searchCountBadge
            .sv(`${l.length} ${t("项")}`)
            .style({ display: "inline-flex" });
        if (l.length === 0)
            mainView.clear().add(
                xGroup("y")
                    .style({
                        alignItems: "center",
                        justifyContent: "center",
                        height: "60vh",
                    })
                    .add([
                        p("无结果，尝试其他关键词"),
                        a(
                            renderSendSync("feedbackFeature", [
                                { title: t("添加设置项") },
                            ]),
                        ).add(button("提交新功能")),
                    ]),
            );
        else renderSettingList(l);
    });
searchCountBadge.addInto(searchWrap);
searchClearBtn.addInto(searchWrap).on("click", () => {
    searchI.sv("");
    searchI.el.classList.remove("has-value");
    searchClearBtn.style({ display: "none" });
    searchCountBadge.style({ display: "none" });
    showPage(main.at(Number(sideBarG.get())));
});
ele("kbd")
    .class("lg-search-kbd")
    .add(noI18n(isMac ? "⌘K" : "Ctrl+K"))
    .style({
        position: "absolute",
        right: "12px",
        top: "50%",
        transform: "translateY(-50%)",
        fontSize: "11px",
        pointerEvents: "none",
        opacity: 0.72,
    })
    .addInto(searchWrap);

// 液态玻璃通透度切换胶囊（清透 / 标准 / 雾面），同步控制 Windows DWM Acrylic / Mica
type LiquidGlassMode = "clear" | "standard" | "frosted";
const lgModes: {
    id: LiquidGlassMode;
    label: string;
    material: "acrylic" | "mica";
}[] = [
    { id: "clear", label: t("清透"), material: "acrylic" },
    { id: "standard", label: t("液态"), material: "acrylic" },
    { id: "frosted", label: t("雾面"), material: "mica" },
];
const savedLgMode = (localStorage.getItem("pun_lg_mode") ||
    "clear") as LiquidGlassMode;
const lgModeButtons = new Map<LiquidGlassMode, ReturnType<typeof button>>();
let activeLgMode: LiquidGlassMode = savedLgMode;

const lgSwitcher = view("x")
    .class("lg-mode-switcher", "lg-nodrag")
    .attr({ title: t("切换设置窗口液态玻璃通透度") })
    .addInto(searchBar);
const lgModeThumb = view().class("lg-mode-thumb").addInto(lgSwitcher);

function syncLgModeThumb() {
    const activeBtn = lgModeButtons.get(activeLgMode)?.el;
    if (!activeBtn || activeBtn.offsetWidth === 0) return;
    const left = activeBtn.offsetLeft;
    const width = activeBtn.offsetWidth;
    lgModeThumb.style({
        transform: `translate3d(${left}px, 0, 0)`,
        width: `${width}px`,
    });
    lgModeThumb.el.classList.add("ready");
}

function applyLiquidGlassMode(
    mode: LiquidGlassMode,
    notify = false,
    syncNative = true,
) {
    const valid = lgModes.find((m) => m.id === mode) ?? lgModes[0];
    activeLgMode = valid.id;
    document.documentElement.dataset.lgMode = valid.id;
    try {
        localStorage.setItem("pun_lg_mode", valid.id);
    } catch {}
    for (const [id, btn] of lgModeButtons) {
        btn.el.classList.toggle("active", id === valid.id);
    }
    syncLgModeThumb();
    syncLgLabPreview?.();
    if (syncNative) {
        renderSend("setting_glass_material", [valid.material]);
    }
    if (notify) {
        showToast(`${t("液态玻璃")}: ${valid.label}`, "info", 1200);
    }
}

for (const m of lgModes) {
    const b = button(m.label)
        .class("lg-mode-btn")
        .on("click", () => applyLiquidGlassMode(m.id, true, true));
    lgModeButtons.set(m.id, b);
    lgSwitcher.add(b);
}
const initialLgValid = lgModes.find((m) => m.id === savedLgMode) ?? lgModes[0];
applyLiquidGlassMode(initialLgValid.id, false, false);
applyLiquidGlassLab(loadLiquidGlassLab(), false);
requestAnimationFrame(() => {
    syncLgModeThumb();
    if (initialLgValid.material !== "acrylic") {
        renderSend("setting_glass_material", [initialLgValid.material]);
    }
    setTimeout(syncLgModeThumb, 120);
});
window.addEventListener("resize", syncLgModeThumb);

type CommandPaletteItem = {
    id: string;
    title: string;
    category: string;
    icon: IconType;
    keywords?: string;
    run: () => void;
};

let activeCommandPaletteClose: (() => void) | null = null;

function openCommandPalette() {
    if (activeCommandPaletteClose) {
        activeCommandPaletteClose();
        return;
    }
    cleanupHotkeyTester?.();
    cleanupHotkeyTester = null;

    const commands: CommandPaletteItem[] = [
        {
            id: "act-clip",
            title: t("立即区域截图"),
            category: t("快捷操作"),
            icon: "rect_select",
            keywords: "clip screenshot capture 截屏",
            run: () => renderSend("setting_quick_action", ["clip"]),
        },
        {
            id: "act-quick-clip",
            title: t("全屏快截"),
            category: t("快捷操作"),
            icon: "camera",
            keywords: "fullscreen quick clip 快速截屏",
            run: () => renderSend("setting_quick_action", ["quick_clip"]),
        },
        {
            id: "act-ding",
            title: t("剪贴板贴图"),
            category: t("快捷操作"),
            icon: "ding",
            keywords: "pin clipboard ding 置顶",
            run: () => renderSend("setting_quick_action", ["ding_clipboard"]),
        },
        {
            id: "act-img-search",
            title: t("打开以图搜图"),
            category: t("快捷操作"),
            icon: "search",
            keywords: "reverse image search 搜图",
            run: () => renderSend("setting_quick_action", ["image_search"]),
        },
        {
            id: "act-record",
            title: t("开启超级录屏"),
            category: t("快捷操作"),
            icon: "record",
            keywords: "record video screen 录屏",
            run: () => renderSend("setting_quick_action", ["super_record"]),
        },
        {
            id: "act-history-dir",
            title: t("打开截图历史文件夹"),
            category: t("快捷操作"),
            icon: "file",
            keywords: "history folder dir 历史 目录",
            run: () => renderSend("clip_history_open_dir", []),
        },
        ...lgModes.map((m) => ({
            id: `lg-${m.id}`,
            title: `${t("液态玻璃")}：${m.label}`,
            category: t("外观材质"),
            icon: "opacity" as IconType,
            keywords: `glass acrylic mica blur ${m.id}`,
            run: () => applyLiquidGlassMode(m.id, true, true),
        })),
        ...PRESET_CONFIGS.map((p) => ({
            id: `preset-${p.id}`,
            title: `${t("场景预设")}：${t(p.name)}`,
            category: t("场景模式"),
            icon: p.icon,
            keywords: `preset workflow mode ${p.id} ${t(p.desc)}`,
            run: () => applyWorkflowPreset(p.id),
        })),
        ...main.map((p, idx) => ({
            id: `page-${idx}`,
            title: `${t("前往")}：${p.pageName}`,
            category: t("页面导航"),
            icon: p.icon ?? "setting",
            keywords: `page nav goto ${p.desc ?? ""}`,
            run: () => jumpToPage(idx),
        })),
        {
            id: "cfg-export",
            title: t("导出配置备份"),
            category: t("配置管理"),
            icon: "save",
            keywords: "export config json backup 备份",
            run: () => void exportConfigBackup(),
        },
        {
            id: "cfg-import",
            title: t("导入配置备份"),
            category: t("配置管理"),
            icon: "open",
            keywords: "import config json restore 还原",
            run: () => void importConfigBackup(),
        },
    ];

    const overlay = view("y").class("lg-cmd-overlay").addInto();
    const cmdInput = input()
        .class("lg-cmd-input")
        .attr({ placeholder: t("输入命令、功能、场景或页面名称...") });
    const listEl = view("y").class("lg-cmd-list");

    let filtered: CommandPaletteItem[] = commands;
    let activeIdx = 0;
    let itemEls: ReturnType<typeof button>[] = [];

    function fuzzyScore(text: string, query: string): number {
        if (!query) return 1;
        const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
        const hay = text.toLowerCase();
        let score = 0;
        for (const term of terms) {
            const idx = hay.indexOf(term);
            if (idx !== -1) {
                score += idx === 0 ? 4 : 2;
                continue;
            }
            let pos = 0;
            let matched = true;
            for (const ch of term) {
                const next = hay.indexOf(ch, pos);
                if (next === -1) {
                    matched = false;
                    break;
                }
                pos = next + 1;
            }
            if (!matched) return 0;
            score += 1;
        }
        return score;
    }

    function updateActive(nextIdx: number, scroll = true) {
        if (filtered.length === 0) return;
        activeIdx = (nextIdx + filtered.length) % filtered.length;
        for (const [idx, el] of itemEls.entries()) {
            el.el.classList.toggle("active", idx === activeIdx);
        }
        if (scroll) {
            itemEls[activeIdx]?.el.scrollIntoView({ block: "nearest" });
        }
    }

    function executeActive() {
        const target = filtered[activeIdx];
        if (!target) return;
        close();
        target.run();
    }

    function renderList() {
        const q = cmdInput.gv.trim();
        filtered = q
            ? commands
                  .map((cmd) => ({
                      cmd,
                      score: fuzzyScore(
                          `${cmd.title} ${cmd.category} ${cmd.keywords ?? ""}`,
                          q,
                      ),
                  }))
                  .filter((x) => x.score > 0)
                  .sort((a, b) => b.score - a.score)
                  .map((x) => x.cmd)
            : commands;

        activeIdx = 0;
        itemEls = [];
        listEl.clear();

        if (filtered.length === 0) {
            listEl.add(
                txt(t("没有匹配的命令"), true).style({
                    padding: "24px 12px",
                    textAlign: "center",
                    fontSize: "13px",
                    color: cssColor.font.light,
                }),
            );
            return;
        }

        for (const [idx, cmd] of filtered.entries()) {
            const btn = button([
                view("x")
                    .style({
                        alignItems: "center",
                        gap: "10px",
                        minWidth: 0,
                    })
                    .add([
                        inlineIconEl(cmd.icon, 15),
                        txt(cmd.title, true).style({
                            fontSize: "13.5px",
                            fontWeight: 550,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                        }),
                    ]),
                txt(cmd.category, true).class("pun-pill").style({
                    fontSize: "10.5px",
                    padding: "1px 8px",
                    flexShrink: 0,
                }),
            ])
                .class(
                    "lg-cmd-item",
                    "pun-no-icon-box",
                    ...(idx === 0 ? ["active"] : []),
                )
                .style({ height: "auto" })
                .on("mouseenter", () => updateActive(idx, false))
                .on("click", () => {
                    activeIdx = idx;
                    executeActive();
                });
            itemEls.push(btn);
            listEl.add(btn);
        }
    }

    const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            close();
        } else if (e.key === "ArrowDown") {
            e.preventDefault();
            e.stopPropagation();
            updateActive(activeIdx + 1);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            e.stopPropagation();
            updateActive(activeIdx - 1);
        } else if (e.key === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            executeActive();
        }
    };

    const close = () => {
        window.removeEventListener("keydown", onKeyDown, true);
        overlay.remove();
        if (activeCommandPaletteClose === close) {
            activeCommandPaletteClose = null;
        }
    };

    activeCommandPaletteClose = close;
    window.addEventListener("keydown", onKeyDown, true);
    overlay.on("click", (e) => {
        if (e.target === overlay.el) close();
    });
    cmdInput.on("input", renderList);

    const modal = view("y")
        .class("lg-cmd-modal")
        .add([
            view("x")
                .class("lg-cmd-header")
                .add([
                    inlineIconEl("search", 16).style({ opacity: 0.65 }),
                    cmdInput,
                    ele("kbd").add(noI18n("Esc")).style({ fontSize: "10.5px" }),
                ]),
            listEl,
            view("x")
                .class("lg-cmd-footer")
                .add([
                    txt(t("↑↓ 选择"), true),
                    txt(t("Enter 执行"), true),
                    txt(t("Esc 关闭"), true),
                ]),
        ]);
    overlay.add(modal);
    renderList();
    requestAnimationFrame(() => cmdInput.el.focus());
}

button([
    inlineIconEl("star", 14),
    txt(t("命令"), true).class("lg-cmd-label"),
    ele("kbd")
        .add(noI18n(isMac ? "⌘P" : "Ctrl+P"))
        .style({ fontSize: "10.5px" }),
])
    .class("lg-topbar-cmd-btn", "lg-nodrag", "pun-no-icon-box")
    .attr({ title: t("打开快捷命令面板") })
    .on("click", () => openCommandPalette())
    .addInto(searchBar);

window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        openCommandPalette();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (activeCommandPaletteClose) activeCommandPaletteClose();
        searchI.el.focus();
        searchI.el.select();
    } else if (e.key === "Escape" && searchI.gv) {
        searchI.sv("");
        searchI.el.classList.remove("has-value");
        searchClearBtn.style({ display: "none" });
        searchCountBadge.style({ display: "none" });
        showPage(main.at(Number(sideBarG.get())));
        searchI.el.blur();
    } else if (
        e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        (e.key === "ArrowUp" || e.key === "ArrowDown")
    ) {
        e.preventDefault();
        const cur = Number(sideBarG.get()) || 0;
        const next =
            e.key === "ArrowDown"
                ? (cur + 1) % main.length
                : (cur - 1 + main.length) % main.length;
        jumpToPage(next);
    }
});
const mainViewP = view().addInto().class("lg-canvas").style({
    overflowY: "auto",
    height: "100vh",
    flexGrow: "1",
});
mainViewP.add(searchBar);

const scrollTopBtn = button(inlineIconEl("up", 16))
    .class("lg-scroll-top", "pun-no-icon-box")
    .attr({ title: t("返回顶部") })
    .on("click", () => {
        mainViewP.el.scrollTo({ top: 0, behavior: "smooth" });
    })
    .addInto();

const syncScrollUi = () => {
    const st = mainViewP.el.scrollTop;
    searchBar.el.classList.toggle("scrolled", st > 14);
    scrollTopBtn.el.classList.toggle("visible", st > 260);
};
mainViewP.el.addEventListener("scroll", syncScrollUi, { passive: true });
const mainView = view().addInto(mainViewP).style({
    maxWidth: "840px",
    margin: "0 auto",
    padding: "16px 28px 40px",
    minHeight: "calc(100vh - 69px)",
});

mainViewP.add(
    view()
        .style({
            maxWidth: "840px",
            margin: "0 auto 48px",
            paddingInline: "28px",
        })
        .add(
            about().class(settingCardClass, "lg-surface").style({
                padding: "26px",
            }),
        ),
);

const contextMenuP = view()
    .style({ margin: 0, padding: 0 })
    .class(Class.glassBar, Class.smallSize, "lg-context-menu")
    .attr({ popover: "auto" })
    .addInto();
const contextMenu = view("y")
    .class(Class.click)
    .style({ padding: cssVar("o-padding") })
    .on("click", () => {
        contextMenuP.el.hidePopover();
    })
    .addInto(contextMenuP);

function showContextMenu(e: MouseEvent) {
    contextMenuP.style({
        // 保证焦点在菜单上
        left: `${e.clientX - 4}px`,
        top: `${e.clientY - 4}px`,
    });
    contextMenuP.el.showPopover();
}

const navGroupHeaders: Record<number, string> = {
    0: t("工作台"),
    2: t("截屏与智能"),
    6: t("效率工具"),
    12: t("系统与外观"),
};

for (const [i, page] of main.entries()) {
    const groupTitle = navGroupHeaders[i];
    if (groupTitle) {
        sideBar.add(txt(groupTitle, true).class("pun-section-eyebrow"));
    }
    const labelContent = view("x")
        .class("pun-no-icon-box")
        .style({
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: "10px",
            width: "100%",
            minWidth: "0",
            height: "auto",
            whiteSpace: "nowrap",
        })
        .add([
            page.icon ? inlineIconEl(page.icon, 16, "nav-icon") : "",
            txt(page.pageName, true).style({
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                lineHeight: "1.4",
            }),
        ]);
    const sideEl = view()
        .class("nav-wrap")
        .style({ width: "100%" })
        .add(
            sideBarG
                .new(String(i), labelContent)
                .class(sideNavItemClass, "pun-no-icon-box"),
        );
    sideBar.add(sideEl);
}
function syncNavGlassPill() {
    const activeWrap = sideBar.el.querySelector<HTMLElement>(
        ".nav-wrap:has(input:checked)",
    );
    if (!activeWrap) return;
    const top = activeWrap.offsetTop;
    const h = activeWrap.offsetHeight;
    navGlassPill.style({
        transform: `translate3d(0, ${top}px, 0)`,
        height: `${h}px`,
    });
    navGlassPill.el.classList.add("ready");
}

sideBarG.set("0");
requestAnimationFrame(() => {
    syncNavGlassPill();
    setTimeout(syncNavGlassPill, 120);
});
window.addEventListener("resize", syncNavGlassPill);
if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(syncNavGlassPill).observe(sideBar.el);
}

sideBarG.on(() => {
    syncNavGlassPill();
    showPage(main.at(Number(sideBarG.get())));
});

sideBar.add(spacer());
sideBar.class(
    addClass(
        {},
        {
            "& button:not(:has(.icon))": {
                height: "auto",
                minHeight: cssVar("b-button"),
            },
        },
    ),
);

const reloadEl = view().addInto(sideBar);
const reloadScreenShot = view().addInto(sideBar);

const historyEl = view("y").class(Class.gap);
historyEl.addInto(sideBar);

bindRun();

showPage(main[0]);

document.body.onclick = (e) => {
    if (!(e.target instanceof Element)) return;
    const el = e.target.closest("a") as HTMLAnchorElement | null;
    if (el) {
        e.preventDefault();
        if (isSafeHttpUrl(el.href)) {
            shell.openExternal(el.href);
        }
    }
};
