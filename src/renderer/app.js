'use strict';

const bridge = window.weatherWallpaper;
const $ = (id) => document.getElementById(id);

const els = {
  city: $('city'),
  observed: $('observed'),
  temp: $('temp'),
  unit: $('unit'),
  condition: $('condition'),
  feels: $('feels'),
  humidity: $('humidity'),
  wind: $('wind'),
  pausedTag: $('pausedTag'),
  preview: $('preview'),
  previewEmpty: $('previewEmpty'),
  wallpaperPath: $('wallpaperPath'),
  styleTag: $('styleTag'),
  status: $('status'),
  refreshBtn: $('refreshBtn'),
  settingsBtn: $('settingsBtn'),
  logBtn: $('logBtn'),
  restoreBtn: $('restoreBtn'),
  overlay: $('settingsOverlay'),
  closeSettingsBtn: $('closeSettingsBtn'),
  cancelSettingsBtn: $('cancelSettingsBtn'),
  saveSettingsBtn: $('saveSettingsBtn'),
  saveStatus: $('saveStatus'),
  cityInput: $('cityInput'),
  searchBtn: $('searchBtn'),
  cityResults: $('cityResults'),
  latInput: $('latInput'),
  lonInput: $('lonInput'),
  locateBtn: $('locateBtn'),
  unitInput: $('unitInput'),
  intervalInput: $('intervalInput'),
  styleInput: $('styleInput'),
  autoStartInput: $('autoStartInput'),
  startMinimizedInput: $('startMinimizedInput')
};

const STYLE_LABELS = { fill: '填充', fit: '适应', stretch: '拉伸', center: '居中', tile: '平铺' };

let state = null;
let settings = null;

function setStatus(message, kind = '') {
  els.status.textContent = message;
  els.status.className = `status ${kind}`.trim();
}

function fileUrl(filePath) {
  if (!filePath) return '';
  return `file:///${encodeURI(String(filePath).replace(/\\/g, '/'))}`;
}

function renderWeather(weather) {
  if (!weather) {
    els.city.textContent = '--';
    els.temp.textContent = '--';
    els.condition.textContent = '等待首次天气更新';
    return;
  }
  els.city.textContent = weather.city || '当前位置';
  els.temp.textContent = weather.temperature == null ? '--' : weather.temperature;
  els.unit.textContent = weather.unit || '';
  els.condition.textContent = weather.condition || '天气';
  els.feels.textContent = weather.feelsLike == null ? '--' : `${weather.feelsLike}°`;
  els.humidity.textContent = weather.humidity == null ? '--' : `${weather.humidity}%`;
  els.wind.textContent = weather.windSpeed == null ? '--' : `${weather.windSpeed} km/h`;
  els.observed.textContent = weather.observedAt ? `观测 ${weather.observedAt.replace('T', ' ')}` : '';
}

function renderState(payload) {
  if (!payload) return;
  state = payload;
  settings = payload.settings || settings;
  renderWeather(payload.weather);
  els.pausedTag.hidden = !payload.paused;
  els.styleTag.textContent = STYLE_LABELS[settings && settings.wallpaperStyle] || '';

  if (payload.wallpaper) {
    els.preview.src = fileUrl(payload.wallpaper);
    els.preview.hidden = false;
    els.previewEmpty.hidden = true;
    els.wallpaperPath.textContent = payload.wallpaper;
    els.wallpaperPath.title = payload.wallpaper;
  } else {
    els.preview.removeAttribute('src');
    els.preview.hidden = true;
    els.previewEmpty.hidden = false;
    els.wallpaperPath.textContent = '';
  }

  if (payload.appliedAt && !payload.skipped) {
    const time = new Date(payload.appliedAt).toLocaleString('zh-CN');
    setStatus(`上次自动更新：${time}`);
  }
}

async function refresh() {
  if (!bridge) return;
  els.refreshBtn.disabled = true;
  setStatus('正在获取实时天气并生成壁纸…');
  try {
    const result = await bridge.refresh();
    if (result && result.ok && result.skipped) setStatus('正在刷新中，请稍候…');
    else if (result && !result.ok) setStatus(`刷新失败：${result.error}`, 'error');
  } catch (error) {
    setStatus(`刷新失败：${error && error.message ? error.message : error}`, 'error');
  } finally {
    els.refreshBtn.disabled = false;
  }
}

async function openSettings() {
  if (!bridge) return;
  try {
    settings = await bridge.getSettings();
  } catch (error) {
    setStatus(`读取设置失败：${error.message}`, 'error');
    return;
  }
  els.cityInput.value = settings.city || '';
  els.latInput.value = Number(settings.latitude).toFixed(4);
  els.lonInput.value = Number(settings.longitude).toFixed(4);
  els.unitInput.value = settings.units;
  els.intervalInput.value = String(settings.refreshMinutes);
  els.styleInput.value = settings.wallpaperStyle;
  els.autoStartInput.checked = Boolean(settings.autoStart);
  els.startMinimizedInput.checked = Boolean(settings.startMinimized);
  els.cityResults.hidden = true;
  els.saveStatus.textContent = '';
  els.overlay.hidden = false;
}

function closeSettings() {
  els.overlay.hidden = true;
}

async function saveSettings() {
  const patch = {
    city: els.cityInput.value.trim() || '当前位置',
    latitude: Number(els.latInput.value),
    longitude: Number(els.lonInput.value),
    units: els.unitInput.value,
    refreshMinutes: Number(els.intervalInput.value),
    wallpaperStyle: els.styleInput.value,
    autoStart: els.autoStartInput.checked,
    startMinimized: els.startMinimizedInput.checked
  };
  if (!Number.isFinite(patch.latitude) || !Number.isFinite(patch.longitude)) {
    els.saveStatus.textContent = '经纬度必须是有效数字';
    return;
  }
  try {
    settings = await bridge.saveSettings(patch);
    els.overlay.hidden = true;
    setStatus('设置已保存，正在应用新配置…');
    await refresh();
  } catch (error) {
    els.saveStatus.textContent = `保存失败：${error.message}`;
  }
}

async function searchCity() {
  const query = els.cityInput.value.trim();
  if (!query) return;
  els.cityResults.hidden = false;
  els.cityResults.textContent = '';
  const loading = document.createElement('div');
  loading.className = 'result-item';
  loading.textContent = '搜索中…';
  els.cityResults.appendChild(loading);
  try {
    const list = await bridge.searchCity(query);
    els.cityResults.textContent = '';
    if (!list || !list.length) {
      const empty = document.createElement('div');
      empty.className = 'result-item';
      empty.textContent = '未找到匹配城市，可手动填写经纬度';
      els.cityResults.appendChild(empty);
      return;
    }
    for (const item of list) {
      const row = document.createElement('div');
      row.className = 'result-item';
      row.textContent = item.label;
      const coords = document.createElement('small');
      coords.textContent = `${Number(item.latitude).toFixed(4)}, ${Number(item.longitude).toFixed(4)}`;
      row.appendChild(coords);
      row.addEventListener('click', () => {
        els.cityInput.value = item.name;
        els.latInput.value = item.latitude;
        els.lonInput.value = item.longitude;
        els.cityResults.hidden = true;
      });
      els.cityResults.appendChild(row);
    }
  } catch (error) {
    els.cityResults.textContent = '';
    const failed = document.createElement('div');
    failed.className = 'result-item';
    failed.textContent = `搜索失败：${error.message}`;
    els.cityResults.appendChild(failed);
  }
}

async function locate() {
  els.saveStatus.textContent = '正在定位…';
  try {
    const result = await bridge.locate();
    els.cityInput.value = result.city || '';
    els.latInput.value = Number(result.latitude).toFixed(4);
    els.lonInput.value = Number(result.longitude).toFixed(4);
    els.saveStatus.textContent = `已定位到 ${result.city || '当前位置'}`;
  } catch (error) {
    els.saveStatus.textContent = `定位失败：${error.message}`;
  }
}

async function restoreWallpaper() {
  if (!window.confirm('确定恢复安装天气壁纸之前的系统壁纸吗？')) return;
  try {
    await bridge.restore();
    setStatus('已恢复系统原壁纸，自动更新会在下次刷新时重新应用', 'ok');
  } catch (error) {
    setStatus(`恢复失败：${error.message}`, 'error');
  }
}

function bindEvents() {
  els.refreshBtn.addEventListener('click', refresh);
  els.settingsBtn.addEventListener('click', openSettings);
  els.logBtn.addEventListener('click', () => bridge.openLog());
  els.restoreBtn.addEventListener('click', restoreWallpaper);
  els.closeSettingsBtn.addEventListener('click', closeSettings);
  els.cancelSettingsBtn.addEventListener('click', closeSettings);
  els.saveSettingsBtn.addEventListener('click', saveSettings);
  els.searchBtn.addEventListener('click', searchCity);
  els.locateBtn.addEventListener('click', locate);
  els.cityInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') searchCity();
  });
  els.overlay.addEventListener('click', (event) => {
    if (event.target === els.overlay) closeSettings();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !els.overlay.hidden) closeSettings();
  });
  els.preview.addEventListener('error', () => {
    els.preview.hidden = true;
    els.previewEmpty.hidden = false;
    els.previewEmpty.textContent = '预览加载失败，但壁纸文件已生成';
  });

  bridge.onState(renderState);
  bridge.onResult((result) => {
    if (result && result.ok && !result.skipped && result.weather) {
      const w = result.weather;
      setStatus(`壁纸已更新：${w.city} ${w.condition} ${w.temperature}${w.unit}`, 'ok');
    } else if (result && !result.ok) {
      setStatus(`刷新失败：${result.error}`, 'error');
    }
  });
}

async function init() {
  if (!bridge) {
    setStatus('当前未在桌面应用环境中运行', 'error');
    return;
  }
  bindEvents();
  try {
    const [info, initialState] = await Promise.all([bridge.getInfo(), bridge.getState()]);
    document.title = `天气壁纸 v${info.version}`;
    renderState(initialState);
  } catch (error) {
    setStatus(`初始化失败：${error.message}`, 'error');
  }
}

init();
