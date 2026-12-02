## PunPun v0.2.7 正式版更新日志

### 🛡️ 全面安全漏洞加固

- **阻断 AI 识图特权视图外部导航 RCE 风险**：为主进程 `translate.html` / `aiVision.html` 内置视图补齐 `will-navigate` 拦截，收紧 `Remarkable` 链接协议校验（仅允许 `http:` / `https:`）并禁用静默远程 Markdown 图片请求，点击链接统一安全交由外链处理器校验后打开；
- **消除 Shell 命令注入隐患**：将用户数据迁移（`move_user_data`）由 `execSync` 替换为原生 `fs.cpSync`（并防同目录/子目录无限递归），将剪贴板复制触发（Windows `copy.exe` / macOS `osascript`）改为无 Shell 的 `execFile`，导入设置 JSON 时自动剥离高危外部命令字段；
- **全面封堵原型污染与路径穿越**：在 `xset` / `xget`、`deepMerge`、`Store.setAll` 与配置导入中递归过滤 `__proto__` / `constructor` / `prototype` 并改为原子写盘；在 `clipHistory` 全链路校验单段文件名与目录边界（并修复 `maxItems` 为 `NaN` 误清空历史的问题）；清理 `getFileName` 与保存扩展名非法路径字符；
- **外链协议、SMB 凭据与本地劫持防护**：全应用统一以 `new URL()` 严格校验 `shell.openExternal` 与内置浏览器外链协议，拦截 `file://` / `smb://` / `ms-msdt:` 等危险协议；阻断剪贴板 Windows UNC/SMB 路径凭据泄露；打包版禁止从当前工作目录编译或加载 `win_rect.exe`；`evalSafeMath` 新增长度与递归深度限制防止栈溢出。

---

### ✨ 全应用 11 个窗口 UI 再次全面优化

- **纯无色 Apple Liquid Glass 统一至全应用**：彻底净化全局基础色板（`root.css`），清除所有窗口残留的冷蓝/灰蓝底色、彩色光斑与悬停光辉圈，统一升级主页面、以图搜图、翻译、屏幕翻译、AI 识图、高级图片编辑与超级录屏/视频编辑为带顶部高光折射边（`inset 0 1px 0`）的无色液态玻璃与同心胶囊；
- **设置中心响应式与细节精修**：统一顶栏搜索框、三档通透滑块与命令按钮为 `36px` 等高并光学居中对齐 Windows `46px` 标题栏；动态搜索留白 + `980px / 860px` 响应式断点彻底消除窄窗溢出；修复亮色模式结构边线隐形与嵌套同心圆角（`18px` 品牌卡/场景卡、`16px` 命令项）；
- **日常悬浮 HUD 全面打磨**：截屏 HUD 提升 `H/?` 快捷键浮窗亮/暗双模式键帽可读性、升级悬停徽章与原地翻译语言框为全胶囊、坐标/取色启用等宽数字 `tabular-nums`；贴图窗顶栏升级为居中紧凑悬浮胶囊与全胶囊状态条；录屏 HUD 升级为纯中性晶透玻璃并修正选区外角标同心圆角（`9px`）。

---

### 🐛 核心代码缺陷与崩溃修复

- **AI 与翻译稳定性**：修复 `lib/ai.ts` 流式接口未返回 `[DONE]` 时陷入无限微任务循环卡死与分片 SSE 解析失败的问题；修复翻译页输入包含 `%`（如 `50%`）触发双重 `decodeURIComponent` 崩溃的问题；修复屏幕翻译空段落 `.reduce` 崩溃与异常时窗口永久保持透明（`opacity: 0`）的问题；
- **主编辑器与设置页**：修复 `redo()` 重做失效、修复 `openLink` 正则误删 URL 括号、修复多图 OCR 稀疏数组完成判定与同毫秒键冲突、修复横向 `Ctrl+滚轮` 字号变 `NaN`、修复设置页 AI 测试异步 `tryx` 误用导致卡在「测试中...」；
- **主进程与多媒体导出**：修复 `checkFile` 对无扩展名路径无限递归栈溢出、修复 `checkUpdate()` 在 `app.whenReady()` 前提前执行、修复 `winRectDaemon` 超时队列错位、修复贴图共享采集流异常池污染与 DOM 泄漏、修复图片编辑魔法笔单击空笔画崩溃、修复短片（<10 帧）与片头裁切 GIF 导出花屏损坏及导出写盘异常进度条卡死问题。

---

### 📦 安装包下载说明

| 平台 | 文件 | 说明 |
| :--- | :--- | :--- |
| **Windows 10 / 11 (x64)** | `PunPun-v0.2.7-win-x64.exe` | 免安装单文件便携版（支持 Windows 11 原生液态玻璃与 DirectML 显卡 OCR 加速） |
| **macOS Apple Silicon (M 系列)** | `PunPun-0.2.7-darwin-arm64.dmg` / `.zip` | Apple 芯片原生版（原生毛玻璃液态设置界面） |
| **macOS Intel (x64)** | `PunPun-0.2.7-darwin-x64.dmg` / `.zip` | Intel 芯片 Mac 原生版 |
