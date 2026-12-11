# 🎮 TvGameBox · 客厅大屏趣味小游戏平台

**TvGameBox** 是一款专为 **Android TV / 智能电视 / 电视盒子 / 投影仪** 打造的开源离线小游戏平台。

> 遥控器单手可玩 · 纯本地运行（无服务器、无账号、无广告）· 电脑键盘可模拟演练 · 插件化架构（一游戏一目录，方便扩展与未来后台导入）

---

## ✨ 核心特点

1. **专为电视遥控器打造**：采用 10-foot 客厅大屏焦点交互（左游戏列表 + 右实时预览与简介），仅用遥控器 **上下左右 + 确认 + 返回** 即可畅玩全部界面与游戏。
2. **纯本地离线运行**：无需联网、无需注册账号、无任何云端依赖，历史最高分与游戏偏好全部保存在本地。
3. **支持电脑键盘演练**：内置零依赖本地服务，开发或体验时直接在电脑浏览器用键盘模拟电视遥控器操作。
4. **插件化通用架构（为后台导入而生）**：平台核心（`platform/`）与独立游戏包（`games/<game-id>/`）彻底解耦。新增、导入、上下架、排序游戏只需维护 `games/` 目录与 `catalog.json`，**无需修改平台代码**。

---

## 🕹️ 目前有哪些游戏

| 游戏 | 状态 | 亮点与玩法 | 遥控器操作 |
| :--- | :---: | :--- | :--- |
| **🐷 小佩奇跳跃** | ✅ 可立即游玩 | 致敬 Chrome 断网小恐龙的田园横版跑酷！支持 **3 大角色**（`🐷 小猪佩奇` / `🐶 拉布拉多` / `🍄 超级玛丽`，默认小猪佩奇）与 **3 档难度**（`🌱 简单` / `🔥 困难` / `💀 噩梦`，各难度独立记录最高分）。包含带花仙人掌、木栅栏、泥坑与高分飞鸟，每 100 分里程碑音效，每 500 分昼夜平滑交替。 | `↑↓←→` 选角色/难度<br>`↑ / OK` 开始与跳跃<br>`↓` 蹲下 / 空中速降<br>`返回` 回大厅 |
| **💎 宝石俄罗斯方块** | ✅ 可立即游玩 | 璀璨切割宝石质感的客厅俄罗斯方块！七种宝石方块自带高光斜面与星芒闪点，配备落点虚影、墙踢旋转、碎钻消除特效与 **3 档起步速度**（`🌱 休闲` / `💎 标准` / `🔥 极速`），独立记录最高分。 | `← / →` 左右移动<br>`↑` 旋转宝石<br>`↓` 加速下落<br>`OK` 一键落底 |
| **🐍 贪吃蛇大作战** | ✅ 可立即游玩 | 专为电视四方向键打造的客厅贪吃蛇！支持 **3 大模式**（`🌱 休闲可穿墙` / `🔥 经典加速` / `💀 竞技障碍墙`），内置 2 步转向缓冲防误触、限时金星高分果实与暂停功能，各模式独立记录最高分。 | `↑↓←→` 控制方向<br>`OK` 开始/暂停<br>`返回` 回大厅 |
| **🃏 记忆翻牌屋** | ✅ 可立即游玩 | 全家亲子益智翻牌配对！12 组可爱动物卡片搭配 3D 翻转动画、连击加分与星级结算，支持 **3 档棋盘难度**（`🌱 轻松 3×4` / `⭐ 经典 4×4` / `🔥 大师 4×6`），各难度独立记录最高分。 | `↑↓←→` 移动选框<br>`OK` 翻开卡片<br>`返回` 回大厅 |

---

## 📺 电视端安装与更新指南（支持 AI Agent 一键安装/更新）

> 📖 完整分品牌开启 ADB 步骤、**AI Agent 提示词一键安装 / 无损更新**、以及常见问题排查，请查看专项文档：👉 **[docs/install.md](docs/install.md)**

### 快速上手（最省事：打开电视 ADB + AI Agent 提示词）
1. 在电视上开启 **ADB 调试** 并记下电视局域网 IP（小米 / TCL / 索尼 / 海信等各品牌详细路径见 [docs/install.md](docs/install.md)）。
2. 复制 [docs/install.md](docs/install.md) 中的 **「AI Agent 一键安装提示词」** 或 **「AI Agent 一键无损更新提示词」** 发给你的 AI 助手（Antigravity / Claude Code / Cursor / Codex 等），替换电视 IP 即可自动完成连接、编译/获取 APK、覆盖安装（保留最高分）并自动启动电视端！

### 传统手动安装方式（ADB / U 盘 / 手机推送）
* **获取 APK**：在仓库 **Actions** 页面下载 `TvGameBox-TV-debug-apk`，或在本地执行 `bash scripts/sync-to-android.sh && cd android && gradle assembleDebug`。
* **电脑无线 ADB 安装 / 更新**：
  ```bash
  adb connect <电视IP>:5555
  adb -s <电视IP>:5555 install -r app-debug.apk
  adb -s <电视IP>:5555 shell am start -n com.tvgamebox.app/.MainActivity
  ```
* **免电脑方式**：支持 U 盘拷贝安装，或使用手机端 **甲壳虫 ADB 助手** / **当贝助手** 局域网推送安装。
* **升级提醒**：请始终使用覆盖安装（`-r`）以保留本地历史最高分与角色/难度设置，勿先卸载旧版。

---

## 🖥️ 电脑本地演练与后台管理（零依赖）

无需任何第三方依赖（仅需 Node.js），在项目根目录执行：

```bash
node server/server.js
# 或兼容命令：node scripts/dev-server.js
```

启动后可同时访问：
* **🎮 游戏大厅**：http://127.0.0.1:4173
* **🛠️ 后台管理中心**：http://127.0.0.1:4173/admin/
  * **游戏管理**：导入新游戏包（支持表单/文件上传/一键示例）、上下架、删除。
  * **参数配置**：可视化编辑每个游戏目录下的 `games/<game-id>/config.json`（如小佩奇跳跃的 3 个角色名称/UI 造型/配色与 3 档难度速度参数），保存后立即生效。
  * **游玩时长统计**：自动记录每次进入游戏到退出的时长，展示总时长、今日时长、近 7 天趋势、单游戏占比与最近明细。

| 电视遥控器按键 | 电脑键盘对应按键 | 作用 |
| :--- | :--- | :--- |
| 方向键 `↑ ↓ ← →` | `↑ ↓ ← →` 或 `W A S D` | 大厅切换游戏 / 游戏内选角色、选难度、跳跃、蹲下 |
| 确认键 `OK` | `Enter` 或 `空格 (Space)` | 进入游戏 / 开始游戏 / 跳跃 / 再来一局 |
| 返回键 `BACK` | `Esc` 或 `Backspace` | 游戏中返回大厅；大厅首页按两次返回键退出电视应用 |
| 静音键 | `M` | 切换全局音效开关 |

---

## 📁 项目目录与插件化扩展架构

```text
TvGameBox/
├── platform/                       # 🎮 平台核心与通用能力（与具体游戏完全解耦）
│   ├── index.html                  # 通用大厅 + 通用游戏容器
│   ├── css/platform.css            # 10-foot 客厅大屏样式
│   └── js/
│       ├── core/
│       │   ├── input.js            # 统一电视遥控器 + 键盘输入引擎
│       │   ├── audio.js            # Web Audio 通用音效合成器
│       │   ├── storage.js          # 本地持久化存储（支持 Android 原生桥接）
│       │   └── loader.js           # 动态目录加载器（catalog.json + manifest.json）
│       ├── sdk/
│       │   └── game-sdk.js         # 标准 TvGameSDK（自动按 gameId 隔离存储）
│       └── app.js                  # 100% 数据驱动的平台主控
│
├── games/                          # 📦 独立游戏包仓库（一游戏一目录）
│   ├── catalog.json                # 游戏目录清单（支持 enabled 上下架 / order 排序）
│   ├── peppa-jump/                 # 游戏 1：小佩奇跳跃（manifest.json + game.js）
│   ├── snake-tv/                   # 游戏 2：贪吃蛇大作战（占位）
│   └── memory-flip/                # 游戏 3：记忆翻牌屋（占位）
│
├── android/                        # 📺 Android TV 原生打包壳（Kotlin + WebViewAssetLoader）
├── scripts/
│   ├── dev-server.js               # 电脑演练服务器
│   └── sync-to-android.sh          # 同步 platform/ + games/ 到 Android assets
└── .github/workflows/
    └── build-apk.yml               # GitHub Actions 自动编译 APK
```

### 如何新增或通过后台导入一款新游戏？

1. 在 `games/` 下新建独立目录（如 `games/my-game/`），包含：
   * `manifest.json`：声明游戏 `id`、`name`、`subtitle`、`version`、`icon`、`playable`、`enabled`、`tags`、`description`、`controls`、`entry`。
   * `game.js`：调用 `window.TvGameSDK.register('my-game', { create(container, sdk) { ... }, renderPreview(ctx, w, h, t) { ... } })` 注册游戏逻辑。
2. 在 `games/catalog.json` 中添加一条登记项（或后续通过管理后台 API 下发同结构 JSON，平台已支持 `?catalog=<URL>` 动态指定目录源）。
3. 打包电视端前执行 `bash scripts/sync-to-android.sh` 同步资源即可。

---

## 📄 开源协议

本项目基于 [MIT License](LICENSE) 开源。欢迎提 Issue 或 PR 贡献更多适合电视遥控器的客厅小游戏！
