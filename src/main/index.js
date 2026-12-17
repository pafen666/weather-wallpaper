'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, ipcMain, Menu, Tray, shell } = require('electron');

const store = require('./store');
const logger = require('./logger');
const weatherApi = require('./weather');
const wallpaper = require('./wallpaper');
const windows = require('./windows');

const isDev = process.argv.includes('--dev');
const isSelfTest = process.argv.includes('--selftest');

// 固定用户数据目录，避免不同系统语言下路径不一致。
app.setName('天气壁纸');
const userDataDir = path.join(app.getPath('appData'), 'WeatherWallpaper');
fs.mkdirSync(userDataDir, { recursive: true });
app.setPath('userData', userDataDir);

let mainWindow = null;
let tray = null;
let scheduleTimer = null;
let paused = false;
let refreshing = false;
let quitting = false;

function appIcon() {
  const candidates = [
    path.join(__dirname, '../../build/icon.ico'),
    path.join(process.resourcesPath || '', 'build/icon.ico')
  ];
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

function trayIcon() {
  const source = appIcon();
  if (!source) return undefined;
  const target = path.join(app.getPath('userData'), 'tray.ico');
  try {
    fs.copyFileSync(source, target);
    return target;
  } catch {
    return source;
  }
}

function createWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) return mainWindow;
  mainWindow = new BrowserWindow({
    width: 980,
    height: 700,
    minWidth: 760,
    minHeight: 540,
    title: '天气壁纸',
    icon: appIcon(),
    backgroundColor: '#0d1730',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false
    }
  });
  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.on('close', (event) => {
    if (!quitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
  return mainWindow;
}

function showWindow() {
  const win = createWindow();
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function sendToRenderer(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function currentState() {
  const cache = store.getCache();
  return {
    weather: cache.lastWeather,
    wallpaper: cache.lastWallpaper,
    appliedAt: cache.lastAppliedAt,
    paused,
    settings: store.getSettings()
  };
}

function pushState() {
  sendToRenderer('weather:state', currentState());
}

function updateTrayMenu() {
  if (!tray) return;
  const settings = store.getSettings();
  const template = [
    { label: '显示主界面', click: showWindow },
    { label: '立即刷新壁纸', click: () => refreshWeather({ silent: true }) },
    { label: paused ? '恢复自动更新' : '暂停自动更新', click: () => {
      paused = !paused;
      updateTrayMenu();
      pushState();
      logger.info(paused ? '已暂停自动更新' : '已恢复自动更新');
    } },
    { type: 'separator' },
    { label: '开机自动启动', type: 'checkbox', checked: Boolean(settings.autoStart), click: async () => {
      const next = store.saveSettings({ autoStart: !settings.autoStart });
      try {
        if (app.isPackaged) await windows.setAutoStart(next.autoStart, app.getPath('exe'));
        logger.info('开机自启设置为', next.autoStart);
      } catch (error) {
        logger.error('设置开机自启失败', error);
      }
      updateTrayMenu();
      pushState();
    } },
    { label: '打开日志', click: () => shell.showItemInFolder(logger.logFile()) },
    { type: 'separator' },
    { label: '退出', click: () => {
      quitting = true;
      app.quit();
    } }
  ];
  tray.setContextMenu(Menu.buildFromTemplate(template));
}

function buildTray() {
  const icon = trayIcon();
  if (!icon) return;
  tray = new Tray(icon);
  tray.setToolTip('天气壁纸');
  tray.setIgnoreDoubleClickEvents(true);
  updateTrayMenu();
  tray.on('click', showWindow);
}

async function captureOriginalWallpaper() {
  const cache = store.getCache();
  if (cache.originalWallpaper) return;
  try {
    const desktop = await windows.readDesktopSettings();
    if (desktop.wallpaper) {
      store.saveCache({
        originalWallpaper: desktop.wallpaper,
        originalStyle: desktop.style,
        originalTile: desktop.tile
      });
      logger.info('已记录系统原始壁纸', desktop);
    }
  } catch (error) {
    logger.warn('读取原始壁纸失败', error);
  }
}

async function refreshWeather(options = {}) {
  if (refreshing) {
    const result = { ok: true, skipped: true, message: '正在刷新中' };
    if (!options.silent) sendToRenderer('weather:result', result);
    return result;
  }
  refreshing = true;
  let result;
  try {
    const settings = store.getSettings();
    const weather = await weatherApi.current(settings);
    const imagePath = await wallpaper.generateWallpaper(weather);
    await windows.applyWallpaper(imagePath, settings.wallpaperStyle);
    store.saveCache({
      lastWeather: weather,
      lastWallpaper: imagePath,
      lastAppliedAt: new Date().toISOString()
    });
    pushState();
    logger.info('壁纸已更新：', weather.city, weather.condition, `${weather.temperature}${weather.unit}`, imagePath);
    result = { ok: true, weather, wallpaper: imagePath };
  } catch (error) {
    logger.error('刷新壁纸失败', error);
    result = { ok: false, error: (error && error.message) || String(error) };
  } finally {
    refreshing = false;
  }
  if (!options.silent) sendToRenderer('weather:result', result);
  return result;
}

function resetSchedule() {
  if (scheduleTimer) clearInterval(scheduleTimer);
  const minutes = Math.max(5, Math.min(1440, Number(store.getSettings().refreshMinutes) || 30));
  scheduleTimer = setInterval(() => {
    if (!paused) refreshWeather({ silent: true });
  }, minutes * 60 * 1000);
  logger.info('自动刷新间隔设置为', minutes, '分钟');
}

function styleFromRegistry(style, tile) {
  if (style === '6') return 'fit';
  if (style === '2') return 'stretch';
  if (style === '0') return tile === '1' ? 'tile' : 'center';
  return 'fill';
}

async function restoreWallpaper() {
  const cache = store.getCache();
  if (!cache.originalWallpaper) throw new Error('未记录系统原始壁纸，无法恢复');
  await windows.applyWallpaper(
    cache.originalWallpaper,
    styleFromRegistry(cache.originalStyle, cache.originalTile)
  );
  store.saveCache({ lastWallpaper: null });
  pushState();
  logger.info('已恢复系统原始壁纸', cache.originalWallpaper);
  return { ok: true };
}

function registerIpc() {
  ipcMain.handle('state:get', () => currentState());
  ipcMain.handle('settings:get', () => store.getSettings());
  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    electron: process.versions.electron,
    arch: process.arch,
    platform: process.platform,
    userData: app.getPath('userData')
  }));
  ipcMain.handle('app:openLog', async () => {
    const result = await shell.openPath(logger.logFile());
    return result === '';
  });
  ipcMain.handle('weather:refresh', () => refreshWeather());
  ipcMain.handle('weather:search', (_event, query) => weatherApi.searchCity(query));
  ipcMain.handle('weather:locate', async () => {
    const location = await weatherApi.locateByIp();
    const next = store.saveSettings({
      ...location,
      locationMode: 'ip'
    });
    pushState();
    return next;
  });
  ipcMain.handle('wallpaper:restore', () => restoreWallpaper());
  ipcMain.handle('settings:save', async (_event, patch) => {
    const before = store.getSettings();
    const next = store.saveSettings(patch);
    if (next.autoStart !== before.autoStart && app.isPackaged) {
      await windows.setAutoStart(next.autoStart, app.getPath('exe'));
      logger.info('开机自启设置为', next.autoStart);
    }
    resetSchedule();
    updateTrayMenu();
    pushState();
    return next;
  });
}

async function selfTest() {
  const results = [];
  const check = (name, ok, detail) => {
    results.push(Boolean(ok));
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' - ' + detail : ''}`);
  };

  try {
    check('Windows 平台', process.platform === 'win32', process.platform);
    await captureOriginalWallpaper();
    const desktop = await windows.readDesktopSettings();
    check('读取系统壁纸设置', Boolean(desktop.wallpaper), desktop.wallpaper || '(空)');

    const weather = await weatherApi.current(store.getSettings());
    check('天气接口', Number.isFinite(weather.temperature), `${weather.city} ${weather.condition} ${weather.temperature}${weather.unit}`);

    const imagePath = await wallpaper.generateWallpaper(weather);
    const bytes = fs.readFileSync(imagePath);
    const isPng = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    check('壁纸图片生成', isPng && bytes.length > 10000, `${path.basename(imagePath)} (${bytes.length} bytes)`);

    if (process.argv.includes('--apply')) {
      await windows.applyWallpaper(imagePath, store.getSettings().wallpaperStyle);
      check('调用系统接口应用壁纸', true, '已应用，可用 --selftest --restore 恢复');
    } else {
      check('调用系统接口应用壁纸', true, '已跳过（加 --apply 才会修改桌面）');
    }

    if (process.argv.includes('--restore')) {
      await restoreWallpaper();
      check('恢复系统原始壁纸', true);
    }

    check('设置文件可读写', Boolean(store.getSettings().city), store.settingsFile());
  } catch (error) {
    check('自检过程', false, (error && error.stack) || String(error));
  }

  const passed = results.filter(Boolean).length;
  console.log(`Self-test result: ${passed}/${results.length} passed`);
  app.exit(passed === results.length ? 0 : 1);
}

app.on('before-quit', () => {
  quitting = true;
  if (scheduleTimer) clearInterval(scheduleTimer);
});

// 托盘常驻：生成壁纸的隐藏窗口关闭后不能让应用退出。
// Electron 在没有任何窗口时会默认退出，注册此事件即可阻止该默认行为。
app.on('window-all-closed', () => {
  // 由托盘菜单「退出」统一控制生命周期
});

if (isSelfTest) {
  app.whenReady().then(selfTest);
} else if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showWindow);

  app.whenReady().then(() => {
    logger.info('应用启动', `v${app.getVersion()}`, process.arch);
    registerIpc();
    buildTray();
    captureOriginalWallpaper();
    resetSchedule();
    const settings = store.getSettings();
    if (!settings.startMinimized || isDev) createWindow();

    setTimeout(() => {
      refreshWeather({ silent: true }).then((result) => {
        if (!result.ok) logger.warn('启动时自动刷新未成功：', result.error);
      });
    }, 1200);

    app.on('activate', showWindow);
  });
}
