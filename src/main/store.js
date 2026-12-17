'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { app } = require('electron');

const DEFAULT_SETTINGS = {
  city: '北京',
  latitude: 39.9042,
  longitude: 116.4074,
  locationMode: 'city',
  units: 'celsius',
  refreshMinutes: 30,
  wallpaperStyle: 'fill',
  autoStart: false,
  startMinimized: true
};

const DEFAULT_CACHE = {
  lastWeather: null,
  lastWallpaper: null,
  lastAppliedAt: null,
  originalWallpaper: null,
  originalStyle: null,
  originalTile: null
};

function dataDir() {
  return app.getPath('userData');
}

function settingsFile() {
  return path.join(dataDir(), 'settings.json');
}

function cacheFile() {
  return path.join(dataDir(), 'cache.json');
}

function readJson(file, fallback) {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
  } catch {
    // 文件不存在或损坏时使用默认值
  }
  return { ...fallback };
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.tmp`;
  fs.writeFileSync(temp, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  fs.renameSync(temp, file);
  return value;
}

function getSettings() {
  return { ...DEFAULT_SETTINGS, ...readJson(settingsFile(), DEFAULT_SETTINGS) };
}

function saveSettings(patch) {
  const next = { ...getSettings(), ...(patch && typeof patch === 'object' ? patch : {}) };
  writeJson(settingsFile(), next);
  return next;
}

function getCache() {
  return { ...DEFAULT_CACHE, ...readJson(cacheFile(), DEFAULT_CACHE) };
}

function saveCache(patch) {
  const next = { ...getCache(), ...(patch && typeof patch === 'object' ? patch : {}) };
  writeJson(cacheFile(), next);
  return next;
}

module.exports = {
  DEFAULT_SETTINGS,
  getSettings,
  saveSettings,
  getCache,
  saveCache,
  dataDir,
  settingsFile,
  cacheFile
};
