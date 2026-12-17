'use strict';

const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

const LABELS = {
  clear: '晴',
  partly: '多云',
  cloudy: '阴',
  fog: '雾',
  drizzle: '毛毛雨',
  rain: '雨',
  snow: '雪',
  storm: '雷暴',
  unknown: '未知'
};

function classify(code, isDay) {
  let key = 'unknown';
  if (code === 0) key = 'clear';
  else if (code === 1 || code === 2) key = 'partly';
  else if (code === 3) key = 'cloudy';
  else if (code === 45 || code === 48) key = 'fog';
  else if ([51, 53, 55, 56, 57].includes(code)) key = 'drizzle';
  else if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) key = 'rain';
  else if ([71, 73, 75, 77, 85, 86].includes(code)) key = 'snow';
  else if ([95, 96, 99].includes(code)) key = 'storm';

  const label = LABELS[key] || LABELS.unknown;
  return {
    key,
    label: isDay ? label : `${label} · 夜`,
    isDay: Boolean(isDay)
  };
}

async function getJson(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'WeatherWallpaper/1.0' }
    });
    if (!response.ok) throw new Error(`天气服务返回 HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    if (error && error.name === 'AbortError') throw new Error('天气服务响应超时，请检查网络连接');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function searchCity(query) {
  const name = String(query || '').trim();
  if (!name) return [];
  const url = `${GEO_URL}?name=${encodeURIComponent(name)}&count=8&language=zh&format=json`;
  const data = await getJson(url);
  return (data.results || []).map((item) => ({
    name: item.name,
    admin1: item.admin1 || '',
    country: item.country || '',
    latitude: Number(item.latitude),
    longitude: Number(item.longitude),
    label: [item.name, item.admin1, item.country].filter(Boolean).join(' · ')
  }));
}

async function locateByIp() {
  try {
    const data = await getJson('https://ipwho.is/', 10000);
    if (data && data.success !== false && Number.isFinite(data.latitude) && Number.isFinite(data.longitude)) {
      return {
        city: data.city || data.region || '当前位置',
        latitude: Number(data.latitude),
        longitude: Number(data.longitude)
      };
    }
  } catch {
    // 尝试备用服务
  }
  const data = await getJson('https://ipapi.co/json/', 10000);
  if (!Number.isFinite(Number(data.latitude)) || !Number.isFinite(Number(data.longitude))) {
    throw new Error('无法自动定位，请手动搜索城市');
  }
  return {
    city: data.city || '当前位置',
    latitude: Number(data.latitude),
    longitude: Number(data.longitude)
  };
}

async function current(settings) {
  const latitude = Number(settings.latitude);
  const longitude = Number(settings.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new Error('请先设置有效的城市或经纬度');
  }

  const url = new URL(FORECAST_URL);
  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set('current', [
    'temperature_2m',
    'apparent_temperature',
    'relative_humidity_2m',
    'precipitation',
    'weather_code',
    'wind_speed_10m',
    'is_day'
  ].join(','));
  url.searchParams.set('timezone', 'auto');

  const data = await getJson(url.toString());
  const now = data && data.current;
  if (!now || !Number.isFinite(Number(now.temperature_2m))) {
    throw new Error('天气数据格式异常，请稍后重试');
  }

  const fahrenheit = settings.units === 'fahrenheit';
  const convert = (celsius) => (fahrenheit ? Number(celsius) * 9 / 5 + 32 : Number(celsius));
  const isDay = now.is_day !== 0;
  const info = classify(Number(now.weather_code), isDay);

  return {
    city: settings.city || `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`,
    latitude,
    longitude,
    temperature: Math.round(convert(now.temperature_2m)),
    feelsLike: Math.round(convert(now.apparent_temperature)),
    humidity: Number.isFinite(Number(now.relative_humidity_2m)) ? Number(now.relative_humidity_2m) : null,
    windSpeed: Number.isFinite(Number(now.wind_speed_10m)) ? Number(now.wind_speed_10m) : null,
    precipitation: Number.isFinite(Number(now.precipitation)) ? Number(now.precipitation) : null,
    code: Number(now.weather_code),
    isDay,
    key: info.key,
    condition: info.label,
    unit: fahrenheit ? '°F' : '°C',
    observedAt: now.time || null,
    updatedAt: new Date().toISOString()
  };
}

module.exports = { classify, searchCity, locateByIp, current, LABELS };
