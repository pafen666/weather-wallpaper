<div align="center">

# 天气壁纸 · Weather Wallpaper

**根据实时天气自动更换桌面壁纸的 Windows 10 / Windows 11 桌面应用**  
照片级风景背景 + 实时天气信息叠加，内置 Electron 运行时，无需 API Key，无需预装任何软件。

[![Windows](https://img.shields.io/badge/Windows-10%20%2F%2011-0078D6?logo=windows&logoColor=white)](https://www.microsoft.com/windows)
[![Electron](https://img.shields.io/badge/Electron-43.3.0-478BF9?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Weather data: Open-Meteo](https://img.shields.io/badge/Weather%20API-Open--Meteo-22c55e)](https://open-meteo.com/)

[功能特性](#-功能特性) · [效果预览](#-效果预览) · [快速开始](#-快速开始) · [从源码构建](#-从源码构建) · [使用说明](#-使用说明) · [项目结构](#-项目结构) · [English](#english)

</div>

## ✨ 功能特性

天气壁纸（Windows weather wallpaper）把**实时天气**和**照片级壁纸**结合起来：启动时自动获取当前城市的天气，选用对应场景的写实照片作为桌面背景，并在图片上叠加城市、温度、天气状况、体感温度、湿度和风速。

- 🌤️ **8 种天气场景**：晴、晴夜、多云、阴、雾、雨、雪、雷暴，均为内置 2K 写实照片背景，完全离线可用
- 🌡️ **实时天气数据**：基于 [Open-Meteo](https://open-meteo.com/) 免费开放接口，无需注册、无需 API Key
- 🔄 **自动更新**：默认每 30 分钟刷新天气并切换壁纸，刷新间隔可在设置中调整
- 📍 **灵活定位**：支持城市搜索、IP 自动定位、手动输入经纬度，摄氏 / 华氏自由切换
- 🖥️ **系统托盘常驻**：显示主界面、立即刷新、暂停更新、开机自启、恢复系统原壁纸、退出
- 🧩 **零依赖部署**：安装包内置 Electron 运行时与全部依赖，目标电脑无需安装 Node.js、Python 或 .NET
- 🗂️ **本地缓存**：壁纸保存在 `%APPDATA%\WeatherWallpaper\wallpapers\`，自动保留最近 10 张，断网时保留上一张壁纸
- 🪟 **兼容 Windows 10+**：同时提供 x64 与 ia32（32 位）安装包，以及免安装的便携版

## 📸 效果预览

生成的壁纸示例：照片背景 + 左侧实时天气信息层（雨天、雪天还会叠加轻量粒子效果）。

![天气壁纸效果预览 - 北京晴天实时天气桌面壁纸](docs/preview.jpg)

八种天气背景一览：

![晴天 晴夜 多云 阴天 雾 雨天 雪天 雷暴 八种天气壁纸背景图集](docs/gallery.jpg)

## 🚀 快速开始

本仓库只追踪源码与素材，不追踪体积较大的构建产物。请按下面的步骤生成安装包，或下载项目 Releases 页面提供的已构建版本（如有）。

**安装包构建完成后位于 `dist/`：**

| 文件 | 说明 |
| --- | --- |
| `天气壁纸-1.0.0-x64.exe` | 64 位 NSIS 安装包（推荐，适用于绝大多数 Windows 10 / 11 电脑） |
| `天气壁纸-1.0.0-ia32.exe` | 32 位 NSIS 安装包（老旧或 32 位设备） |
| `天气壁纸-1.0.0-便携版.exe` | 64 位免安装版，双击即用 |

安装过程：双击安装包 → 在用户账户控制提示中点击「是」 → 选择安装目录 → 完成。便携版无需安装，直接双击运行。

> 应用未购买代码签名证书，首次运行可能提示「未知发布者」，选择「更多信息 → 仍要运行」即可。

## 🛠️ 从源码构建

构建环境：Windows 10+、Node.js 18+、可访问 npm。

```bat
git clone https://github.com/pafen666/weather-wallpaper.git
cd weather-wallpaper
build\build.bat
```

或使用 PowerShell：

```powershell
git clone https://github.com/pafen666/weather-wallpaper.git
cd weather-wallpaper
powershell -ExecutionPolicy Bypass -File .\build\build.ps1
```

国内网络可先设置镜像再构建：

```bat
set ELECTRON_MIRROR=https://registry.npmmirror.com/-/binary/electron/
set ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/
npm install
npm run dist
```

开发模式与自检：

```bat
npm start            :: 启动应用
npm run selftest     :: 自检（生成壁纸但不修改桌面）
npm run dist         :: 构建 Windows 安装包与便携版
```

## 🔍 启动与验证

1. 启动应用后，系统托盘出现「天气壁纸」图标，主窗口显示当前城市与温度。
2. 点击「立即刷新」，桌面壁纸切换为当前天气对应的写实照片，主窗口显示预览。
3. 进入「设置」→ 搜索城市（例如「上海」）→ 选择结果 → 保存，城市与壁纸随之更新。
4. 托盘右键菜单可暂停自动更新、设置开机自启、恢复系统原壁纸或退出。
5. 重启应用后设置保持不变；可通过 Windows 控制面板「程序和功能」卸载。

自检命令用于验证天气接口、壁纸生成、壁纸应用与恢复链路：

```bat
npm run selftest                      :: 仅生成壁纸，不修改桌面
npm run selftest -- --apply --restore :: 应用后立即恢复原壁纸
```

## ⚙️ 使用说明

| 项目 | 位置 |
| --- | --- |
| 设置文件 | `%APPDATA%\WeatherWallpaper\settings.json` |
| 壁纸缓存 | `%APPDATA%\WeatherWallpaper\wallpapers\` |
| 运行日志 | `%APPDATA%\WeatherWallpaper\app.log` |

天气数据来自 Open-Meteo，需要联网；断网时应用会保留上一张壁纸。桌面壁纸切换通过系统内置 PowerShell 调用 Windows API 完成，不依赖第三方软件。

## 📁 项目结构

```text
weather-wallpaper/
├── src/
│   ├── main/                    # Electron 主进程：天气、壁纸、托盘、调度、日志
│   ├── renderer/                # 主窗口界面与设置
│   └── wallpaper-template/      # 壁纸模板与 8 张照片级背景
├── build/                       # 图标生成脚本与构建脚本
├── docs/                        # README 预览图片
├── electron-builder.yml         # NSIS / 便携版打包配置
├── package.json
└── README.md
```

## 🗺️ Roadmap

- [ ] 支持自定义照片目录作为壁纸来源
- [ ] 支持按时间段自动切换昼夜场景
- [ ] 增加桌面小组件与更多语言

## 🤝 Contributing

欢迎提交 Issue 或 Pull Request 来改进天气壁纸项目。提交代码前请先运行 `npm run selftest`，确认天气接口与壁纸生成链路正常。

## 📄 License

本项目采用 [MIT License](LICENSE) 开源。天气数据由 [Open-Meteo](https://open-meteo.com/) 提供，遵循其服务条款。

## English

**Weather Wallpaper** is an Electron desktop app for Windows 10/11 that automatically changes your desktop wallpaper based on live weather. It ships eight photorealistic backgrounds (sunny, clear night, partly cloudy, overcast, fog, rain, snow, thunderstorm), overlays real-time temperature and weather details, uses the free Open-Meteo API (no key required), and runs as a system-tray app. Installers bundle the Electron runtime, so no extra software is needed on the target PC.

---

**Keywords:** 天气壁纸, Windows 壁纸自动切换, 桌面天气壁纸, Windows 10 壁纸, Windows 11 壁纸, Electron 桌面应用, Open-Meteo, weather wallpaper, Windows wallpaper changer, live weather desktop background.
