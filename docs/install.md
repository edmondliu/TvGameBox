# 📺 TvGameBox 电视端安装与更新指南（ADB / AI Agent 提示词）

本指南适用于 **Android TV、智能电视（小米/TCL/索尼/海信等）、电视盒子、智能投影仪**。  
除了传统手动 ADB 与 U 盘方式外，特别提供 **AI Agent 一键安装 / 一键更新提示词**——只要在电视上打开 ADB 调试，把提示词复制给你的 AI 助手（Antigravity、Claude Code、Cursor、Codex、Gemini CLI 等），即可全自动完成连接、获取/编译 APK、安装与启动。

> **应用基本信息**
> - 应用包名：`com.tvgamebox.app`
> - 启动入口：`com.tvgamebox.app/.MainActivity`
> - 开源仓库：`https://github.com/edmondliu/TvGameBox`

---

## 第一步：在电视上开启 ADB 调试并获取 IP

确保**电脑与电视连接在同一个 Wi-Fi / 局域网**下。

### 1. 各品牌开启“开发者选项”与 ADB 调试路径

| 电视 / 盒子品牌 | 开启步骤 |
| :--- | :--- |
| **小米 / Redmi 电视** | `设置` → `关于` → 连续点击「产品型号」**7 次**开启开发者模式 → 返回 `设置` → `账号与安全`（或 `开发者选项`）→ 开启 **ADB 调试** |
| **TCL / 雷鸟电视** | `设置` → `关于` → `本机信息` → 遥控器依次按下 **上、下、左、右** → 底部出现「更多」→ 进入后开启 **ADB 开关** |
| **索尼电视 (Sony Bravia)** | `设置` → `设备偏好设置` → `关于` → 连续点击「内部版本号」**7 次** → 返回进入 `开发者选项` → 开启 **USB 调试** / **网络调试** |
| **海信 / Vidda 电视** | `设置` → `关于` → `本机信息` 中连续点击版本号开启开发者选项，或在调试/工厂菜单中打开 **ADB 调试**（部分型号需在应用商店或设置中允许未知来源） |
| **当贝 / 极米 / 通用 Android TV 盒子** | `设置` → `关于本机` → 连续点击「版本号」**7 次** → 返回进入 `开发者选项` → 打开 **USB 调试** 与 **网络调试（ADB over network）** |

### 2. 查看电视的局域网 IP 地址

* 路径通常为：`设置` → `网络` → 点击当前已连接的 Wi-Fi / 有线网络 → 查看 **IPv4 地址**（例如 `192.168.1.100`）。

---

## 第二步：使用 AI Agent 提示词一键安装（⭐ 最推荐）

打开你的 AI 编程助手（Antigravity / Claude Code / Cursor / Codex 等），将下方提示词中的 **`192.168.1.100`** 替换为你电视的实际 IP，直接发送即可：

```text
请帮我把 TvGameBox 安装到我的智能电视上，电视局域网 IP 是 192.168.1.100（默认 ADB 端口 5555）。请按以下步骤自动执行：

1. 检查本机是否已安装 adb（执行 `adb version`）：
   - 如果未安装，macOS 请提示或帮我用 `brew install android-platform-tools` 安装；Windows 请指导下载 Android Platform Tools 并配置 PATH。
2. 执行 `adb connect 192.168.1.100:5555` 连接电视，并用 `adb devices` 检查状态：
   - 如果状态为 `unauthorized`，请暂停并提醒我：在电视屏幕上用遥控器勾选「一律允许调试」并点击确定，待我确认后再继续。
3. 准备安装包 APK（二选一，优先使用已有的或本地最新编译）：
   - 如果当前工作区有 TvGameBox 源码且本机具备 Gradle / Android SDK：先运行 `bash scripts/sync-to-android.sh`，再进入 `android/` 执行 `gradle assembleDebug` 生成 `android/app/build/outputs/apk/debug/app-debug.apk`；
   - 如果本机没有 Android 编译环境：检查下载目录或当前目录是否已有 TvGameBox APK，或从 https://github.com/edmondliu/TvGameBox 的 Releases / Actions 产物获取最新 APK（如无法自动下载请给我直达链接并等待我放到本地路径）。
4. 执行 `adb -s 192.168.1.100:5555 install -r <APK路径>` 将 TvGameBox 安装到电视。
5. 安装成功后，执行 `adb -s 192.168.1.100:5555 shell am start -n com.tvgamebox.app/.MainActivity` 直接在电视上打开 TvGameBox，并向我汇报安装结果。
```

---

## 第三步：使用 AI Agent 提示词一键无损更新（⭐ 保留最高分与配置）

当 TvGameBox 新增了游戏或修复了问题时，**请务必使用覆盖安装（`-r`），不要先卸载旧版**，这样可以完整保留所有游戏的历史最高分与角色/难度偏好。

将下方提示词中的 **`192.168.1.100`** 替换为电视 IP，直接发给 AI Agent：

```text
请帮我把电视上的 TvGameBox 无损更新到最新版本，电视局域网 IP 是 192.168.1.100（ADB 端口 5555）。注意：必须覆盖安装以保留本地最高分和设置，禁止执行 adb uninstall！请按以下步骤执行：

1. 连接电视并查看当前已安装版本：
   - 执行 `adb connect 192.168.1.100:5555`
   - 执行 `adb -s 192.168.1.100:5555 shell dumpsys package com.tvgamebox.app | grep versionName` 记录更新前版本（若状态为 unauthorized 请提醒我在电视上点允许）。
2. 获取或构建最新版 APK：
   - 若当前在 TvGameBox 源码目录：先 `git pull` 拉取最新代码（如本地有未提交的自定义修改则保留本地修改），执行 `bash scripts/sync-to-android.sh` 同步最新的 `platform/` 和 `games/` 游戏包；若本机有 Android 编译环境则执行 `cd android && gradle assembleDebug` 生成最新 APK；
   - 若无本地编译环境：使用我本地刚下载的新版 APK，或指引我从 https://github.com/edmondliu/TvGameBox 的 Actions / Releases 下载最新 APK。
3. 执行覆盖更新命令：
   - `adb -s 192.168.1.100:5555 install -r <新版APK路径>`
   - 如果遇到 `INSTALL_FAILED_UPDATE_INCOMPATIBLE`（签名不一致，例如 Debug 版切换 Release 版），先提醒我卸载会清空最高分，经我明确同意后再卸载重装。
4. 更新完成后，重启电视上的应用：
   - `adb -s 192.168.1.100:5555 shell am force-stop com.tvgamebox.app`
   - `adb -s 192.168.1.100:5555 shell am start -n com.tvgamebox.app/.MainActivity`
5. 输出更新前后的版本号以及本次同步的游戏列表。
```

---

## 第四步：手动 ADB 命令行安装与更新

如果你习惯自己敲命令，流程也非常简单：

### 1. 安装 ADB 工具（如电脑未安装）
* **macOS**：`brew install android-platform-tools`
* **Windows**：下载 Google 官方 [Platform Tools](https://developer.android.com/tools/releases/platform-tools)，解压后在该目录打开终端。

### 2. 连接电视并安装 / 覆盖更新
```bash
# 1. 连接电视（替换为你的电视 IP）
adb connect 192.168.1.100:5555

# 2. 检查设备状态（首次需在电视上点「允许调试」）
adb devices

# 3. 安装或覆盖更新（-r 表示覆盖安装，保留最高分与配置）
adb -s 192.168.1.100:5555 install -r app-debug.apk

# 4. 直接在电视上启动 TvGameBox
adb -s 192.168.1.100:5555 shell am start -n com.tvgamebox.app/.MainActivity
```

---

## 第五步：免电脑安装（U 盘 / 手机工具）

* **U 盘安装**：将 `app-debug.apk` 拷入 U 盘根目录 → 插入电视 USB 口 → 打开电视自带「文件管理器 / 媒体中心」点击安装（允许安装未知来源应用）。
* **手机无线推送**（适合屏蔽 U 盘 `.apk` 识别的电视）：手机与电视连同一 Wi-Fi，使用 **甲壳虫 ADB 助手** 或 **当贝助手**，输入电视 IP 连接后将手机里的 APK 一键推送安装。

---

## ❓ 常见问题排查

1. **`adb devices` 显示 `unauthorized`（未授权）**
   * 首次无线连接时，电视屏幕会弹出「是否允许 USB / 网络调试」确认框，请用遥控器勾选 **一律允许** 并点确定；若没弹窗，在电视上关闭再重新打开一次「ADB 调试」开关，再重新执行 `adb connect <IP>:5555`。
2. **`adb connect` 提示 `Connection refused` / 超时**
   * 确认电脑和电视在**同一个局域网 / Wi-Fi**（不要一个连 5G 主路由、一个连访客网络）；
   * 确认电视上的 **ADB 调试 / 网络调试** 开关确实处于开启状态；部分电视重启后会自动关闭 ADB，需要重新打开。
3. **更新时报错 `INSTALL_FAILED_UPDATE_INCOMPATIBLE`**
   * 说明新旧 APK 签名不同（例如此前装的是 GitHub Actions 编译的 Debug 包，现在换成自己本机编译或 Release 签名包）。建议始终从**同一构建来源**更新；若确实需要切换来源，先执行 `adb uninstall com.tvgamebox.app` 再安装（注意：卸载会清空本地最高分）。
4. **装好后在电视桌面找不到图标？**
   * TvGameBox 已同时声明 `LEANBACK_LAUNCHER`（Android TV 桌面）和 `LAUNCHER`（普通安卓桌面），通常在「我的应用 / 全部应用」最后一项。也可以直接用 `adb shell am start -n com.tvgamebox.app/.MainActivity` 一键唤起。
