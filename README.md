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
| **🐍 贪吃蛇大作战** | 🚧 开发中 | 专为电视四方向键设计的经典街机贪吃蛇（含果实加速、障碍关卡与无尽模式）。目录与 `manifest.json` 已就位。 | `↑↓←→` 控制方向<br>`OK` 暂停/开始 |
| **🃏 记忆翻牌屋** | 🚧 开发中 | 适合全家亲子同乐的大屏记忆配对游戏。目录与 `manifest.json` 已就位。 | `↑↓←→` 移动选框<br>`OK` 翻开卡片 |

---

## 📺 电视端安装指南（Android TV / 电视盒子 / 投影仪）

### 第一步：获取安装包（APK）

可通过以下任一方式获取 `TvGameBox` 的 Android TV 安装包：
* **GitHub Actions 自动构建（推荐，免本地装 Android Studio）**：进入本仓库的 **Actions** → 选择最新一次 `Build TvGameBox Android TV APK` 构建记录 → 下载产物 `TvGameBox-TV-debug-apk`（解压得到 `app-debug.apk`）。
* **本地编译**（已安装 Android Studio / JDK 17 + Gradle）：
  ```bash
  bash scripts/sync-to-android.sh
  cd android
  gradle assembleDebug
  # 产物路径：android/app/build/outputs/apk/debug/app-debug.apk
  ```

### 第二步：开启电视的“开发者选项”与 ADB 调试（无线安装需要）

各品牌电视（小米、海信、TCL、索尼、当贝、极米等）路径大同小异：
1. 打开电视 **设置** → **关于 / 关于本机**。
2. 找到 **版本号 / 内部版本号 / 系统版本**，用遥控器连续按 **确认键 7 次**，直到屏幕提示“已处于开发者模式”。
3. 返回上一级进入 **开发者选项**，打开 **USB 调试**（以及 **网络调试 / ADB 调试**，如有）。
4. 在 **设置 → 网络** 中记下电视的局域网 IP 地址（例如 `192.168.1.100`）。

### 第三步：将 APK 安装到电视（三种方式任选其一）

#### 方案 A：电脑无线 ADB 安装（最稳、适合开发调试）
确保电脑与电视连接在**同一个 Wi-Fi** 下，在电脑终端执行：
```bash
adb connect 192.168.1.100:5555
adb install -r app-debug.apk
```
> 首次连接时电视屏幕可能会弹出“是否允许 USB 调试”确认框，用遥控器勾选“一律允许”并点确认即可。

#### 方案 B：U 盘安装（无需电脑）
1. 将 `app-debug.apk` 拷贝到 U 盘根目录。
2. 将 U 盘插入电视 USB 接口，打开电视自带的 **媒体中心 / 文件管理器**。
3. 找到 APK 文件并点击安装（若提示“禁止安装未知来源应用”，按提示前往设置中允许即可）。
> 💡 部分国产电视屏蔽 U 盘直接识别 `.apk` 后缀，可改用下方方案 C。

#### 方案 C：手机工具无线推送安装（免 U 盘、免电脑）
1. 手机与电视连接同一个 Wi-Fi。
2. 在手机上使用 **甲壳虫 ADB 助手**、**当贝助手** 或电视自带的局域网投屏/传文件工具，输入电视 IP 连接后选择手机里的 `app-debug.apk` 一键推送安装。

> **升级提示**：后续更新新版本时，直接**覆盖安装**即可保留历史最高分和角色/难度偏好，请勿先卸载旧版本。

---

## 🖥️ 电脑本地演练（键盘模拟遥控器）

无需任何第三方依赖（仅需 Node.js），在项目根目录执行：

```bash
node scripts/dev-server.js
```

随后在浏览器打开 `http://127.0.0.1:4173` 即可演练：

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

## 📄 开源说明

本项目仅供学习、家庭娱乐与个人兴趣交流使用。欢迎提 Issue 或 PR 贡献更多适合电视遥控器的客厅小游戏！
