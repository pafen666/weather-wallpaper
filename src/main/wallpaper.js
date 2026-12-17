'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, screen } = require('electron');

const TEMPLATE = path.join(__dirname, '../wallpaper-template/wallpaper.html');
const MAX_KEEP = 12;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function wallpaperDir() {
  const dir = path.join(app.getPath('userData'), 'wallpapers');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function prune(dir) {
  try {
    const files = fs.readdirSync(dir)
      .filter((name) => name.endsWith('.png'))
      .map((name) => ({ name, mtime: fs.statSync(path.join(dir, name)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime);
    for (const item of files.slice(MAX_KEEP)) {
      fs.unlinkSync(path.join(dir, item.name));
    }
  } catch {
    // 清理失败不影响主流程
  }
}

async function waitReady(win, timeout = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      if (await win.webContents.executeJavaScript('window.__wallpaperReady === true', true)) return;
    } catch {
      // 页面尚未完成初始化
    }
    await delay(100);
  }
  throw new Error('壁纸模板加载超时');
}

async function generateWallpaper(weather) {
  const display = screen.getPrimaryDisplay();
  const width = clamp(display.size.width, 1280, 3840);
  const height = clamp(display.size.height, 720, 2160);
  const payload = Buffer.from(JSON.stringify({ weather, width, height }), 'utf8').toString('base64url');

  const win = new BrowserWindow({
    width,
    height,
    show: false,
    frame: false,
    resizable: false,
    skipTaskbar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });

  try {
    const loaded = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('壁纸模板打开超时')), 15000);
      win.webContents.once('did-finish-load', () => {
        clearTimeout(timer);
        resolve();
      });
      win.webContents.once('did-fail-load', (_event, _code, description) => {
        clearTimeout(timer);
        reject(new Error(`壁纸模板打开失败：${description}`));
      });
    });

    await win.loadFile(TEMPLATE, { query: { p: payload } });
    await loaded;
    await waitReady(win);
    await delay(250);

    const image = await win.webContents.capturePage({ x: 0, y: 0, width, height });
    const png = image.toPNG();
    if (png.length < 10000) throw new Error('生成的壁纸图片异常（尺寸过小）');

    const dir = wallpaperDir();
    const safeKey = /^[a-z-]+$/.test(weather.key || '') ? weather.key : 'unknown';
    const file = path.join(dir, `${safeKey}-${Date.now()}.png`);
    fs.writeFileSync(file, png);
    prune(dir);
    return file;
  } finally {
    if (!win.isDestroyed()) win.destroy();
  }
}

module.exports = { generateWallpaper, wallpaperDir };
